// ─── metro-entrance ───────────────────────────────────────────────────────────
// WHERE THE STREET OPENS DOWNWARDS: metro entrances, underpass stairs and lifts.
//
// Two halves, both pure (no three.js, no scene):
//
//   resolveStreetAccess  raw OSM elements → which stairs go DOWN from the street,
//                        from which end, in which direction, and which stairs are
//                        wholly underground. Runs in the parser, because the ways
//                        that answer it (indoor corridors, stairs with
//                        `level=0;-1`) are dropped there and never become features.
//   planEntrances        those facts + the neighbourhood → what to stand where,
//                        clear of carriageways, tracks, buildings, trees and of
//                        each other.
//
// What the survey says: the node, and very often the stairs that start on it
// (24 of the 29 entrance nodes around one large Barcelona square touch a mapped
// `highway=steps`). What it never says: how wide the opening is, how deep it
// goes, what surrounds it. Those are ESTIMATED here, and every plan lists which
// of its numbers are, so nothing downstream can pass a guess for a survey.

import type { LatLonPoint, OsmFeature } from './osm-features'
import type { Steps } from './steps'
import { boxOf, findDoor, inRing, ON_WALL_M, ringDist, type Door } from './entrance-doors'
import { entranceConvention } from './entrance-style'

type V = { x: number; y: number }

// ── From raw elements ─────────────────────────────────────────────────────────

/** What the survey says about one way down from the street. */
export interface StreetAccess {
  /** `metro` and `train` get a station sign; `passage` is an underpass or a car park. */
  kind: 'metro' | 'train' | 'passage'
  /** The access IS a lift (`highway=elevator`), not a flight of stairs. */
  lift?: boolean
  escalator?: boolean
  /** `wheelchair=yes` on the node. */
  stepFree?: boolean
  /** Stairs with an escalator in the same stairwell: the side it is on, looking down. */
  escalatorSide?: 1 | -1
  /** Where the mapped way goes on at the foot, looking down: 1 left, −1 right, 0 ahead. */
  turn?: 1 | 0 | -1
  /** Mapped with a roof over it (`covered`). */
  covered?: boolean
  /** Head of the stairs, on the street, and the foot of their first straight run. */
  head?: LatLonPoint
  foot?: LatLonPoint
  widthM?: number
  /** `head`, `foot` and `widthM` come from the railing mapped round the opening. */
  railed?: boolean
  stepCount?: number
  /** What the direction rests on. */
  evidence: 'steps' | 'corridor' | 'none'
  // ── From entrance-evidence ──
  /** Number or letter of the exit, as mapped. */
  ref?: string
  /** The main door of a station hall. */
  main?: boolean
  /** Paths away from it on the surface: where one leaves a building is the door. */
  approaches?: LatLonPoint[][]
  /** The small building mapped round the stairs, drawn as their house. */
  hut?: { id: number; ring: LatLonPoint[]; heightM?: number }
  /** Stairs that climb from the street to a station over it. */
  up?: { foot: LatLonPoint; top: LatLonPoint }
  /** Nothing of this mouth is at the street: it is on a deck or in a concourse. */
  offStreet?: 'deck' | 'below'
  /** The railing round the opening is mapped as a wall. */
  walled?: boolean
}

interface RawEl {
  type: string
  id: number
  lat?: number
  lon?: number
  tags?: Record<string, string>
  geometry?: Array<LatLonPoint | null>
}

export interface StreetAccessIndex {
  /** By entrance or lift node id. */
  nodes: Map<number, StreetAccess>
  /** Lifts mapped as an outline, by way id: where the cabin stands. */
  liftWays: Map<number, { access: StreetAccess; at: LatLonPoint }>
  /** Stairs down from the street that no entrance node claims, by way id. */
  passages: Map<number, StreetAccess>
  /** Stairs that are not on the surface at all (or are drawn as an opening). */
  buried: Set<number>
  /** Railings and walls mapped round an opening: drawn as its parapet, not twice. */
  parapets: Set<number>
  /** Small buildings that are only the house over a stair. */
  huts: Set<number>
}

