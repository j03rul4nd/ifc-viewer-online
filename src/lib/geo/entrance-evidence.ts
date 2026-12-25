// ─── entrance-evidence ────────────────────────────────────────────────────────
// WHAT THE MAP SAYS ROUND A STATION MOUTH, beyond the stairs themselves.
//
// `resolveStreetAccess` answers which stairs go down and from which end. This
// adds, from the same raw reply, the evidence that decides WHAT the mouth is and
// WHERE its door is:
//
//   approaches  the paths that lead away from it on the surface. Where one of
//               them leaves a building is where the door is; the nearest wall,
//               which is what was used before, is often the neighbour's.
//   hut         a small building drawn round the stairs. It IS the mouth: drawn
//               as a building, it was a blind box with the stairs pushed out.
//   up          stairs that climb from here to a station over the street.
//   offStreet   a mouth on a deck or down in a concourse: true, but nothing of
//               it is at the street, so nothing may be drawn there.
//
// Pure: raw elements in, plain data out.

import { exitNumber } from './entrance-style'
import { isUnderStreet, parseLevels, type StreetAccess, type StreetAccessIndex } from './metro-entrance'
import type { LatLonPoint } from './osm-features'

interface RawEl {
  type: string
  id: number
  lat?: number
  lon?: number
  tags?: Record<string, string>
  geometry?: Array<LatLonPoint | null>
}
type Way = { id: number; t: Record<string, string>; pts: LatLonPoint[] }

/** How far a path is followed to find where it leaves the building, metres. */
const APPROACH_M = 45
const MAX_APPROACHES = 4
/** Largest building that can be nothing but the roof over a stair, m². */
const HUT_M2 = 110

