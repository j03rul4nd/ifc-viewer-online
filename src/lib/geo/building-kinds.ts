// ─── building-kinds ───────────────────────────────────────────────────────────
// Which buildings are a multi-storey car park, and which are (part of) a shopping
// centre. The second is often said of the PLOT, not of the building: an area with
// `shop=mall` and a dozen `building=yes` in it.
//
// PURE: features and raw elements in, styles out.

import type { LatLonPoint, OsmFeature } from './osm-features'

export interface RawElement { type: string; id: number; tags?: Record<string, string>; geometry?: ReadonlyArray<LatLonPoint | null>; members?: ReadonlyArray<{ role: string; geometry?: ReadonlyArray<LatLonPoint | null> }> }

/** Smaller than this it is a shop, a kiosk or a lift in the centre's grounds, m². */
const MALL_MIN_M2 = 600
const DECKS_MIN_M2 = 220

/**
 * How high they are when nobody says: two or three tall floors, three decks. The
 * guess of the quarter is the height of its flats, and `levels` keeps the later
 * steps from putting that back.
 */
const MALL_GUESS_M = 12.5
const DECKS_GUESS = 3
const guessed = (f: OsmFeature, heightM: number): void => {
  if (f.height.basis === 'guess') f.height = { ...f.height, heightM, basis: 'levels', estimated: true, source: 'rule' }
}

const count = (v: string | undefined): number | undefined => {
  const n = Number.parseFloat(v ?? '')
  return Number.isFinite(n) && n > 0 && n < 40 ? n : undefined
}

/** Is it a building cars are stacked in? */
export function isDeckBuilding(t: Record<string, string>): boolean {
  if (!t['building'] || t['building'] === 'no' || t['building'] === 'roof') return false
  if (t['parking'] === 'multi-storey') return true
  // `building=parking` with people only is the pavilion over a stair.
  return t['building'] === 'parking' && t['parking'] !== 'underground' && t['access'] !== 'foot'
}

export const isMallTag = (t: Record<string, string>): boolean => t['shop'] === 'mall' || t['shop'] === 'department_store'

/** Every ring of ways and relations with their tags, outlines only. */
export function* areas(elements: ReadonlyArray<unknown>, want: (t: Record<string, string>) => boolean): Generator<{ el: RawElement; ring: LatLonPoint[] }> {
  for (const raw of elements) {
    const el = raw as RawElement
    if (!el?.tags || el.type === 'node' || !want(el.tags)) continue
    for (const g of el.type === 'way' ? [el.geometry] : (el.members ?? []).filter((m) => m.role === 'outer').map((m) => m.geometry)) {
      const ring = (g ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat))
      if (ring.length >= 4) yield { el, ring }
    }
  }
}

export function insideRing(p: LatLonPoint, ring: ReadonlyArray<LatLonPoint>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.lat > p.lat) !== (b.lat > p.lat) && p.lon < ((b.lon - a.lon) * (p.lat - a.lat)) / (b.lat - a.lat) + a.lon) hit = !hit
  }
  return hit
}

function areaM2(ring: ReadonlyArray<LatLonPoint>): number {
  const kx = 111_320 * Math.cos((ring[0].lat * Math.PI) / 180), ky = 111_132, o = ring[0]
  let s = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length]
    s += (a.lon - o.lon) * kx * (b.lat - o.lat) * ky - (b.lon - o.lon) * kx * (a.lat - o.lat) * ky
  }
  return Math.abs(s / 2)
}

const middle = (r: ReadonlyArray<LatLonPoint>): LatLonPoint => ({ lat: r.reduce((s, p) => s + p.lat, 0) / r.length, lon: r.reduce((s, p) => s + p.lon, 0) / r.length })

/** Floor to floor where people change trains. */
const UPPER_FLOOR_M = 3.9
/** A station smaller than this is a house by the line, and looks like one. */
const STATION_MIN_M2 = 350
const levelsOf = (l: string | undefined): number[] => (l ?? '').split(/[;,]/).map(Number.parseFloat).filter((n) => Number.isFinite(n))

/** Mark them, in place of the use and the guessed height the parser gave. */
export function markBuildingKinds(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const tags = new Map<string, Record<string, string>>()
  for (const raw of elements) {
    const el = raw as RawElement
    if (el?.tags && el.type !== 'node') tags.set(`${el.type === 'relation' ? 'r' : 'w'}${el.id}`, el.tags)
  }
  const malls = [...areas(elements, isMallTag)], roofs = [...areas(elements, (t) => t['amenity'] === 'parking' && t['parking'] === 'rooftop')]
  const decks = [...areas(elements, (t) => t['amenity'] === 'parking' && t['parking'] === 'multi-storey' && !t['building'])]
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring) continue
    const t = tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1')) ?? {}, under = count(t['building:levels:underground'])
    if (under) f.style.undergroundLevels = Math.min(9, under)
    if (f.style.openCanopy || f.style.monument) continue
    const m2 = areaM2(f.ring), c = middle(f.ring)
    // A room on an upper floor, mapped as a building: a station hall over its square, not a
    // block of flats standing in it. Up where its level says.
    const floors = /^(room|area|corridor)$/.test(t['indoor'] ?? '') && f.height.estimated ? levelsOf(t['level']) : []
    if (floors.length && Math.min(...floors) >= 1) {
      const low = Math.min(...floors) * UPPER_FLOOR_M
      f.height = { ...f.height, minHeightM: low, heightM: low + (Math.max(...floors) - Math.min(...floors)) * UPPER_FLOOR_M + 4.6 }
    }
    if (t['building'] === 'train_station' && m2 >= STATION_MIN_M2) f.style.stationHall = true
    if (m2 >= DECKS_MIN_M2 && (f.height.minHeightM ?? 0) < 0.5) {
      const area = isDeckBuilding(t) ? { el: { tags: t } } : decks.find((d) => insideRing(c, d.ring))
      if (area) { f.style.decks = { levels: count(t['building:levels']) ?? count(t['parking:levels']) ?? count(area.el.tags?.['building:levels']) ?? count(area.el.tags?.['levels']) }; guessed(f, DECKS_GUESS * 2.9); continue }
    }
    if (m2 >= MALL_MIN_M2 && (isMallTag(t) || malls.some((m) => m.el.tags !== t && insideRing(c, m.ring) && (!t['building'] || /^(yes|retail|commercial|supermarket|mall)$/.test(t['building']))))) {
      f.style.mall = true
      guessed(f, MALL_GUESS_M)
      if (f.style.use === undefined || f.style.use === 'generic') f.style.use = 'retail'
    }
    // Its cars are on the roof: the lines go on the highest flat roof under them.
    for (const r of roofs) if (m2 >= 300 && insideRing(middle(r.ring), f.ring)) (f.style.roofLots ??= []).push(r.ring)
  }
}
