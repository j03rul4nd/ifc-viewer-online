// ─── bus-stops ────────────────────────────────────────────────────────────────
// WHAT THE SURVEY SAYS OF EACH BUS STOP, one stop at a time.
//
// One stop is mapped up to four times: the pole (`highway=bus_stop`), the
// platform beside it, the place on the road where the bus halts
// (`stop_position`) and the shelter, as a node or as a small building. Drawn one
// by one they were four stops, or a shelter extruded like a house. Here they are
// read into ONE, which keeps the best each has to say.
//
// The long platforms of a terminal are islands, not stops: they carry a canopy
// and several bays, and `bus-island-mesh` builds them.
//
// PURE: the raw reply in, features out.

import type { LatLonPoint, OsmFeature } from './osm-features'

type Tags = Record<string, string>
interface RawEl { type?: string; id?: number; lat?: number; lon?: number; tags?: Tags; geometry?: Array<LatLonPoint | null> }

/** One stop, as surveyed. What nobody said is absent: the plan decides and marks it. */
export interface BusStopInfo {
  shelter?: boolean
  bench?: boolean
  bin?: boolean
  tactile?: boolean
  lit?: boolean
  board?: boolean
  /** Its number on the plate: the bay in a terminal, else the stop's own. */
  number?: string
  /** Where on the road the bus stands, when that was mapped too. */
  halt?: LatLonPoint
  /** The long side of its mapped shelter or platform. */
  axisDeg?: number
  lengthM?: number
  /** It has only a place on the road: that a pole stands beside it is an estimate. */
  poleUnseen?: boolean
  /** The island platform it is a bay of. */
  island?: string
  /** The elements that were this one stop. */
  sources: string[]
}

/** A platform with room for several buses. */
export interface BusIslandInfo {
  /** Its roof: drawn by somebody, only said, or none. */
  canopy: 'mapped' | 'said' | null
  /** Tagged height of the roof, metres. */
  roofM?: number
  tactile?: boolean
  bench?: boolean
  letter?: string
}

export interface BusSurvey {
  /** By element (`node:12`): the feature to draw in its place, or null when another one speaks for it. */
  byElement: Map<string, OsmFeature | null>
}

/** Two halves of one stop are not further apart than this. */
const SAME_M = 12
/** One pole mapped twice, with nothing that tells them apart. */
const TWICE_M = 7
const SHELTER_REACH_M = 14
const HALT_REACH_M = 32
/** An outline wider or longer than a stop's own shelter is a platform. */
const ISLAND_MIN_M2 = 45

const yes = (v: string | undefined): boolean | undefined => (v === undefined ? undefined : v !== 'no')
const num = (v: string | undefined): number => { const n = parseFloat(v ?? ''); return Number.isFinite(n) ? n : 0 }
/** Not on the street: on another storey of a station, or under it. */
const offStreet = (t: Tags): boolean =>
  num(t['layer']) !== 0 || num(t['level']) !== 0 || t['location'] === 'underground' || t['tunnel'] === 'yes'
const RAILWAY = /^(yes|designated)$/
const onRails = (t: Tags): boolean => t['railway'] !== undefined
  || ((RAILWAY.test(t['tram'] ?? '') || RAILWAY.test(t['train'] ?? '') || RAILWAY.test(t['subway'] ?? '') || RAILWAY.test(t['light_rail'] ?? '')
    || RAILWAY.test(t['ferry'] ?? '') || RAILWAY.test(t['aerialway'] ?? '')) && !yes(t['bus']))
const forBuses = (t: Tags): boolean => !!(yes(t['bus']) || yes(t['trolleybus']) || yes(t['share_taxi']))

/** A number fit for a plate; a list of lines is not one. */
export function stopNumber(t: Tags): string | undefined {
  for (const raw of [t['local_ref'], t['ref']]) {
    const s = (raw ?? '').trim()
    if (s && s.length <= 6 && !/[;,]/.test(s)) return s
  }
  return undefined
}

interface Spot { x: number; y: number }
interface Shape { key: string; t: Tags; p: LatLonPoint; at: Spot; ring?: LatLonPoint[]; axisDeg?: number; lengthM?: number; areaM2: number }