const key = (p: LatLonPoint): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`

/** `level=0;-1`, `-2--1`, `0`: the storeys an element reaches. */
export function parseLevels(raw: string | undefined): number[] {
  if (!raw) return []
  const out: number[] = []
  for (const part of raw.split(';')) {
    const range = /^\s*(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)\s*$/.exec(part)
    if (range) { out.push(Number(range[1]), Number(range[2])); continue }
    const n = Number.parseFloat(part)
    if (Number.isFinite(n)) out.push(n)
  }
  return out
}

/** Enclosed and under the street: a bore, a concourse, a corridor at −1. */
export function isUnderStreet(t: Record<string, string>): boolean {
  const tunnel = t['tunnel']
  if (tunnel && tunnel !== 'no' && tunnel !== 'building_passage' && tunnel !== 'covered') return true
  if (t['location'] === 'underground') return true
  const levels = parseLevels(t['level'])
  if (levels.length > 0 && Math.max(...levels) < 0) return true
  const inside = t['highway'] === 'corridor' || (t['indoor'] !== undefined && t['indoor'] !== 'no')
  return inside && Number.parseInt(t['layer'] ?? '0', 10) < 0
}

const groundM = (a: LatLonPoint, b: LatLonPoint): number =>
  Math.hypot((b.lat - a.lat) * 111_132, (b.lon - a.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180))

const PARAPET = new Set(['fence', 'wall', 'handrail', 'guard_rail', 'retaining_wall'])

type Flight = { head: LatLonPoint; tail: LatLonPoint; access: StreetAccess }

/**
 * The railing round a stairwell is often mapped, three sides and open at the
 * head: a survey of the opening's width, length and centre, which nothing else
 * in OSM gives. Where there is one, the opening takes its shape, and flights
 * that share it (stairs beside an escalator) become one opening.
 */
function mergeParapets(
  flights: Map<number, Flight>, barriers: ReadonlyArray<{ id: number; pts: LatLonPoint[]; wall: boolean }>, used: Set<number>,
): void {
  const owner = new Map<number, number>()
  const order = [...flights].sort(([i, a], [j, b]) =>
    Number(!!a.access.escalator) - Number(!!b.access.escalator) || i - j)
  for (const [id, f] of order) {
    const o = f.access.head!
    const kx = 111_320 * Math.cos((o.lat * Math.PI) / 180)
    const fx = (f.access.foot!.lon - o.lon) * kx, fy = (f.access.foot!.lat - o.lat) * 111_132
    const run = Math.hypot(fx, fy)
    if (run < 1) continue
    const c = fx / run, s = fy / run
    const sides: Array<{ id: number; x0: number; x1: number; y0: number; y1: number }> = []
    for (const b of barriers) {
      if (groundM(b.pts[0], o) > run + 25) continue
      const box = { id: b.id, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }
      for (const p of b.pts) {
        const x = (p.lon - o.lon) * kx, y = (p.lat - o.lat) * 111_132
        const u = x * c + y * s, v = -x * s + y * c
        box.x0 = Math.min(box.x0, u); box.x1 = Math.max(box.x1, u)
        box.y0 = Math.min(box.y0, v); box.y1 = Math.max(box.y1, v)
      }
      if (box.x0 < -3 || box.x1 > run + 4 || box.y0 < -6 || box.y1 > 6 || box.x1 - box.x0 < run * 0.4) continue
      sides.push(box)
    }
    // One railing round both sides, or one on each.
    const round = sides.filter((b) => b.y0 < -0.5 && b.y1 > 0.5).sort((a, b) => (a.y1 - a.y0) - (b.y1 - b.y0))[0]
    const left = sides.filter((b) => b.y0 > 0.4).sort((a, b) => a.y0 - b.y0)[0]
    const right = sides.filter((b) => b.y1 < -0.4).sort((a, b) => b.y1 - a.y1)[0]
    const hull = round ?? (left && right
      ? { x0: Math.min(left.x0, right.x0), x1: Math.max(left.x1, right.x1), y0: right.y1, y1: left.y0 } : null)
    if (!hull) continue
    const ids = round ? [round.id] : [left.id, right.id]
    const first = ids.map((b) => owner.get(b)).find((v) => v !== undefined)
    if (first !== undefined) {
      // The same stairwell: whoever asks for this flight gets the first one's.
      flights.set(id, { ...f, access: flights.get(first)!.access })
      continue
    }
    for (const b of ids) { owner.set(b, id); used.add(b) }
    if (barriers.some((b) => b.wall && ids.includes(b.id))) f.access.walled = true
    const mid = (hull.y0 + hull.y1) / 2, start = Math.max(-1.5, Math.min(1.5, hull.x0))
    const at = (u: number): LatLonPoint => ({ lat: o.lat + (u * s + mid * c) / 111_132, lon: o.lon + (u * c - mid * s) / kx })
    f.access = { ...f.access, head: at(start), foot: at(hull.x1), widthM: Math.min(12, hull.y1 - hull.y0 - 0.2), railed: true }
  }
}

/**
 * An escalator mapped a step away from the stairs, side by side, is in the same
 * stairwell: two holes there would push each other out of place.
 */
function mergeTwins(flights: Map<number, Flight>): void {
  const sideOf = (o: StreetAccess, p: LatLonPoint): number => {
    const kx = 111_320 * Math.cos((p.lat * Math.PI) / 180), a = o.head!, b = o.foot!
    return Math.sign((b.lon - a.lon) * kx * (p.lat - a.lat) * 111_132 - (b.lat - a.lat) * 111_132 * (p.lon - a.lon) * kx)
  }
  const kept: StreetAccess[] = []
  const order = [...flights].sort(([i, a], [j, b]) =>
    Number(!!a.access.escalator) - Number(!!b.access.escalator) || i - j)
  for (const [id, f] of order) {
    const a = f.access.head!, b = f.access.foot!
    const kx = 111_320 * Math.cos((a.lat * Math.PI) / 180)
    const twin = f.access.railed ? undefined : kept.find((o) => {
      const ux = (o.foot!.lon - o.head!.lon) * kx, uy = (o.foot!.lat - o.head!.lat) * 111_132
      const vx = (b.lon - a.lon) * kx, vy = (b.lat - a.lat) * 111_132
      const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy)
      if (lu < 1 || lv < 1 || (ux * vx + uy * vy) / (lu * lv) < 0.95) return false
      const dx = (a.lon - o.head!.lon) * kx, dy = (a.lat - o.head!.lat) * 111_132
      const reach = (o.widthM ?? ENTRANCE_DEFAULTS.widthM) / 2 + 0.3
      return Math.abs(dx * uy - dy * ux) / lu < reach && Math.abs(dx * ux + dy * uy) / lu < 3
    })
    if (twin) {
      const side = f.access.escalator && !twin.escalator ? sideOf(twin, a) : 0
      if (side && twin.escalatorSide === undefined) twin.escalatorSide = side > 0 ? 1 : -1
      flights.set(id, { ...f, access: twin })
    }
    else kept.push(f.access)
  }
}

/** An entrance node this near a flight's end is its entrance, metres. */
const NEAR_STAIRS_M = 8
/** Longest landing between two flights of one way down, metres. */
const LANDING_REACH_M = 8

/** The first straight run from `points[0]`: a flight cannot bend, a way can. */
function straightRun(points: ReadonlyArray<LatLonPoint>): LatLonPoint {
  const dir = (a: LatLonPoint, b: LatLonPoint): number =>
    Math.atan2(b.lat - a.lat, (b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180))
  // Very short first segments are a mapper's tail, not a flight of their own.
  let first = 1
  while (first < points.length - 1 && groundM(points[0], points[first]) < 0.8) first++
  let end = first
  const bearing = dir(points[0], points[first])
  while (end + 1 < points.length) {
    let turn = Math.abs(dir(points[end], points[end + 1]) - bearing)
    if (turn > Math.PI) turn = 2 * Math.PI - turn
    if (turn > 0.35) break
    end++
  }
  return points[end]
}

/**
 * Read every way down from the street out of a raw Overpass reply.
 *
 * Which END of a flight is the street is decided on evidence, best first:
 * `incline`; which end touches something underground; which end is the entrance
 * node. A flight is an access only when something says it goes BELOW the street
 * — an ordinary stair between two streets must stay a stair.
 */
export function resolveStreetAccess(elements: ReadonlyArray<unknown>): StreetAccessIndex {
  const out: StreetAccessIndex = { nodes: new Map(), liftWays: new Map(), passages: new Map(), buried: new Set(), parapets: new Set(), huts: new Set() }
  const entrances: RawEl[] = []
  const steps = new Map<number, RawEl & { pts: LatLonPoint[] }>()
  const liftOutlines = new Map<number, RawEl & { pts: LatLonPoint[] }>()
  const barriers: Array<{ id: number; pts: LatLonPoint[]; wall: boolean }> = []
  const seenBarriers = new Set<number>()
  const wanted = new Set<string>()
  const seenNodes = new Set<number>()
  for (const raw of elements) {
    const el = raw as RawEl
    const t = el?.tags
    if (!t) continue
    if (el.type === 'node' && (t['railway'] === 'subway_entrance' || t['highway'] === 'elevator')) {
      if (!Number.isFinite(el.lat) || !Number.isFinite(el.lon) || seenNodes.has(el.id)) continue
      seenNodes.add(el.id)
      entrances.push(el)
      wanted.add(key({ lat: el.lat!, lon: el.lon! }))
    } else if (el.type === 'way' && el.geometry && PARAPET.has(t['barrier'] ?? '')) {
      const pts = el.geometry.filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon))
      // A street's own railing or a garden wall is longer than any stairwell.
      if (pts.length >= 2 && pts.length <= 24 && !seenBarriers.has(el.id)) { seenBarriers.add(el.id); barriers.push({ id: el.id, pts, wall: /wall/.test(t['barrier']) }) }
    } else if (el.type === 'way' && el.geometry && (t['highway'] === 'steps' || t['highway'] === 'elevator')) {
      const pts = el.geometry.filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon))
      if (pts.length < 2) continue
      if (t['highway'] === 'steps') {
        steps.set(el.id, { ...el, pts })
        wanted.add(key(pts[0])); wanted.add(key(pts[pts.length - 1]))
      } else {
        liftOutlines.set(el.id, { ...el, pts })
        for (const p of pts) wanted.add(key(p))
      }
    }
  }
  if (entrances.length === 0 && steps.size === 0 && liftOutlines.size === 0) return out

  // Who touches those points. One pass over the reply; only wanted points kept.
  const touching = new Map<string, Array<{ el: RawEl; index: number }>>()
  // Writing a key costs more than all the rest here, and nearly every point of a
  // city is refused: its latitude alone says so.
  const lat7 = (p: LatLonPoint): number => Math.round(p.lat * 1e7)
  const wantedLat = new Set<number>()
  for (const k of wanted) for (const d of [-1, 0, 1]) wantedLat.add(Math.round(Number.parseFloat(k) * 1e7) + d)
  const seenWays = new Set<number>()
  for (const raw of elements) {
    const el = raw as RawEl
    if (el?.type !== 'way' || !el.geometry || !el.tags || seenWays.has(el.id)) continue
    if (!el.tags['highway'] && !el.tags['area:highway']) continue
    seenWays.add(el.id)
    el.geometry.forEach((p, index) => {
      if (!p || !wantedLat.has(lat7(p))) return
      const k = key(p)
      if (!wanted.has(k)) return
      const list = touching.get(k)
      if (list) list.push({ el, index }); else touching.set(k, [{ el, index }])
    })
  }
  const others = (p: LatLonPoint, id: number): RawEl[] =>
    (touching.get(key(p)) ?? []).filter((w) => w.el.id !== id).map((w) => w.el)
  const entranceAt = new Map(entrances.filter((e) => e.tags!['railway'] === 'subway_entrance')
    .map((e) => [key({ lat: e.lat!, lon: e.lon! }), e]))

  /** Flights that go down from the street, head first. */
  const flights = new Map<number, Flight>()
  /**
   * Points already under the street because a flight ends there: its foot, and
   * the landing beyond it when that is a scrap of path to more stairs. Survey
   * tags stop at the first flight; what hangs from its foot is down there too.
   */
  const sunk = new Set<string>()
  const landings = new Set<number>()
  const surfaceWay = (o: RawEl): boolean => {
    const t = o.tags!
    return t['highway'] !== 'steps' && !isUnderStreet(t) && (t['indoor'] === undefined || t['indoor'] === 'no')
      && (t['bridge'] === undefined || t['bridge'] === 'no')
  }
  const readFlights = (): void => {
    flights.clear(); out.buried.clear()
    for (const s of steps.values()) {
      const t = s.tags!
      const a = s.pts[0], b = s.pts[s.pts.length - 1]
      const under = isUnderStreet(t)
      const levels = parseLevels(t['level'])
      // From the street UP, to a deck or a first floor: whatever passes below it.
      if (!under && levels.length > 0 && Math.min(...levels) >= 0 && Math.max(...levels) >= 1) continue
      // The same, said with a bridge or a layer: stairs up to an elevated station
      // start at an entrance too, and were dug into the street.
      if (!under && levels.length === 0 && ((t['bridge'] ?? 'no') !== 'no' || Number.parseInt(t['layer'] ?? '0', 10) > 0)) continue
      const below = (p: LatLonPoint): boolean => sunk.has(key(p)) || others(p, s.id).some((o) => isUnderStreet(o.tags!))
      const surface = (p: LatLonPoint): boolean => !sunk.has(key(p)) && others(p, s.id).some(surfaceWay)
      const incline = (t['incline'] ?? '').trim().toLowerCase()
      const down = incline.startsWith('down') || /^-\d/.test(incline)
      const up = incline.startsWith('up') || /^\d/.test(incline)
      const belowA = below(a), belowB = below(b)
      let headIsA: boolean | null = down ? true : up ? false : null
      if (headIsA === null && belowA !== belowB) headIsA = belowB
      if (headIsA === null) headIsA = entranceAt.has(key(a)) ? true : entranceAt.has(key(b)) ? false : null
      const reachesDown = under || (levels.length > 0 && Math.min(...levels) < 0)
      if (headIsA === null) { if (under) out.buried.add(s.id); continue }

      const head = headIsA ? a : b, tail = headIsA ? b : a
      const headBelow = headIsA ? belowA : belowB, tailBelow = headIsA ? belowB : belowA
      // The next flight of one already open: under the street, not a second hole.
      if (sunk.has(key(head))) { out.buried.add(s.id); continue }
      // Stairs from the street down to an entrance no street reaches: that is the
      // way in, though nobody mapped the corridor behind it.
      const downToDoor = (down || up) && entranceAt.has(key(tail)) && surface(head) && !surface(tail)
      const goesBelow = reachesDown || tailBelow || downToDoor || entranceAt.has(key(head))
      // An entrance node at the FOOT belongs to stairs that come down to it.
      const claimed = entranceAt.has(key(head)) || (entranceAt.has(key(tail)) && (tailBelow || reachesDown || downToDoor))
      const onStreet = entranceAt.has(key(head)) || (surface(head) && !headBelow)
      if (goesBelow && (onStreet || (claimed && !headBelow))) {
        const pts = headIsA ? s.pts : [...s.pts].reverse()
        const width = Number.parseFloat(t['width'] ?? '')
        const count = /^\d+$/.test(t['step_count'] ?? '') ? Number(t['step_count']) : undefined
        flights.set(s.id, {
          head, tail,
          access: {
            kind: claimed ? 'metro' : 'passage',
            escalator: t['conveying'] !== undefined && t['conveying'] !== 'no' ? true : undefined,
            head, foot: straightRun(pts),
            widthM: Number.isFinite(width) && width > 0.6 ? Math.min(12, width) : undefined,
            stepCount: count && count > 1 ? Math.min(400, count) : undefined,
            covered: (t['covered'] !== undefined && t['covered'] !== 'no') || t['shelter'] === 'yes' ? true : undefined,
            evidence: 'steps',
          },
        })
        out.buried.add(s.id)
      } else if (under) out.buried.add(s.id)
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    readFlights()
    const before = sunk.size
    for (const f of [...flights.values()]) {
      sunk.add(key(f.tail))
      for (const o of others(f.tail, -1)) {
        const g = o.geometry!, p = g[0], q = g[g.length - 1]
        if (!p || !q || o.tags!['highway'] === 'steps' || groundM(p, q) > LANDING_REACH_M) continue
        const far = key(p) === key(f.tail) ? q : key(q) === key(f.tail) ? p : null
        if (far && !entranceAt.has(key(far)) && !others(far, o.id).some(surfaceWay)) { sunk.add(key(far)); landings.add(o.id) }
      }
    }
    if (sunk.size === before) break
  }
  // The flights after the first landing: below the street because the one above
  // them is, whatever their own tags forget to say.
  const frontier = [...flights.values()].map((f) => f.tail)
  while (frontier.length > 0) {
    for (const o of others(frontier.pop()!, -1)) {
      const s = steps.get(o.id)
      if (!s || out.buried.has(s.id)) continue
      out.buried.add(s.id)
      frontier.push(s.pts[0], s.pts[s.pts.length - 1])
    }
  }

  for (const id of landings) out.buried.add(id)

  // Which way the passage goes on from the foot: it is mapped, and it is what
  // somebody at the top of the stairs looks for.
  for (const [id, f] of flights) {
    const a = f.access.head!, b = f.tail
    const kx = 111_320 * Math.cos((b.lat * Math.PI) / 180)
    const ux = (b.lon - a.lon) * kx, uy = (b.lat - a.lat) * 111_132, lu = Math.hypot(ux, uy)
    if (lu < 1) continue
    let turn: number | undefined
    for (const o of others(b, id)) {
      const g = o.geometry!, i = g.findIndex((q) => q && key(q) === key(b))
      for (const n of [g[i - 1], g[i + 1]]) {
        if (!n) continue
        const vx = (n.lon - b.lon) * kx, vy = (n.lat - b.lat) * 111_132, lv = Math.hypot(vx, vy)
        if (lv < 0.5) continue
        const dot = (ux * vx + uy * vy) / (lu * lv), side = (ux * vy - uy * vx) / (lu * lv)
        if (dot < -0.5) continue // back under the stairs: not seen from above
        const way = dot > 0.7 ? 0 : side > 0 ? 1 : -1
        if (turn === undefined || way === 0) turn = way
      }
    }
    if (turn !== undefined) f.access.turn = turn as 1 | 0 | -1
  }

  mergeParapets(flights, barriers, out.parapets)
  mergeTwins(flights)

  const claimedFlights = new Set<number>()
  const loose: RawEl[] = []
  for (const e of entrances) {
    const t = e.tags!
    const at = { lat: e.lat!, lon: e.lon! }
    const metro = t['railway'] === 'subway_entrance'
    const lift = t['highway'] === 'elevator'
    const ways = touching.get(key(at)) ?? []
    const stepFree = t['wheelchair'] === 'yes' ? true : undefined
    if (lift) {
      // A lift in a building or up to a footbridge is not a way down from the
      // street; only one that reaches something under it is.
      const down = ways.some((w) => isUnderStreet(w.el.tags!)) || parseLevels(t['level']).some((l) => l < 0)
      const levels = parseLevels(t['level'])
      const atStreet = levels.length === 0 || Math.max(...levels) >= 0
      const outdoors = ways.some((w) => !isUnderStreet(w.el.tags!) && w.el.tags!['indoor'] === undefined)
      if (metro || (down && atStreet && outdoors)) {
        out.nodes.set(e.id, { kind: metro ? 'metro' : 'passage', lift: true, stepFree, evidence: 'none' })
      }
      continue
    }
    // Stairs before an escalator beside them, then the one with the longer run.
    const mine = ways.filter((w) => flights.has(w.el.id) && !claimedFlights.has(w.el.id))
      .sort((p, q) => Number(!!flights.get(p.el.id)!.access.escalator) - Number(!!flights.get(q.el.id)!.access.escalator)
        || p.el.id - q.el.id)
    if (mine.length > 0) {
      claimedFlights.add(mine[0].el.id)
      out.nodes.set(e.id, { ...flights.get(mine[0].el.id)!.access, kind: 'metro', stepFree })
      continue
    }
    loose.push(e)
  }
  // Entrances mapped a few metres before their stairs, on a scrap of footway:
  // after every direct claim, so nobody takes a neighbour's flight.
  for (const e of loose) {
    const at = { lat: e.lat!, lon: e.lon! }
    const stepFree = e.tags!['wheelchair'] === 'yes' ? true : undefined
    let best: { id: number; d: number } | null = null
    for (const [id, f] of flights) {
      if (claimedFlights.has(id)) continue
      const d = Math.min(groundM(at, f.head), groundM(at, f.tail)) + (f.access.escalator ? 1 : 0)
      if (d < NEAR_STAIRS_M && (!best || d < best.d)) best = { id, d }
    }
    if (best) {
      claimedFlights.add(best.id)
      out.nodes.set(e.id, { ...flights.get(best.id)!.access, kind: 'metro', stepFree })
      continue
    }
    // Only a corridor: it leaves the entrance under the street, so the stairs
    // go down towards it.
    const corridor = (touching.get(key(at)) ?? []).find((w) => isUnderStreet(w.el.tags!) && w.el.tags!['highway'] !== 'steps')
    const g = corridor?.el.geometry
    const next = g?.[corridor!.index + 1] ?? g?.[corridor!.index - 1]
    if (next) { out.nodes.set(e.id, { kind: 'metro', head: at, foot: next, stepFree, evidence: 'corridor' }); continue }
    out.nodes.set(e.id, { kind: 'metro', stepFree, evidence: 'none' })
  }
  const opened = new Set([...claimedFlights].map((id) => flights.get(id)!.access))
  for (const [id, f] of flights) {
    if (opened.has(f.access)) continue // shares a stairwell that is already open
    opened.add(f.access)
    // A second flight at an entrance (stairs beside the escalator) keeps its
    // opening but not a second sign.
    if (!claimedFlights.has(id)) out.passages.set(id, { ...f.access, kind: 'passage' })
  }
  for (const [id, w] of liftOutlines) {
    const near = w.pts.flatMap((p) => others(p, id))
    const down = near.some((o) => isUnderStreet(o.tags!)) || parseLevels(w.tags!['level']).some((l) => l < 0)
    const outdoors = near.some((o) => !isUnderStreet(o.tags!) && o.tags!['indoor'] === undefined)
    const ring = w.pts.slice(0, -1).length > 2 ? w.pts.slice(0, -1) : w.pts
    const at = {
      lat: ring.reduce((n, p) => n + p.lat, 0) / ring.length,
      lon: ring.reduce((n, p) => n + p.lon, 0) / ring.length,
    }
    if (down && outdoors) out.liftWays.set(id, { access: { kind: 'passage', lift: true, evidence: 'none' }, at })
  }
  return out
}

// ── Placement ─────────────────────────────────────────────────────────────────

/** Estimated sizes, metres. OSM maps none of them; typical of street entrances. */
export const ENTRANCE_DEFAULTS = {
  /** Two people passing and a handrail each side. */
  widthM: 2.6,
  /** Opening in the pavement: past it the flight is under the slab. */
  lengthM: 5.2,
  minLengthM: 3.6,
  minWidthM: 1.7,
  riserM: 0.17,
  goingM: 0.3,
  /** Steps down to the first landing when nobody counted them. */
  steps: 20,
  /** Room for the parapet round the opening. */
  parapetM: 0.2,
  liftM: 2.1,
} as const

/** Farthest an entrance may move off its mapped point to find free pavement. */
export const MAX_SHIFT_M = 3.5

/**
 * What a mouth is built as. `kind` says how it opens (a hole, a cabin, a door in
 * a wall, only a sign); this says which of the forms of that it takes.
 */
export type MouthType =
  /** A hole in the pavement with a railing, a solid wall, or a wall of a building on one side. */
  | 'open' | 'walled' | 'narrow'
  /** Wide enough for a handrail down the middle: a plaza, a sunken court. */
  | 'wide'
  /** The same hole under a glass roof; under a roof on three walls; in a small building of its own. */
  | 'canopy' | 'shelter' | 'kiosk'
  /** A door in the ground floor with stairs behind it; the doors of a station hall. */
  | 'doorway' | 'hall'
  /** The way in under a viaduct, at street level. */
  | 'gate'
  | 'lift'
  /** Stairs up to a station over the street: they are drawn already, this marks them. */
  | 'raised'
  | 'sign'

export interface EntrancePlan {
  id: string
  kind: 'stairs' | 'lift' | 'facade' | 'sign'
  type: MouthType
  metro: boolean
  /** A railway station's, not a metro's. */
  train: boolean
  escalator: boolean
  escalatorSide: 1 | 0 | -1
  turn: 1 | 0 | -1
  covered: boolean
  /** Head of the stairs / centre of the cabin / foot of the facade or the post. */
  x: number
  y: number
  /** Way DOWN for stairs; way OUT of the door for a lift; outward normal of a facade. */
  yaw: number
  lengthM: number
  widthM: number
  steps: number
  riserM: number
  /** Where the station sign stands, when there is one and it has room. */
  sign: V | null
  /** Exit number and name, as mapped. */
  ref?: string
  name?: string
  /** Height of the little building, when it is one. */
  heightM?: number
  /** Side, looking down, on which a building's wall stands in for the parapet. */
  wallSide: 1 | 0 | -1
  /** What `yaw` rests on, best evidence first. */
  orientation: 'steps' | 'corridor' | 'path' | 'sidewalk' | 'road' | 'building' | 'none'
  /** Distance moved off the mapped point, metres, and what stood there. */
  shiftM: number
  movedFor?: Blocker
  /** Other mapped mouths that are this same one. */
  also: string[]
  /** Which of the numbers above are typical values, not survey. */
  estimated: Array<'width' | 'length' | 'depth' | 'orientation' | 'type'>
}

export type Blocker = 'traffic' | 'object' | 'building' | 'mouth'

interface Seg { a: V; b: V; half: number }
interface Around {
  /** Carriageways and tracks: nothing may stand in them. */
  traffic: Seg[]
  /** Paths, for orientation only. */
  paths: Seg[]
  buildings: V[][]
  points: V[]
  /** Roofs on posts and decks overhead: under one, a mouth needs no roof. */
  roofs: V[][]
  decks: Seg[]
}

const LOOK_M = 26

function distToSeg(p: V, s: Seg): { d: number; at: V } {
  const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y
  const l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / l2)) : 0
  const at = { x: s.a.x + dx * t, y: s.a.y + dy * t }
  return { d: Math.hypot(p.x - at.x, p.y - at.y), at }
}

const inside = inRing

/** An oriented rectangle: from its head midpoint `at`, `l` along `yaw`, `w` across. */
export interface Footprint { at: V; yaw: number; l: number; w: number; back?: number }

const toRect = (r: Footprint, p: V): V => {
  const c = Math.cos(r.yaw), s = Math.sin(r.yaw), x = p.x - r.at.x, y = p.y - r.at.y
  return { x: x * c + y * s, y: -x * s + y * c }
}

/** Distance from a segment to an oriented rectangle; 0 when they touch. */
export function segToRect(a: V, b: V, r: Footprint): number {
  const p = toRect(r, a), q = toRect(r, b)
  const x0 = -(r.back ?? 0), x1 = r.l, y0 = -r.w / 2, y1 = r.w / 2
  // Liang–Barsky: does the segment enter the box at all?
  let lo = 0, hi = 1
  const dx = q.x - p.x, dy = q.y - p.y
  let hit = true
  for (const [d, m] of [[-dx, p.x - x0], [dx, x1 - p.x], [-dy, p.y - y0], [dy, y1 - p.y]]) {
    if (Math.abs(d) < 1e-12) { if (m < 0) { hit = false; break } continue }
    const t = m / d
    if (d < 0) lo = Math.max(lo, t); else hi = Math.min(hi, t)
    if (lo > hi) { hit = false; break }
  }
  if (hit) return 0
  const box = (v: V): number => Math.hypot(Math.max(x0 - v.x, 0, v.x - x1), Math.max(y0 - v.y, 0, v.y - y1))
  let best = Math.min(box(p), box(q))
  const s: Seg = { a: p, b: q, half: 0 }
  for (const c of [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]) best = Math.min(best, distToSeg(c, s).d)
  return best
}

export function footprintCorners(r: Footprint): V[] {
  const c = Math.cos(r.yaw), s = Math.sin(r.yaw), b = r.back ?? 0
  return [[-b, -r.w / 2], [r.l, -r.w / 2], [r.l, r.w / 2], [-b, r.w / 2]]
    .map(([x, y]) => ({ x: r.at.x + x * c - y * s, y: r.at.y + x * s + y * c }))
}

function rectsOverlap(p: Footprint, q: Footprint): boolean {
  const c = footprintCorners(p)
  const d = footprintCorners(q)
  if (c.some((_, i) => segToRect(c[i], c[(i + 1) % 4], q) === 0)) return true
  return d.some((_, i) => segToRect(d[i], d[(i + 1) % 4], p) === 0)
}

/** What a rectangle would stand on, or null when the place is free. */
function blocker(r: Footprint, around: Around, taken: ReadonlyArray<Footprint>): Blocker | null {
  for (const s of around.traffic) if (segToRect(s.a, s.b, r) < s.half + 0.25) return 'traffic'
  for (const p of around.points) if (segToRect(p, p, r) < 0.45) return 'object'
  for (const ring of around.buildings) {
    if (inside(r.at, ring)) return 'building'
    for (let i = 0; i < ring.length; i++) if (segToRect(ring[i], ring[(i + 1) % ring.length], r) < 0.15) return 'building'
    if (ring.some((p) => segToRect(p, p, r) === 0)) return 'building'
  }
  return taken.some((t) => rectsOverlap(r, t)) ? 'mouth' : null
}

const free = (r: Footprint, around: Around, taken: ReadonlyArray<Footprint>): boolean => blocker(r, around, taken) === null

/** Moves tried, nearest first; the across moves come before the long ones along. */
const MOVES: ReadonlyArray<{ along: number; across: number; d: number }> = (() => {
  const out: Array<{ along: number; across: number; d: number }> = []
  for (let a = -3; a <= 3; a += 0.75) for (let c = -3; c <= 3; c += 0.5) {
    const d = Math.hypot(a, c)
    if (d <= MAX_SHIFT_M) out.push({ along: a, across: c, d })
  }
  return out.sort((p, q) => p.d - q.d || p.along - q.along || p.across - q.across)
})()

/** What can be in the way of a mouth, with its bounds worked out once. */
interface Nearby {
  points: LatLonPoint[]
  lines: Array<{ f: OsmFeature; ring: LatLonPoint[]; s: number; w: number; n: number; e: number }>
}

function* nearbyOf(features: ReadonlyArray<OsmFeature>): Steps<Nearby> {
  const out: Nearby = { points: [], lines: [] }
  let k = 0
  for (const f of features) {
    if (++k % 4000 === 0) yield
    if (f.point) {
      if (f.kind === 'tree' || f.kind === 'signal' || (f.kind === 'furniture' && !f.style.access)) out.points.push(f.point)
      continue
    }
    if (!f.ring || f.ring.length < 2 || (f.kind !== 'road' && f.kind !== 'rail' && f.kind !== 'building')) continue
    let s = 90, w = 180, n = -90, e = -180
    for (const p of f.ring) {
      if (p.lat < s) s = p.lat
      if (p.lat > n) n = p.lat
      if (p.lon < w) w = p.lon
      if (p.lon > e) e = p.lon
    }
    out.lines.push({ f, ring: f.ring, s, w, n, e })
  }
  return out
}

function gather(at: V, features: Nearby, toLocal: (p: LatLonPoint) => V, origin: LatLonPoint): Around {
  const out: Around = { traffic: [], paths: [], buildings: [], points: [], roofs: [], decks: [] }
  const dLat = LOOK_M / 111_132
  const dLon = LOOK_M / (111_320 * Math.max(0.05, Math.cos((origin.lat * Math.PI) / 180)))
  const near = (p: LatLonPoint): boolean => Math.abs(p.lat - origin.lat) < dLat && Math.abs(p.lon - origin.lon) < dLon
  for (const p of features.points) if (near(p)) out.points.push(toLocal(p))
  for (const { f, ring: line, s, w, n, e } of features.lines) {
    if (n < origin.lat - dLat || s > origin.lat + dLat || e < origin.lon - dLon || w > origin.lon + dLon) continue
    if (f.kind === 'building') {
      const ring = line.map(toLocal)
      // Closed twice in some replies: an edge of no length has no normal.
      if (Math.hypot(ring[0].x - ring[ring.length - 1].x, ring[0].y - ring[ring.length - 1].y) < 0.01) ring.pop()
      if (f.style.openCanopy || (f.height.minHeightM ?? 0) > 2) out.roofs.push(ring)
      else out.buildings.push(ring)
      continue
    }
    if (f.widthM === undefined || f.style.crossing || f.style.accessKind) continue
    const structure = f.vertical?.structure
    if (structure === 'tunnel') continue
    if (structure === 'bridge') {
      const pts = line.map(toLocal)
      for (let i = 1; i < pts.length; i++) out.decks.push({ a: pts[i - 1], b: pts[i], half: f.widthM / 2 })
      continue
    }
    const list = f.kind === 'rail' || f.style.roadClass !== 'pedestrian' ? out.traffic : out.paths
    const pts = line.map(toLocal)
    for (let i = 1; i < pts.length; i++) {
      const seg = { a: pts[i - 1], b: pts[i], half: f.widthM / 2 }
      if (distToSeg(at, seg).d < LOOK_M + seg.half) list.push(seg)
    }
  }
  return out
}

/** The part of the neighbourhood that something within `reach` of `at` can touch. */
function closer(a: Around, at: V, reach: number): Around {
  return {
    traffic: a.traffic.filter((s) => distToSeg(at, s).d < reach + s.half + 0.3),
    paths: [], roofs: [], decks: [],
    points: a.points.filter((p) => Math.hypot(p.x - at.x, p.y - at.y) < reach + 0.5),
    buildings: a.buildings.filter((r) => inside(at, r)
      || r.some((p, i) => distToSeg(at, { a: p, b: r[(i + 1) % r.length], half: 0 }).d < reach + 0.2)),
  }
}

const angleOf = (s: Seg): number => Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x)

function nearest(at: V, segs: ReadonlyArray<Seg>, reach: number): { seg: Seg; d: number; at: V } | null {
  let best: { seg: Seg; d: number; at: V } | null = null
  for (const seg of segs) {
    if (Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y) < 0.5) continue
    const h = distToSeg(at, seg)
    if (h.d <= reach && (!best || h.d < best.d)) best = { seg, d: h.d, at: h.at }
  }
  return best
}

/** The nearest building wall, with its outward normal. */
function wallNear(at: V, around: Around, reach: number): { at: V; out: number; d: number; along: number } | null {
  let best: { at: V; out: number; d: number; along: number } | null = null
  for (const ring of around.buildings) for (let i = 0; i < ring.length; i++) {
    const seg = { a: ring[i], b: ring[(i + 1) % ring.length], half: 0 }
    const len = Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y)
    if (len < 1.6) continue
    const h = distToSeg(at, seg)
    if (h.d > reach || (best && h.d >= best.d)) continue
    // Keep the doorway on the wall, not hanging off its corner.
    const dx = (seg.b.x - seg.a.x) / len, dy = (seg.b.y - seg.a.y) / len
    const m = Math.min(1.5, len / 2)
    const t = Math.max(m, Math.min(len - m, (h.at.x - seg.a.x) * dx + (h.at.y - seg.a.y) * dy))
    const p = { x: seg.a.x + dx * t, y: seg.a.y + dy * t }
    const probe = { x: p.x - dy * 0.3, y: p.y + dx * 0.3 }
    const side = inside(probe, ring) ? -1 : 1
    best = { at: p, out: Math.atan2(dx * side, -dy * side), d: h.d, along: Math.atan2(dy, dx) }
  }
  return best
}

/** A place for the post by an opening, or near a point; null when nothing is free. */
function signSpot(candidates: ReadonlyArray<V>, around: Around, taken: ReadonlyArray<Footprint>): V | null {
  for (const p of candidates) if (free({ at: p, yaw: 0, l: 0.15, w: 0.3, back: 0.15 }, around, taken)) return p
  return null
}

/** From this width a stair has a handrail down its middle, metres. */
const WIDE_M = 4.2
/** Doors of a station hall; the main one. */
const HALL_M = 5.4, MAIN_HALL_M = 8.4

/**
 * Decide what each mapped way down looks like and where it stands.
 *
 * The order of preference is honesty first: a real opening where the pavement
 * has room for one, a doorway where the entrance is in a building, and only the
 * sign when neither fits — an opening in the middle of a carriageway says
 * something false about the street, a sign says only what was mapped.
 *
 * What says WHERE, best first: the mapped stairs, the mapped path out of a
 * building, the wall, the edge of the pavement.
 */
export function* entrancePlanSteps(
  features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V,
): Steps<EntrancePlan[]> {
  const D = ENTRANCE_DEFAULTS
  const out: EntrancePlan[] = []
  const taken: Footprint[] = []
  // Mapped stairs first: they have the best claim to their exact place. A little
  // building is surveyed twice over.
  const rank = (f: OsmFeature): number => {
    const a = f.style.access!
    return (a.hut ? -8 : 0) + (a.evidence === 'steps' ? 0 : 4) + (a.kind !== 'passage' ? 0 : 2) + (a.lift ? 1 : 0)
  }
  const wanted = features.filter((f) => f.style.access && f.point && !f.style.access.offStreet)
    .sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1))
  if (wanted.length === 0) return out
  const convention = entranceConvention(wanted[0].point!.lat, wanted[0].point!.lon)
  // A lift up to a footbridge is already a shaft (bridge-access); only its sign is missing.
  const decks = new Set<string>()
  if (wanted.some((f) => f.style.access!.lift)) {
    for (const f of features) if (f.vertical?.structure === 'bridge' && f.ring) for (const p of f.ring) decks.add(key(p))
  }

  const nearby = yield* nearbyOf(features)
  /** What is already open, by what was mapped: one flight, one house, one point. */
  const opened = new Map<string, EntrancePlan | null>()
  const nodes: Array<{ at: V; lift: boolean; plan: EntrancePlan | null }> = []
  for (const f of wanted) {
    yield
    const access = f.style.access!
    const metro = access.kind !== 'passage'
    const node = toLocal(f.point!)
    // Two entrance nodes on one stairwell: one opening, one sign.
    const same = access.hut ? `hut${access.hut.id}` : access.evidence === 'steps' ? key(access.head!) + key(access.foot!)
      : access.up ? `up${key(access.up.foot)}` : null
    const twin = (same !== null && opened.has(same) ? { plan: opened.get(same)! } : undefined)
      ?? nodes.find((n) => n.lift === !!access.lift && Math.hypot(n.at.x - node.x, n.at.y - node.y) < 1.2)
    if (twin) { twin.plan?.also.push(f.id); continue }

    const around = gather(node, nearby, toLocal, f.point!)
    const base = {
      id: f.id, metro, train: access.kind === 'train', escalator: !!access.escalator,
      escalatorSide: (access.escalatorSide ?? 0) as EntrancePlan['escalatorSide'], turn: access.turn ?? 0,
      covered: !!access.covered, lengthM: 0, widthM: 0, steps: 0,
      riserM: D.riserM, sign: null as V | null, shiftM: 0, wallSide: 0 as EntrancePlan['wallSide'], also: [] as string[],
      ...(access.ref ? { ref: access.ref } : {}), ...(f.name ? { name: f.name } : {}),
    }
    const before = out.length
    const done = (): void => {
      const plan = out.length > before ? out[out.length - 1] : null
      if (same !== null) opened.set(same, plan)
      nodes.push({ at: node, lift: !!access.lift, plan })
    }
    const signOnly = (yaw: number, orientation: EntrancePlan['orientation']): void => {
      if (!metro) return
      const ring: V[] = [node]
      for (const r of [1, 2, 3]) for (let k = 0; k < 8; k++) {
        ring.push({ x: node.x + r * Math.cos((k * Math.PI) / 4), y: node.y + r * Math.sin((k * Math.PI) / 4) })
      }
      const at = signSpot(ring, around, taken)
      if (!at) return
      taken.push({ at, yaw: 0, l: 0.3, w: 0.6, back: 0.3 })
      out.push({
        ...base, kind: 'sign', type: 'sign', ...at, yaw, sign: at, orientation,
        shiftM: Math.hypot(at.x - node.x, at.y - node.y), estimated: orientation === 'none' ? ['orientation'] : [],
      })
    }
    const head = access.head ? toLocal(access.head) : node
    const foot = access.foot ? toLocal(access.foot) : null
    const run = foot ? Math.hypot(foot.x - head.x, foot.y - head.y) : 0
    const down = foot && run > 0.5 ? { x: foot.x - head.x, y: foot.y - head.y } : undefined
    const approaches = (access.approaches ?? []).map((l) => l.map(toLocal))
    const path = nearest(head, around.paths, 14)
    const steps = Math.max(8, Math.min(40, access.stepCount ?? D.steps))

    /** A doorway in a wall, slid along it when somebody is there already. */
    const doorway = (door: Door): boolean => {
      const wall = door.left + door.right
      const want = base.train ? (access.main ? MAIN_HALL_M : HALL_M) : Math.max(1.6, Math.min(4, access.widthM ?? 2.4))
      const w = Math.min(want, Math.max(1.2, wall - 0.5)), side = { x: -Math.sin(door.out), y: Math.cos(door.out) }
      // Clear of the corners first; `left` is on +side, looking out.
      const lo = -(door.right - w / 2 - 0.2), hi = door.left - w / 2 - 0.2
      const inWall = (s: number): number => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, s)))
      for (const s of [0, 1.4, -1.4, 2.8, -2.8]) {
        const u = inWall(s), at = { x: door.at.x + side.x * u, y: door.at.y + side.y * u }
        const r: Footprint = { at: { x: at.x + Math.cos(door.out) * 0.1, y: at.y + Math.sin(door.out) * 0.1 }, yaw: door.out, l: 0.7, w: w + 0.3 }
        if (taken.some((t) => rectsOverlap(r, t))) continue
        // A wall somebody only guessed at does not open onto a carriageway.
        if (door.evidence === 'wall' && around.traffic.some((q) => segToRect(q.a, q.b, r) < q.half)) continue
        taken.push(r)
        out.push({
          ...base, kind: 'facade', type: base.train ? 'hall' : 'doorway', ...at, yaw: door.out, widthM: w, steps, sign: at,
          orientation: door.evidence === 'wall' ? 'building' : door.evidence === 'stairs' ? 'steps' : 'path',
          shiftM: Math.hypot(at.x - node.x, at.y - node.y),
          estimated: [...(access.widthM === undefined ? ['width' as const] : []), ...(door.evidence === 'wall' ? ['orientation' as const] : []), 'depth'],
        })
        return true
      }
      return false
    }
    const doorFrom = (from: V, reach: number): Door | null => findDoor({
      from, approaches, down, buildings: around.buildings, reach,
      street: (p) => nearest(p, around.paths, 14)?.d ?? nearest(p, around.traffic, 14)?.d ?? 14,
    })

    // ── Stairs up to a station over the street ──────────────────────────────
    if (access.up) {
      const a = toLocal(access.up.foot), b = toLocal(access.up.top), yaw = Math.atan2(b.y - a.y, b.x - a.x)
      const c = Math.cos(yaw), s = Math.sin(yaw)
      const near: Array<[number, number]> = [[-0.4, 2.1], [-0.4, -2.1], [0.6, 2.4], [0.6, -2.4], [-1.6, 1.8], [-1.6, -1.8], [-1.2, 2.8], [-1.2, -2.8],
        [2, 2.4], [2, -2.4], [-2.6, 0], [-2.6, 2.2], [-2.6, -2.2], [4, 2.6], [4, -2.6], [0, 3.6], [0, -3.6], [6, 3], [6, -3]]
      // A stair and the escalator beside it, mapped as two entrances: one sign.
      const pair = out.find((q) => q.type === 'raised' && q.name === f.name && q.ref === access.ref && Math.hypot(q.x - a.x, q.y - a.y) < 6)
      if (pair) { pair.also.push(f.id); continue }
      const at = signSpot(near.map(([x, y]) => ({ x: a.x + x * c - y * s, y: a.y + x * s + y * c })), around, taken)
      if (at) {
        taken.push({ at, yaw: 0, l: 0.3, w: 0.6, back: 0.3 })
        out.push({ ...base, kind: 'sign', type: 'raised', ...at, yaw, sign: at, orientation: 'steps', shiftM: Math.hypot(at.x - node.x, at.y - node.y), estimated: [] })
      }
      done(); continue
    }

    // ── A little building of its own ────────────────────────────────────────
    const box = access.hut ? boxOf(access.hut.ring.map(toLocal)) : null
    if (box) {
      const out0 = approaches[0]?.find((p) => Math.hypot(p.x - head.x, p.y - head.y) > 1)
      const way = down ?? (out0 ? { x: head.x - out0.x, y: head.y - out0.y } : { x: box.at.x - head.x, y: box.at.y - head.y })
      // Down its own length unless the stairs plainly go across it.
      const quarter = [0, 1, 2, 3].map((k) => box.yaw + (k * Math.PI) / 2)
      const l0 = Math.hypot(way.x, way.y) || 1
      // The front is the side the head of the stairs is at.
      const front = (y: number, k: number): number => {
        const l = (k % 2 ? box.w : box.l) / 2, w = k % 2 ? box.l : box.w, x = box.at.x - Math.cos(y) * l, v = box.at.y - Math.sin(y) * l
        return segToRect(head, head, { at: { x, y: v }, yaw: y, l: 0.01, w })
      }
      const yaw = quarter.map((y, k) => ({ y, s: (Math.cos(y) * way.x + Math.sin(y) * way.y) / l0 + (k % 2 ? 0 : 0.12) - 0.5 * Math.min(3, front(y, k)) }))
        .sort((p, q) => q.s - p.s)[0]
      const along = quarter.indexOf(yaw.y) % 2 === 0
      const L = along ? box.l : box.w, W = along ? box.w : box.l
      if (L > 2.6 && W > 1.5) {
        const at = { x: box.at.x - (Math.cos(yaw.y) * L) / 2, y: box.at.y - (Math.sin(yaw.y) * L) / 2 }
        taken.push({ at, yaw: yaw.y, l: L, w: W })
        out.push({
          ...base, kind: 'stairs', type: 'kiosk', ...at, yaw: yaw.y, lengthM: L, widthM: W, steps, sign: at,
          heightM: Math.max(2.8, Math.min(5, access.hut!.heightM ?? 3.2)),
          orientation: down ? (access.evidence === 'corridor' ? 'corridor' : 'steps') : 'building', shiftM: 0,
          estimated: access.stepCount === undefined ? ['depth'] : [],
        })
        done(); continue
      }
    }

    // ── In a building, or on its wall ───────────────────────────────────────
    if (!access.lift || !metro) {
      const touches = (p: V): boolean => around.buildings.some((r) => inside(p, r) || ringDist(p, r) < ON_WALL_M)
      if (touches(head)) {
        const deep = around.buildings.some((r) => inside(head, r) && ringDist(head, r) > ON_WALL_M)
        const door = metro ? doorFrom(head, 14) : null
        // Stairs that leave the wall behind them and go down in the pavement are
        // no door. A corridor is no witness: under the street it goes anywhere.
        const beside = !deep && access.evidence === 'steps' && foot !== null && !touches(foot)
        if (!beside && door && doorway(door)) { done(); continue }
        if (deep || (!beside && door)) { done(); continue }
      } else if (metro && foot && down && access.evidence === 'steps' && around.buildings.some((r) => inside(foot, r) && ringDist(foot, r) > 0.8)) {
        // The first steps are on the pavement, the rest behind the wall.
        const door = findDoor({ from: foot, approaches: [[foot, head]], buildings: around.buildings, reach: 0 })
        if (door && Math.hypot(door.at.x - head.x, door.at.y - head.y) < 2.6 && doorway(door)) { done(); continue }
      }
    }
    const overhead = (p: V): boolean => around.roofs.some((r) => inside(p, r)) || around.decks.some((s) => distToSeg(p, s).d < s.half)
    if (base.train && !down) {
      // No building and no stairs: under the tracks it is a gate between their
      // piers. In the open air nothing says what it is.
      const door = doorFrom(node, 3)
      if (door && doorway(door)) { done(); continue }
      const first = approaches[0]?.find((p) => Math.hypot(p.x - node.x, p.y - node.y) > 1)
      if (first && overhead(node)) {
        const yaw = Math.atan2(first.y - node.y, first.x - node.x)
        const w = [5.4, 4, 2.8].find((v) => free({ at: node, yaw, l: 0.3, w: v + 0.5, back: 0.3 }, around, taken))
        if (w) {
          taken.push({ at: node, yaw, l: 0.3, w: w + 0.5, back: 0.3 })
          out.push({ ...base, kind: 'facade', type: 'gate', ...node, yaw, widthM: w, sign: node, orientation: 'path', estimated: ['width'] })
          done(); continue
        }
      }
      signOnly(0, 'none'); done(); continue
    }

    // ── In the pavement ─────────────────────────────────────────────────────
    let yaw = 0
    let orientation: EntrancePlan['orientation'] = 'none'
    const road = nearest(head, around.traffic, 22)
    const wall = wallNear(head, around, 10)
    if (down) {
      yaw = Math.atan2(down.y, down.x)
      orientation = access.evidence === 'corridor' ? 'corridor' : 'steps'
    } else if (path) { yaw = angleOf(path.seg); orientation = 'sidewalk' }
    else if (road) { yaw = angleOf(road.seg); orientation = 'road' }
    else if (wall) { yaw = wall.along; orientation = 'building' }

    if (access.lift) {
      if (decks.has(key(f.point!))) { signOnly(yaw, orientation); done(); continue }
      // The door looks at the path people arrive by.
      const door = path && path.d > 0.3 ? Math.atan2(path.at.y - node.y, path.at.x - node.x)
        : path ? angleOf(path.seg) + Math.PI / 2 : yaw + Math.PI / 2
      const c = Math.cos(door), s = Math.sin(door), h = D.liftM / 2
      const fit = MOVES.find((m) => free({
        at: { x: node.x + m.along * c - m.across * s, y: node.y + m.along * s + m.across * c }, yaw: door, l: h, w: D.liftM, back: h,
      }, around, taken))
      if (!fit) {
        // A lift in a building opens in its wall.
        const inWall = metro ? doorFrom(node, 6) : null
        if (!inWall || !doorway(inWall)) signOnly(yaw, orientation)
        done(); continue
      }
      const at = { x: node.x + fit.along * c - fit.across * s, y: node.y + fit.along * s + fit.across * c }
      taken.push({ at, yaw: door, l: h, w: D.liftM, back: h })
      out.push({
        ...base, kind: 'lift', type: 'lift', ...at, yaw: door, lengthM: D.liftM, widthM: D.liftM, sign: at, orientation,
        shiftM: fit.d, estimated: ['width', 'length', ...(path ? [] : ['orientation' as const])],
      })
      done(); continue
    }

    // Step-free, and no lift, stairs or corridor mapped: whether it is a cabin, a
    // ramp or a level door nobody says. The sign claims no more than the node.
    const inWall = (): boolean => { const d = metro ? doorFrom(head, 3) : null; return !!d && doorway(d) }
    if (access.stepFree && access.evidence === 'none') { if (!inWall()) signOnly(yaw, orientation); done(); continue }

    if (orientation === 'none') { signOnly(0, 'none'); done(); continue }

    const riserM = D.riserM
    const wantL = Math.max(D.minLengthM, Math.min(9, access.evidence === 'steps' && run > 2 ? run : D.lengthM), access.railed ? Math.min(run, 18) : 0)
    const wantW = access.widthM ?? (access.escalator ? D.minWidthM : D.widthM + (access.escalatorSide ? 1.1 : 0))
    const lengths = [...new Set([wantL, Math.min(wantL, D.lengthM), Math.min(wantL, 4.4), D.minLengthM])]
    const widths = [...new Set([wantW, Math.min(wantW, 2.1), Math.min(wantW, D.minWidthM)])]
    // Mapped stairs say which way is down; a sidewalk only says which line.
    const yaws = access.evidence === 'none' ? [yaw, yaw + Math.PI] : [yaw]
    let best: { r: Footprint; d: number; cost: number } | null = null
    const r0: Footprint = { at: head, yaw, l: wantL + D.parapetM, w: wantW + 2 * D.parapetM }
    if (access.railed) {
      // A surveyed railing outranks a carriageway whose width is a guess: it
      // stands where it was mapped, or not at all.
      if (!taken.some((t) => rectsOverlap(r0, t))) best = { r: r0, d: 0, cost: 0 }
    } else {
      const tight = closer(around, head, MAX_SHIFT_M + Math.hypot(wantL + D.parapetM, wantW / 2 + D.parapetM))
      // A mapped head is worth more than a typical width: it gets narrower and
      // shorter before it moves.
      const k = access.evidence === 'none' ? 1 : 0.5
      for (const l of lengths) for (const w of widths) for (const y of yaws) {
        const loss = ((wantL - l) * 0.35 + (wantW - w) * 1.2) * k
        if (best && loss >= best.cost) continue
        yield
        const c = Math.cos(y), s = Math.sin(y)
        for (const m of MOVES) {
          const cost = loss + m.d
          if (best && cost >= best.cost) break
          const at = { x: head.x + m.along * c - m.across * s, y: head.y + m.along * s + m.across * c }
          const r: Footprint = { at, yaw: y, l: l + D.parapetM, w: w + 2 * D.parapetM }
          if (free(r, tight, taken)) { best = { r, d: m.d, cost }; break }
        }
      }
    }
    if (!best) {
      if (!inWall()) signOnly(yaw, orientation)
      done(); continue
    }
    const r = best.r
    const movedFor = best.d > 0 ? blocker(r0, around, taken) : null
    taken.push(r)
    const c = Math.cos(r.yaw), s = Math.sin(r.yaw)
    const place = (x: number, y: number): V => ({ x: r.at.x + x * c - y * s, y: r.at.y + x * s + y * c })
    const widthM = r.w - 2 * D.parapetM, lengthM = r.l - D.parapetM
    const wallSide = ([1, -1] as const).find((k) => [0.25, 0.5, 0.75].every((u) => {
      const p = place(r.l * u, k * (r.w / 2 + 0.55))
      return around.buildings.some((q) => inside(p, q))
    })) ?? 0
    // The survey decides the form where it says anything; then what is over it
    // and beside it; then the custom of the country, as the guess it is.
    const roofed = overhead(place(lengthM / 2, 0))
    const guess = !access.railed && !roofed && !access.covered && !access.escalator && widthM < WIDE_M
    const type: MouthType = roofed ? (widthM >= WIDE_M ? 'wide' : access.walled ? 'walled' : 'open')
      : access.covered || access.escalator ? (convention.roofed ? 'shelter' : 'canopy')
        : widthM >= WIDE_M ? 'wide' : access.railed ? (access.walled ? 'walled' : 'open')
          : convention.roofed && metro ? 'shelter' : wallSide ? 'narrow' : metro ? 'open' : 'walled'
    const edge = r.w / 2 + 0.4
    const sign = !metro ? null : type === 'shelter' ? r.at : signSpot([
      place(-0.1, -edge), place(-0.1, edge), place(r.l * 0.5, -edge), place(r.l * 0.5, edge),
      place(r.l + 0.5, 0), place(-1.2, -edge), place(-1.2, edge),
    ], around, taken)
    if (sign && type !== 'shelter') taken.push({ at: sign, yaw: r.yaw, l: 0.2, w: 0.5, back: 0.2 })
    out.push({
      ...base, kind: 'stairs', type, ...r.at, yaw: r.yaw, lengthM, widthM, steps, riserM, sign,
      wallSide: type === 'shelter' ? 0 : wallSide, orientation, shiftM: best.d, ...(movedFor ? { movedFor } : {}),
      estimated: [
        ...(access.widthM === undefined ? ['width' as const] : []),
        ...(access.evidence === 'steps' && run > 2 ? [] : ['length' as const]),
        ...(access.stepCount === undefined ? ['depth' as const] : []),
        ...(access.evidence === 'none' ? ['orientation' as const] : []),
        ...(guess ? ['type' as const] : []),
      ],
    })
    done()
  }
  return out
}