const key = (p: LatLonPoint): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`
const cell = (lat: number, lon: number): number => Math.floor(lat * 1000) * 1_000_000 + Math.floor(lon * 1000)
const metres = (a: LatLonPoint, b: LatLonPoint): number =>
  Math.hypot((b.lat - a.lat) * 111_132, (b.lon - a.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180))
const clean = (g: ReadonlyArray<LatLonPoint | null> | undefined): LatLonPoint[] =>
  (g ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon))
const set = (v: string | undefined): boolean => v !== undefined && v !== 'no'

/** Carried over the street: a deck, a first floor, whatever climbs to one. */
export function isRaised(t: Record<string, string>): boolean {
  if (isUnderStreet(t)) return false
  if (set(t['bridge'])) return true
  const levels = parseLevels(t['level'])
  if (levels.length > 0) return Math.min(...levels) >= 0 && Math.max(...levels) >= 1
  return Number.parseInt(t['layer'] ?? '0', 10) > 0
}

const isSurface = (t: Record<string, string>): boolean =>
  t['highway'] !== 'steps' && t['highway'] !== 'elevator' && t['highway'] !== 'corridor' && !isUnderStreet(t) && !isRaised(t)

/** Is this node the mouth of a station? */
export function isStationMouth(t: Record<string, string>): boolean {
  return t['railway'] === 'subway_entrance' || t['railway'] === 'train_station_entrance'
    || (t['public_transport'] === 'entrance' && t['highway'] === undefined)
}

/** Add to an index what surrounds each of its mouths. Mutates `index`. */
export function describeMouths(elements: ReadonlyArray<unknown>, index: StreetAccessIndex): void {
  const mouths: RawEl[] = []
  const seen = new Set<number>()
  for (const raw of elements) {
    const el = raw as RawEl
    if (el?.type !== 'node' || !el.tags || !isStationMouth(el.tags) || seen.has(el.id)) continue
    if (!Number.isFinite(el.lat) || !Number.isFinite(el.lon)) continue
    seen.add(el.id); mouths.push(el)
  }
  const passages = [...index.passages.values()]
  if (mouths.length === 0 && passages.length === 0) return

  // Everything within a street of a mouth, and nothing else of the city.
  const cells = new Set<number>()
  const near = (p: LatLonPoint): void => {
    for (const a of [-0.001, 0, 0.001]) for (const o of [-0.001, 0, 0.001]) cells.add(cell(p.lat + a, p.lon + o))
  }
  for (const m of mouths) near({ lat: m.lat!, lon: m.lon! })
  for (const p of passages) if (p.head) near(p.head)
  const at = new Map<string, Array<{ way: Way; i: number }>>()
  const huts: Way[] = []
  const seenWays = new Set<number>()
  for (const raw of elements) {
    const el = raw as RawEl
    const t = el?.tags
    if (el?.type !== 'way' || !t || !el.geometry || seenWays.has(el.id)) continue
    const walk = !!t['highway'] && t['area'] !== 'yes'
    const small = !!t['building'] && el.geometry.length >= 4 && el.geometry.length <= 14
    if (!walk && !small) continue
    const first = el.geometry.find((p) => p)
    if (!first || (small && !walk && !cells.has(cell(first.lat, first.lon)))) continue
    seenWays.add(el.id)
    const pts = clean(el.geometry), way: Way = { id: el.id, t, pts }
    if (small) { if (isHut(way)) huts.push(way); if (!walk) continue }
    pts.forEach((p, i) => {
      if (!cells.has(cell(p.lat, p.lon))) return
      const k = key(p), list = at.get(k)
      if (list) list.push({ way, i }); else at.set(k, [{ way, i }])
    })
  }

  const approaches = (from: LatLonPoint): LatLonPoint[][] => {
    const out: LatLonPoint[][] = []
    const queue: Array<{ pts: LatLonPoint[]; len: number; used: number[] }> = [{ pts: [from], len: 0, used: [] }]
    while (queue.length > 0 && out.length < MAX_APPROACHES) {
      const q = queue.shift()!, last = q.pts[q.pts.length - 1]
      let grew = false
      if (q.len < APPROACH_M && q.used.length < 4) for (const { way, i } of at.get(key(last)) ?? []) {
        if (q.used.includes(way.id) || !isSurface(way.t)) continue
        for (const step of [1, -1]) {
          const pts = [...q.pts]
          let len = q.len
          for (let k = i + step; k >= 0 && k < way.pts.length && len < APPROACH_M; k += step) {
            len += metres(pts[pts.length - 1], way.pts[k]); pts.push(way.pts[k])
          }
          if (pts.length === q.pts.length) continue
          grew = true
          queue.push({ pts, len, used: [...q.used, way.id] })
        }
      }
      if (!grew && q.pts.length > 1) out.push(q.pts)
    }
    return out
  }

  const hutOf = (points: ReadonlyArray<LatLonPoint>): Way | undefined => {
    let best: { hut: Way; m2: number } | undefined
    for (const hut of huts) {
      if (metres(hut.pts[0], points[0]) > 30) continue
      if (!points.every((p) => within(p, hut.pts))) continue
      const m2 = areaM2(hut.pts)
      if (!best || m2 < best.m2) best = { hut, m2 }
    }
    return best?.hut
  }
  /** Stairs inside a small building of their own: its outline is theirs. */
  const housed = (a: StreetAccess, node: LatLonPoint): void => {
    const run = a.head && a.foot && a.evidence === 'steps' ? [a.head, middle(a.head, a.foot)] : [node]
    const hut = a.lift ? undefined : hutOf(run)
    if (!hut) return
    // A corridor alone does not fill a building: it has to be no more than a shed.
    if (a.evidence !== 'steps' && (a.evidence !== 'corridor' || areaM2(hut.pts) > 60)) return
    const height = Number.parseFloat(hut.t['height'] ?? '')
    a.hut = { id: hut.id, ring: hut.pts.slice(0, -1), ...(Number.isFinite(height) ? { heightM: height } : {}) }
    index.huts.add(hut.id)
  }

  for (const m of mouths) {
    const t = m.tags!, node = { lat: m.lat!, lon: m.lon! }
    const ways = at.get(key(node)) ?? []
    const train = t['railway'] !== 'subway_entrance'
    let access = index.nodes.get(m.id)
    if (!access) {
      // A train station's door that is really the head of stairs already found.
      const flight = ways.map(({ way }) => [way.id, index.passages.get(way.id)] as const).find(([, a]) => a)
      access = flight ? { ...flight[1]! } : { kind: 'train', evidence: 'none' }
      if (flight) index.passages.delete(flight[0])
      if (t['wheelchair'] === 'yes') access.stepFree = true
      index.nodes.set(m.id, access)
    }
    access.kind = train ? 'train' : 'metro'
    const ref = exitNumber(t['ref'] ?? t['local_ref'])
    if (ref) access.ref = ref
    if (t['entrance'] === 'main') access.main = true
    const levels = parseLevels(t['level'])
    const under = ways.some(({ way }) => isUnderStreet(way.t))

    // Up to a station over the street: the mouth is where those stairs land.
    if (!under && access.evidence !== 'steps') {
      let up: { foot: LatLonPoint; top: LatLonPoint; len: number } | undefined
      for (const { way, i } of ways) {
        if (way.t['highway'] !== 'steps' || (i !== 0 && i !== way.pts.length - 1)) continue
        const incline = (way.t['incline'] ?? '').trim().toLowerCase()
        const climbs = incline.startsWith('up') ? 1 : incline.startsWith('down') ? -1 : 0
        if (!isRaised(way.t) && climbs === 0) continue
        const far = i === 0 ? way.pts[way.pts.length - 1] : way.pts[0]
        const ground = (p: LatLonPoint): boolean => (at.get(key(p)) ?? []).some((w) => isSurface(w.way.t))
        // Is the node the lower end? The arrow says, else the end a pavement reaches.
        const low = climbs !== 0 ? (climbs > 0) === (i === 0) : ground(node)
        const len = metres(node, far)
        if (!up || len < up.len) up = low ? { foot: node, top: far, len } : { foot: far, top: node, len }
      }
      if (up) access.up = { foot: up.foot, top: up.top }
      else if ((ways.length > 0 && ways.every(({ way }) => isRaised(way.t))) || (levels.length > 0 && Math.min(...levels) >= 1)) access.offStreet = 'deck'
    }
    if (access.evidence !== 'steps' && !access.lift && levels.length > 0 && Math.max(...levels) < 0) access.offStreet = 'below'

    housed(access, node)
    const start = access.evidence === 'steps' && access.head ? access.head : node
    const lines = approaches(start)
    if (lines.length === 0 && start !== node) lines.push(...approaches(node))
    if (lines.length > 0) access.approaches = lines
  }
  for (const a of passages) if (a.head) {
    housed(a, a.head)
    const lines = approaches(a.head)
    if (lines.length > 0) a.approaches = lines
  }
}

const middle = (a: LatLonPoint, b: LatLonPoint): LatLonPoint => ({ lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2 })

function areaM2(ring: ReadonlyArray<LatLonPoint>): number {
  const o = ring[0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180)
  let s = 0
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1], b = ring[i]
    s += (a.lon - o.lon) * kx * (b.lat - o.lat) * 111_132 - (b.lon - o.lon) * kx * (a.lat - o.lat) * 111_132
  }
  return Math.abs(s) / 2
}

/** Small, closed, one storey as far as anybody says, and with walls. */
function isHut(w: Way): boolean {
  const t = w.t
  if (key(w.pts[0]) !== key(w.pts[w.pts.length - 1]) || w.pts.length < 5) return false
  if (/^(roof|carport|no|house|detached|apartments|garage|kiosk|toilets)$/.test(t['building']) || t['shop'] || t['amenity']) return false
  if (Number.parseFloat(t['building:levels'] ?? '1') > 1.5 || Number.parseFloat(t['height'] ?? '3') > 6.5) return false
  const m2 = areaM2(w.pts)
  return m2 > 5 && m2 < HUT_M2
}

/** Inside a ring or no more than a hand's breadth out of it. */
function within(p: LatLonPoint, ring: ReadonlyArray<LatLonPoint>): boolean {
  const kx = 111_320 * Math.cos((p.lat * Math.PI) / 180)
  let hit = false, d = Infinity
  for (let i = 1; i < ring.length; i++) {
    const ax = (ring[i - 1].lon - p.lon) * kx, ay = (ring[i - 1].lat - p.lat) * 111_132
    const bx = (ring[i].lon - p.lon) * kx, by = (ring[i].lat - p.lat) * 111_132
    if ((ay > 0) !== (by > 0) && 0 < ax + ((bx - ax) * -ay) / (by - ay)) hit = !hit
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy
    const t = l2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0
    d = Math.min(d, Math.hypot(ax + dx * t, ay + dy * t))
  }
  return hit || d < 0.6
}
