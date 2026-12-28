// ─── MapOverlays ──────────────────────────────────────────────────────────────
// What map mode draws over the canvas itself, independent of the panel: the
// attribution (a licence obligation; MapAttribution says how it may collapse), the hover tooltip over the surroundings,
// and the status bar: graphic scale + cursor coordinates, the two readouts
// every GIS tool keeps on screen.

import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatLatLon, scaleBar, type ScaleBar } from '../../lib/geo/basemap/map-readout'
import { useGeoStore } from '../../stores/geoStore'
import type { ContextHover, GeoSystemAPI } from '../../lib/geo/geo-system'
import { useGeoCtl } from './useGeoController'
import { MapAttribution } from './MapAttribution'
import { useMapObjectStore } from '../../stores/mapObjectStore'
import type { ViewerAPI } from '../../lib/viewer'
import { useSceneStore } from '../../stores/sceneStore'
import { useTwinDeviceStore } from '../../stores/twinDeviceStore'
import { GoUnder } from './GoUnder'
import { trainModeOf } from '../../lib/trains/train-feed'
import { SNOW_SOURCE_ID } from '../../lib/ski/measured-snow'

const InteriorLight = lazy(() => import('./InteriorLight'))
const MovingTrains = lazy(() => import('./MovingTrains'))
const UndergroundView = lazy(() => import('./UndergroundView'))
const TunnelTour = lazy(() => import('./TunnelTour'))

const SkiOnMap = lazy(() => import('./SkiOnMap'))
const TunnelDayNote = lazy(() => import('./TunnelDayNote'))

export function MapOverlays({ viewerApiRef }: { viewerApiRef: React.RefObject<ViewerAPI | null> }) {
  const mapMode = useGeoStore((s) => s.mapMode)
  const attributions = useGeoStore((s) => s.attributions)
  const hover = useContextHover(mapMode === 'on')
  // What is selected has its card: naming it again beside the pointer covers what is being looked at.
  const pressed = useMapObjectStore((s) => (s.selection ?? s.hidden)?.info.name)

  // Snow depths measured whiten the first relief, before the map has said that people ski here.
  const snowSource = useTwinDeviceStore((s) => s.sources.some((x) => x.id === SNOW_SOURCE_ID && x.enabled))
  const ski = useGeoStore((s) => !!s.sceneReport?.ski) || snowSource
  const trains = useTwinDeviceStore((s) => trainModeOf(s.sources) !== 'off')

  const tunnelDay = useTwinDeviceStore((s) => s.sources.some((x) => x.enabled && x.url === 'sim:tunnel-day'))

  const under = useGeoStore((s) => s.subsurfaceMode === 'under')
  const tunnel = useHasTunnel(mapMode === 'on')
  const lamps = useGeoStore((s) => s.interiorLamps > 0)

  if (mapMode !== 'on') return null
  return (
    <>
      {ski && <Suspense fallback={null}><SkiOnMap viewerApiRef={viewerApiRef} /></Suspense>}
      {trains && <Suspense fallback={null}><MovingTrains /></Suspense>}
      {tunnelDay && <Suspense fallback={null}><TunnelDayNote /></Suspense>}
      <GoUnder />
      {tunnel && !under && <Suspense fallback={null}><TunnelTour viewerApiRef={viewerApiRef} /></Suspense>}
      {under && <Suspense fallback={null}><UndergroundView /></Suspense>}
      {lamps && <Suspense fallback={null}><InteriorLight /></Suspense>}
      <MapStatusBar />
      <MapAttribution attributions={attributions} />

      {/* What am I looking at? Follows the pointer, says only what OSM knows. */}
      {hover && hover.name !== pressed && <HoverTip hover={hover} />}
    </>
  )
}

/** Whether an open model has a tunnel: known once its ground has been worked out, a while after it is on the map. */
function useHasTunnel(on: boolean): boolean {
  const { getGeo } = useGeoCtl()
  const models = useSceneStore((s) => s.models.length)
  const [has, setHas] = useState(false)
  useEffect(() => {
    if (!on || models === 0) { setHas(false); return }
    let over = false
    const look = (): void => { void getGeo()?.then((geo) => { if (!over) setHas(geo.getTunnelAxes().length > 0) }) }
    look()
    const timer = window.setInterval(look, 2500)
    return () => { over = true; window.clearInterval(timer) }
  }, [on, models, getGeo])
  return has
}