/** Every bus stop of a reply, once each. */
export function readBusStops(elements: ReadonlyArray<unknown>): BusSurvey {
  const byElement: BusSurvey['byElement'] = new Map()
  const poles: Shape[] = [], platforms: Shape[] = [], shelters: Shape[] = [], halts: Shape[] = []
  let origin: LatLonPoint | null = null, kx = 1
  const local = (p: LatLonPoint): Spot => {
    if (!origin) { origin = p; kx = 111_320 * Math.cos((p.lat * Math.PI) / 180) }
    return { x: (p.lon - origin.lon) * kx, y: (p.lat - origin.lat) * 111_320 }
  }
  const seen = new Set<string>()
  for (const raw of elements) {
    const el = raw as RawEl
    const t = el?.tags
    if (!t || (el.type !== 'node' && el.type !== 'way')) continue
    const pole = t['highway'] === 'bus_stop'
    const quay = t['public_transport'] === 'platform' || t['highway'] === 'platform'
    const roof = t['amenity'] === 'shelter' && t['shelter_type'] === 'public_transport'
    const halt = t['public_transport'] === 'stop_position' && forBuses(t)
    if (!pole && !quay && !roof && !halt) continue
    const key = `${el.type}:${el.id}`
    if (seen.has(key)) continue
    seen.add(key)
    if (offStreet(t) || onRails(t)) continue
    const s = shapeOf(el, key, t, local)
    if (!s) continue
    if (halt) halts.push(s)
    else if (el.type === 'way' && s.ring && s.areaM2 >= ISLAND_MIN_M2 && (quay || pole)) platforms.push(s)
    // A roof over half a station is not a bus shelter, whatever its tag says.
    else if (roof && !pole && !quay) { if (s.areaM2 < ISLAND_MIN_M2) shelters.push(s) }
    // A platform that names no vehicle is a bus's when a stop stands on it: see below.
    else if (pole || forBuses(t) || el.type === 'way') poles.push(s)
  }

  interface Stop { lead: Shape; info: BusStopInfo; t: Tags; sure: boolean }
  const stops: Stop[] = []
  const add = (s: Shape, sure: boolean): Stop => {
    const stop: Stop = { lead: s, t: { ...s.t }, info: { sources: [s.key] }, sure }
    if (s.axisDeg !== undefined) { stop.info.axisDeg = s.axisDeg; stop.info.lengthM = s.lengthM }
    stops.push(stop)
    return stop
  }
  /** `s` is another drawing of `stop`: keep what it adds. */
  const join = (stop: Stop, s: Shape): void => {
    stop.info.sources.push(s.key)
    for (const [k, v] of Object.entries(s.t)) if (stop.t[k] === undefined) stop.t[k] = v
    if (s.axisDeg !== undefined && stop.info.axisDeg === undefined) { stop.info.axisDeg = s.axisDeg; stop.info.lengthM = s.lengthM }
    byElement.set(s.key, null)
  }
  const far = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y)
  const nearest = (s: Shape, reach: (o: Stop) => number): Stop | null => {
    let best: Stop | null = null, d = Infinity
    for (const o of stops) { const q = far(o.lead.at, s.at); if (q <= reach(o) && q < d) { best = o; d = q } }
    return best
  }
  /** Do both say who they are, and say different things? */
  const apart = (a: Tags, b: Tags): boolean => ['local_ref', 'ref'].some((k) => a[k] !== undefined && b[k] !== undefined && a[k] !== b[k])
    || (a['name'] !== undefined && b['name'] !== undefined && a['name'] !== b['name'])

  // The poles first: they are where the sign was seen.
  poles.sort((a, b) => Number(b.t['highway'] === 'bus_stop') - Number(a.t['highway'] === 'bus_stop'))
  for (const s of poles) {
    const isPole = s.t['highway'] === 'bus_stop'
    const twin = nearest(s, (o) => {
      if (apart(o.t, s.t)) return -1
      // A platform beside a pole is that pole's; two poles have to stand together.
      return isPole && o.lead.t['highway'] === 'bus_stop' ? TWICE_M : SAME_M
    })
    if (twin) join(twin, s)
    else if (isPole || forBuses(s.t)) add(s, true)
  }
  for (const s of shelters) {
    const of = nearest(s, () => SHELTER_REACH_M)
    if (of) { of.t['shelter'] = 'yes'; join(of, s) }
    else add({ ...s, t: { ...s.t, shelter: 'yes' } }, true)
  }

  // The islands: platforms that carry a stop, or are said to be the buses'.
  const islands: Array<{ s: Shape; id: string }> = []
  for (const s of platforms) {
    const ring = s.ring!.map(local)
    const mine = stops.filter((o) => !o.info.island && (inside(o.lead.at, ring) || edgeM(o.lead.at, ring) < 2.5))
    if (!mine.length && !forBuses(s.t)) continue
    const id = `w${s.key.slice(4)}`
    for (const o of mine) o.info.island = id
    islands.push({ s, id })
  }
  for (const s of halts) {
    const of = nearest(s, (o) => (o.t['name'] !== undefined && s.t['name'] !== undefined && o.t['name'] !== s.t['name'] ? -1 : HALT_REACH_M))
    if (of) {
      if (!of.info.halt) of.info.halt = s.p
      of.info.sources.push(s.key); byElement.set(s.key, null)
    } else { const o = add(s, false); o.info.halt = s.p; o.info.poleUnseen = true }
  }

  for (const o of stops) {
    const { t, info, lead } = o
    const set = (k: 'shelter' | 'bench' | 'bin' | 'tactile' | 'lit' | 'board', v: boolean | undefined): void => { if (v !== undefined) info[k] = v }
    set('shelter', yes(t['shelter'])); set('bench', yes(t['bench'])); set('bin', yes(t['bin'])); set('tactile', yes(t['tactile_paving']))
    set('lit', yes(t['lit'])); set('board', yes(t['departures_board'] ?? t['passenger_information_display']))
    info.number = stopNumber(t)
    const id = lead.key.startsWith('node:') ? `n${lead.key.slice(5)}` : `w${lead.key.slice(4)}#stop`
    byElement.set(lead.key, {
      id, kind: 'furniture', point: lead.p, name: t['name'], label: 'Bus stop',
      height: { heightM: info.shelter ? 2.5 : 2.9, minHeightM: 0, estimated: true },
      style: { roofShape: 'flat', roofHeightM: 0, furniture: 'bus_stop', busStop: info },
    })
  }
  for (const { s, id } of islands) {
    const roofed = s.t['building'] !== undefined && s.t['building'] !== 'no'
    const roofM = num(s.t['height'])
    byElement.set(s.key, {
      id, kind: 'furniture', ring: s.ring!.slice(0, -1), name: s.t['name'], label: 'Bus platform',
      height: { heightM: roofM || 4, minHeightM: 0, estimated: !roofM },
      style: {
        roofShape: 'flat', roofHeightM: 0, furniture: 'bus_island',
        busIsland: {
          canopy: roofed ? 'mapped' : yes(s.t['shelter']) || yes(s.t['covered']) ? 'said' : null,
          ...(roofM ? { roofM } : {}), tactile: yes(s.t['tactile_paving']), bench: yes(s.t['bench']), letter: stopNumber(s.t),
        },
      },
    })
  }
  return { byElement }
}

