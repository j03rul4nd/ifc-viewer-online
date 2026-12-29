// The map itself: the ground, the pictures on it, and how they part when one
// goes in. It says what was pressed, and the page decides what to show.

import { useEffect, useMemo, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './photo-map.css'
import { boundsOfDots, clustersOf, NEAREST, opensAt, type Cluster } from '../../../../../lib/evidence/photo-clusters'
import type { Spot } from '../../../../../lib/evidence/photo-spots'
import { fileOf } from '../../../../../lib/evidence/store'
import { createVectorGridLayer } from '../../../../../lib/geo/basemap/leaflet-vector-layer'
import { DEFAULT_PROVIDER_ID, resolveProvider } from '../../../../../lib/geo/providers'
import { expandTileTemplate, isBboxTemplate } from '../../../../../lib/geo/tile-template'

export interface MapHand { zoom(by: number): void; open(keys: readonly string[]): boolean; all(): void }

const SIDE = 58, STREETS = '© OpenStreetMap contributors · OpenFreeMap © OpenMapTiles'
const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches

function groundLayer(id: string, dark: boolean): L.Layer | null {
  const p = resolveProvider(id) ?? resolveProvider(DEFAULT_PROVIDER_ID)
  if (!p) return null
  if (p.vector) return createVectorGridLayer({ tileJsonUrl: p.vector.tileJsonUrl, styleId: dark ? 'dark' : p.vector.styleId, language: () => document.documentElement.lang || 'en', attribution: STREETS })
  const side = p.tileDimension === 512 ? 512 : 256, layer = L.tileLayer(p.urlTemplate, { attribution: p.attribution, maxNativeZoom: p.maxZoom, maxZoom: NEAREST, tileSize: side, zoomOffset: side === 512 && !isBboxTemplate(p.urlTemplate) ? -1 : 0, crossOrigin: 'anonymous' })
  if (isBboxTemplate(p.urlTemplate)) layer.getTileUrl = (c) => expandTileTemplate(p.urlTemplate, c.z, c.x, c.y)
  return layer
}

/** What a camera takes in from there: a slice of a circle. */
export function wedge(s: Pick<Spot, 'lat' | 'lon' | 'field'>, deg: number, m: number): Array<[number, number]> {
  const out: Array<[number, number]> = [[s.lat, s.lon]], k = 111_320, half = Math.min(170, s.field) / 2
  for (let i = 0; i <= 12; i++) { const a = ((deg - half + (half * i) / 6) * Math.PI) / 180; out.push([s.lat + (Math.cos(a) * m) / k, s.lon + (Math.sin(a) * m) / (k * Math.cos((s.lat * Math.PI) / 180))]) }
  return out
}

export default function PhotoMap({ spots, lit, chosen, ground, dark, nameOf, onPress, hand, onMove }: {
  spots: readonly Spot[]
  /** The keys of the group that is open. */
  lit: readonly string[] | null
  chosen: Spot | null
  /** Null: nobody outside is asked for anything. */
  ground: string | null
  dark: boolean
  nameOf: (keys: readonly string[]) => string
  onPress: (keys: string[]) => void
  hand: React.MutableRefObject<MapHand | null>
  /** Its middle, each time it stops. */
  onMove: (at: { lat: number; lon: number; zoom: number }) => void
}) {
  const box = useRef<HTMLDivElement>(null), map = useRef<L.Map | null>(null), pins = useRef(new Map<string, { m: L.Marker; c: Cluster }>()), was = useRef<number | null>(null), urls = useRef(new Map<string, Promise<string | null>>())
  const by = useMemo(() => new Map(spots.map((s) => [s.key, s])), [spots]), tree = useMemo(() => clustersOf(spots.map((s) => ({ id: s.key, lat: s.lat, lon: s.lon, at: s.when?.value ?? null }))), [spots])
  const now = useRef({ by, tree, lit, chosen, onPress, nameOf, onMove }); now.current = { by, tree, lit, chosen, onPress, nameOf, onMove }
  const face = useRef((el: HTMLElement, key: string): void => {
    if (el.dataset.face === key) return
    el.dataset.face = key
    const id = now.current.by.get(key)?.p.id ?? key
    let u = urls.current.get(id); if (!u) urls.current.set(id, u = fileOf(id, 'thumb').then((b) => (b ? URL.createObjectURL(b) : null)))
    void u.then((src) => { if (!src || el.dataset.face !== key) return; const i = new Image(); i.alt = ''; i.draggable = false; i.src = src; el.querySelector('b')!.replaceChildren(i) })
  })


  const paint = useRef(() => undefined as void)
  paint.current = () => {
    const at = map.current; if (!at) return
    const zoom = at.getZoom(), { tree: t } = now.current, seen = at.getBounds().pad(0.35), left = new Set(pins.current.keys()), from = was.current, calm = still()
    was.current = zoom
    for (const c of t.at(zoom)) {
      if (!seen.contains([c.lat, c.lon])) continue
      const had = pins.current.get(c.cover), on = !!now.current.lit?.some((k) => c.ids.includes(k))
      left.delete(c.cover)
      const m = had?.m ?? L.marker([c.lat, c.lon], { keyboard: true, autoPanOnFocus: false, icon: L.divIcon({ className: 'photo-pin', iconSize: [SIDE, SIDE], iconAnchor: [SIDE / 2, SIDE / 2], html: '<i><b></b></i>' }) }).addTo(at)
      const el = m.getElement()!, inner = el.firstElementChild as HTMLElement
      if (!had) {
        m.on('click', () => { const x = pins.current.get(c.cover); if (x) now.current.onPress(x.c.ids) })
        // Only for who goes with the keyboard: under the pointer nothing moves.
        el.addEventListener('focus', () => { if (el.matches(':focus-visible')) at.panInside(m.getLatLng(), { padding: [80, 80] }) })
        m.on('dblclick', (e) => { L.DomEvent.stop(e); const x = pins.current.get(c.cover); if (x) hand.current?.open(x.c.ids) })
        // It comes out of the one it was in.
        const parent = from !== null && from < zoom ? t.of(c.cover, from) : null
        if (parent && parent.cover !== c.cover && !calm) {
          const a = at.latLngToLayerPoint([parent.lat, parent.lon]), b = at.latLngToLayerPoint([c.lat, c.lon])
          inner.style.transition = 'none'; inner.style.transform = `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(.7)`; inner.style.opacity = '0'
          void inner.offsetWidth; inner.style.transition = ''; inner.style.transform = ''; inner.style.opacity = ''
        }
      }
      // The one that is being looked at is on the face, and at its own place.
      const mine = now.current.chosen && c.ids.includes(now.current.chosen.key) ? now.current.chosen : null, to = mine ?? c
      if (m.getLatLng().lat !== to.lat || m.getLatLng().lng !== to.lon) m.setLatLng([to.lat, to.lon])
      face.current(el, mine?.key ?? c.cover)
      if (!had || had.c.ids.length !== c.ids.length) {
        inner.querySelector('u')?.remove()
        if (c.ids.length > 1) { el.dataset.many = ''; const n = document.createElement('u'); n.textContent = c.ids.length > 999 ? '999+' : String(c.ids.length); inner.append(n) } else delete el.dataset.many
        el.setAttribute('aria-label', now.current.nameOf(c.ids)); el.dataset.n = String(c.ids.length)
      }
      if (on) el.dataset.on = ''; else delete el.dataset.on
      pins.current.set(c.cover, { m, c })
    }
    for (const k of left) {
      const { m } = pins.current.get(k)!, into = from !== null && from > zoom ? t.of(k, zoom) : null, inner = m.getElement()?.firstElementChild as HTMLElement | undefined
      pins.current.delete(k)
      if (!into || !inner || calm) { m.remove(); continue }
      // Going out, it goes into the one that takes it.
      const a = at.latLngToLayerPoint([into.lat, into.lon]), b = at.latLngToLayerPoint(m.getLatLng())
      m.getElement()!.style.pointerEvents = 'none'; inner.style.transform = `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(.7)`; inner.style.opacity = '0'
      setTimeout(() => m.remove(), 320)
    }
  }

  useEffect(() => {
    const at = L.map(box.current!, { zoomControl: false, attributionControl: true, minZoom: 2, maxZoom: NEAREST, worldCopyJump: true, center: [25, 5], zoom: 2, zoomAnimation: !still(), fadeAnimation: !still() })
    at.attributionControl.setPrefix(false)
    map.current = at
    const kept = urls.current, held = pins.current, stop = (): void => { paint.current(); const c = at.getCenter(); now.current.onMove({ lat: c.lat, lon: c.lng, zoom: at.getZoom() }) }
    at.on('moveend zoomend', stop)
    const size = new ResizeObserver(() => { at.invalidateSize({ animate: false }) }); size.observe(box.current!)
    hand.current = {
      zoom: (n) => { at.setZoom(at.getZoom() + n) },
      open: (keys) => {
        const t = now.current.tree, c = t.of(keys[0], at.getZoom()), z = c && opensAt(t, c, at.getZoom()); if (!c || !z) return false
        const b = boundsOfDots(c.ids.flatMap((k) => now.current.by.get(k) ?? []))!
        at.flyTo([(b[1] + b[3]) / 2, (b[0] + b[2]) / 2], Math.max(z, Math.min(NEAREST, at.getBoundsZoom([[b[1], b[0]], [b[3], b[2]]], false, L.point(120, 120)))), { duration: 0.7, animate: !still() }); return true
      },
      all: () => { const b = boundsOfDots([...now.current.by.values()]); if (b) at.fitBounds([[b[1], b[0]], [b[3], b[2]]], { padding: [70, 70], maxZoom: 17, animate: false }) },
    }
    return () => { size.disconnect(); at.remove(); map.current = null; hand.current = null; held.clear(); was.current = null; for (const u of kept.values()) void u.then((x) => { if (x) URL.revokeObjectURL(x) }); kept.clear() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Other photos: they are dealt out again, and all of them are looked at.
  const first = useRef('')
  useEffect(() => {
    for (const { m } of pins.current.values()) m.remove()
    pins.current.clear(); was.current = null
    const of = [...new Set(spots.map((s) => s.projectId))].join()
    if (spots.length && first.current !== of) { first.current = of; hand.current?.all() }
    paint.current()
  }, [spots, hand])
  useEffect(() => { paint.current() }, [lit, chosen])

  useEffect(() => {
    const l = ground && map.current ? groundLayer(ground, dark) : null; if (!l || !map.current) return
    l.addTo(map.current); return () => { l.remove() }
  }, [ground, dark])

  // The one that is being looked at: how far off its place may be, and what it takes in.
  useEffect(() => {
    const at = map.current; if (!at || !chosen) return
    const ink = getComputedStyle(box.current!).getPropertyValue('--accent').trim(), g = L.layerGroup().addTo(at), style = { color: ink, fillColor: ink, interactive: false }
    if (chosen.where.margin) L.circle([chosen.lat, chosen.lon], { ...style, radius: chosen.where.margin, weight: 1, dashArray: '4 4', fillOpacity: 0.08 }).addTo(g)
    // Always seen around the picture, whatever the zoom: it says where to, and not how far.
    const aim = chosen.look && L.polygon([], { ...style, weight: 1.5, fillOpacity: 0.24 }).addTo(g), turn = (): void => { if (aim && chosen.look) aim.setLatLngs(wedge(chosen, chosen.look.value, (92 * 40_075_017 * Math.cos((chosen.lat * Math.PI) / 180)) / (256 * 2 ** at.getZoom()))) }
    at.on('zoomend', turn)
    // On a phone the photo is told over the lower part of the map: its place goes to the middle of what is left.
    const zoom = Math.max(at.getZoom(), 17), low = innerWidth < 768 ? at.getSize().y * 0.31 : 0
    at.setView(at.unproject(at.project([chosen.lat, chosen.lon], zoom).add([0, low]), zoom), zoom, { animate: !still() }); turn()
    return () => { at.off('zoomend', turn); g.remove() }
  }, [chosen])

  return <div ref={box} data-testid="photo-map" className="photo-map absolute inset-0" />
}