/** Beside the pointer. The pointer is told in window pixels, and the view starts after the model tree and under the bar. */
function HoverTip({ hover }: { hover: ContextHover }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current, over = el?.offsetParent?.getBoundingClientRect()
    if (!el || !over) return
    const x = hover.x - over.left + 14, y = hover.y - over.top + 14
    el.style.left = `${Math.max(4, Math.min(x, over.width - el.offsetWidth - 4))}px`
    el.style.top = `${y + el.offsetHeight > over.height ? y - el.offsetHeight - 28 : y}px`
  }, [hover])
  return (
    <div
      ref={ref}
      className="absolute z-30 pointer-events-none px-2 py-1.5 rounded-[7px] max-w-[220px] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[var(--border-strong)] shadow-lg"
    >
      {hover.name && (
        <div className="text-[11.5px] font-medium text-[var(--text)] leading-snug truncate">{hover.name}</div>
      )}
      {hover.label && <div className="text-[10px] text-[var(--text-faint)] leading-snug">{hover.label}</div>}
    </div>
  )
}

/**
 * Identify the surroundings on hover. Subscribed only while the map is on, so
 * nothing raycasts in the ordinary viewer.
 */
function useContextHover(active: boolean): ContextHover | null {
  const { getGeo } = useGeoCtl()
  const [hover, setHover] = useState<ContextHover | null>(null)
  useEffect(() => {
    if (!active) { setHover(null); return }
    let cancelled = false
    let api: GeoSystemAPI | null = null
    void getGeo()?.then((geo) => {
      if (cancelled) return
      api = geo
      geo.setContextHoverCallback(setHover)
    })
    return () => {
      cancelled = true
      api?.setContextHoverCallback(null)
      setHover(null)
    }
  }, [active, getGeo])
  return hover
}

/** Scale is re-measured this often even without pointer input (camera flights). */
const SCALE_POLL_MS = 400
/** Half the baseline the scale is measured over, CSS px. */
const SCALE_PROBE_PX = 50

/**
 * Bottom-left readout. The scale is measured on the GROUND at the centre of
 * the view (two picks 100 px apart): in a tilted 3D view no single scale is
 * true everywhere, so it says where it is true. Coordinates follow the
 * pointer; a click on them copies "lat, lon".
 */
function MapStatusBar() {
  const { t } = useTranslation('geo')
  const { getGeo } = useGeoCtl()
  const anchor = useRef<HTMLDivElement>(null)
  const [bar, setBar] = useState<ScaleBar | null>(null)
  const [coord, setCoord] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const host = anchor.current?.parentElement
    if (!host) return
    let api: GeoSystemAPI | null = null
    let cancelled = false
    let frame = 0
    let pointer: { x: number; y: number } | null = null

    const measure = (): void => {
      frame = 0
      if (!api) return
      const r = host.getBoundingClientRect()
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2
      const a = api.pickGroundScene(cx - SCALE_PROBE_PX, cy)
      const b = api.pickGroundScene(cx + SCALE_PROBE_PX, cy)
      setBar(a && b ? scaleBar(Math.hypot(b.x - a.x, b.z - a.z) / (2 * SCALE_PROBE_PX)) : null)
      if (pointer) {
        const ll = api.pickGround(pointer.x, pointer.y)
        setCoord(ll ? formatLatLon(ll.lat, ll.lon) : null)
      }
    }
    const schedule = (): void => { if (!frame) frame = requestAnimationFrame(measure) }
    const onMove = (e: PointerEvent): void => { pointer = { x: e.clientX, y: e.clientY }; schedule() }
    const onLeave = (): void => { pointer = null; setCoord(null) }

    void getGeo()?.then((geo) => {
      if (cancelled) return
      api = geo
      schedule()
    })
    host.addEventListener('pointermove', onMove, { passive: true })
    host.addEventListener('pointerleave', onLeave)
    host.addEventListener('wheel', schedule, { passive: true })
    const poll = setInterval(schedule, SCALE_POLL_MS)
    return () => {
      cancelled = true
      clearInterval(poll)
      if (frame) cancelAnimationFrame(frame)
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerleave', onLeave)
      host.removeEventListener('wheel', schedule)
    }
  }, [getGeo])

  const copy = (): void => {
    if (!coord) return
    void navigator.clipboard?.writeText(coord).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    }).catch(() => { /* clipboard blocked — the text is still on screen */ })
  }

  return (
    <div
      ref={anchor}
      className="absolute bottom-[var(--corner-scale)] left-2 z-20 flex items-center gap-2 px-2 py-1 rounded-[6px] text-[10px] leading-none tabular-nums text-[var(--text-dim)] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[var(--border)]"
      data-testid="geo-status-bar"
    >
      {bar && (
        <span className="flex items-center gap-1.5" title={t('readout.scaleHint')}>
          <span
            aria-hidden
            className="block h-[5px] border-x border-b border-[var(--text-dim)]"
            style={{ width: Math.round(bar.px) }}
          />
          <span>≈ {bar.label}</span>
        </span>
      )}
      {bar && coord && <span aria-hidden className="w-px h-3 bg-[var(--border-strong)]" />}
      {coord && (
        <button
          type="button"
          onClick={copy}
          title={t('readout.copy')}
          className="pointer-events-auto font-mono hover:text-[var(--text)] transition-colors"
        >
          {copied ? t('readout.copied') : coord}
        </button>
      )}
    </div>
  )
}