function shapeOf(el: RawEl, key: string, t: Tags, local: (p: LatLonPoint) => Spot): Shape | null {
  if (el.type === 'node') {
    if (!Number.isFinite(el.lat) || !Number.isFinite(el.lon)) return null
    const p = { lat: el.lat!, lon: el.lon! }
    return { key, t, p, at: local(p), areaM2: 0 }
  }
  const pts = (el.geometry ?? []).filter((q): q is LatLonPoint => !!q && Number.isFinite(q.lat) && Number.isFinite(q.lon))
  if (pts.length < 2) return null
  const closed = pts.length > 3 && pts[0].lat === pts[pts.length - 1].lat && pts[0].lon === pts[pts.length - 1].lon
  const L = pts.map(local)
  let area = 0, long = 0, ax = 1, ay = 0
  for (let i = 1; i < L.length; i++) {
    area += L[i - 1].x * L[i].y - L[i].x * L[i - 1].y
    const l = Math.hypot(L[i].x - L[i - 1].x, L[i].y - L[i - 1].y)
    if (l > long) { long = l; ax = L[i].x - L[i - 1].x; ay = L[i].y - L[i - 1].y }
  }
  const n = closed ? pts.length - 1 : pts.length
  const mid = closed
    ? { lat: pts.slice(0, n).reduce((s, q) => s + q.lat, 0) / n, lon: pts.slice(0, n).reduce((s, q) => s + q.lon, 0) / n }
    : pts[Math.floor(n / 2)]
  return {
    key, t, p: mid, at: local(mid), ...(closed ? { ring: pts } : {}), lengthM: long,
    axisDeg: ((Math.atan2(ax, ay) * 180) / Math.PI + 360) % 360, areaM2: closed ? Math.abs(area) / 2 : 0,
  }
}

/** The roads with a bus stop beside them: people walk there, whatever their class says. */
export function busRoads(features: ReadonlyArray<OsmFeature>, roads: ReadonlyArray<OsmFeature>): Set<string> {
  const out = new Set<string>(), stops = features.filter((f) => f.style.busStop && f.point).map((f) => f.point!)
  if (!stops.length) return out
  const o = stops[0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), at = (p: LatLonPoint): Spot => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * 111_320 })
  const spots = stops.map(at)
  for (const f of roads) {
    const line = (f.ring ?? []).map(at), near = (f.widthM ?? 6) / 2 + 7
    if (line.some((q, i) => i > 0 && spots.some((s) => segmentM(s, line[i - 1], q).d < near))) out.add(f.id)
  }
  return out
}

export function inside(p: Spot, ring: ReadonlyArray<Spot>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

export function edgeM(p: Spot, ring: ReadonlyArray<Spot>): number {
  let best = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) best = Math.min(best, segmentM(p, ring[j], ring[i]).d)
  return best
}

/** Distance from a point to a segment, and where on it: `u` from 0 to 1. */
export function segmentM(p: Spot, a: Spot, b: Spot): { d: number; u: number; x: number; y: number } {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
  const u = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  const x = a.x + dx * u, y = a.y + dy * u
  return { d: Math.hypot(p.x - x, p.y - y), u, x, y }
}
