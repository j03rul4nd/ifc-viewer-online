// ─── bus-stop-plan ────────────────────────────────────────────────────────────
// WHERE EACH BUS STOP STANDS, and what of it there is.
//
// The survey gives a point near a kerb. A stop needs more: the road its buses
// use, the side they stop at, where that kerb is, and room for a shelter between
// it and the houses. Found here in that order, for either driving side:
//
//   • the ROAD is the one the point is beside on the side buses open their
//     doors to, or the one its mapped halt lies on;
//   • the KERB is the first asphalt met walking from the point to that road, so
//     a side road or a bay between them counts for what it is;
//   • a CYCLE TRACK between the two makes the strip outside it an island if a
//     stop fits there; if not, the stop stands behind the track;
//   • the MODEL slides along the kerb until it is clear of trees, posts, walls,
//     metro mouths and crossings, and gets smaller where the pavement does.
//
// What nobody surveyed is in `estimated`. PURE: local metres in, plans out.

import type { LatLonPoint, OsmFeature } from './osm-features'
import { edgeM, inside, segmentM, type BusStopInfo } from './bus-stops'
import type { BusStopConvention } from './bus-stop-style'
import { reservedLanes } from './lane-tags'
import { runToEnd, type Steps } from './steps'

export interface V { x: number; y: number }

export type BusSlot =
  | 'shelter' | 'shelter-narrow' | 'flag' | 'shelter-jp' | 'shelter-jp-short' | 'pole-jp' | 'bay-board' | 'bench' | 'bin'

/** A model and where it stands; +X looks at the road. */
export interface BusItem extends V { slot: BusSlot; yaw: number }

export interface BusStopPlan extends V {
  id: string
  name?: string
  number?: string
  yaw: number
  items: BusItem[]
  /** From the road to the pavement, and the way its buses go. */
  out: V
  travel: V
  /** The kerb in front of the stop. */
  kerb: V
  /** The road it is on; null where there is none near enough. */
  road: { id: string; line: V[]; side: 1 | -1; halfM: number; laneM: number; busLane: boolean; cycleM: number } | null
  tactile: boolean
  island?: string
  /** The strip it stands on lies between the road and a cycle track. */
  floating: boolean
  estimated: string[]
}

interface Way { f: OsmFeature; a: V; b: V; half: number }

/** Footprints, metres: depth towards the road, length along it. */
const SIZE: Record<BusSlot, [depth: number, length: number]> = {
  shelter: [1.9, 4.5], 'shelter-narrow': [1.25, 3.4], flag: [0.55, 0.55],
  'shelter-jp': [1.7, 5.2], 'shelter-jp-short': [1.2, 3.2], 'pole-jp': [0.6, 0.6], 'bay-board': [0.5, 1.1], bench: [0.6, 1.9], bin: [0.5, 0.5],
}
const REACH_M = 28
/** A pavement narrower than this between the road and a cycle track is only a kerb. */
const ISLAND_M = 1.7
/** Room left for people to pass. */
const PASS_M = 1.1
const SLIDE_M = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.4, -3.4, 4.5, -4.5, 6, -6, 7.5, -7.5]

class Near<T> {
  private cells = new Map<string, T[]>()
  constructor(private size: number) {}
  add(item: T, pts: ReadonlyArray<V>, pad = 0): void {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y) }
    const s = this.size, i0 = Math.floor((x0 - pad) / s), i1 = Math.floor((x1 + pad) / s), j0 = Math.floor((y0 - pad) / s), j1 = Math.floor((y1 + pad) / s)
    if (!((i1 - i0 + 1) * (j1 - j0 + 1) < 2500)) return
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = `${i},${j}`, c = this.cells.get(k)
      if (c) c.push(item); else this.cells.set(k, [item])
    }
  }
  around(p: V, r: number): T[] {
    const s = this.size, out = new Set<T>()
    for (let i = Math.floor((p.x - r) / s); i <= Math.floor((p.x + r) / s); i++) {
      for (let j = Math.floor((p.y - r) / s); j <= Math.floor((p.y + r) / s); j++) for (const t of this.cells.get(`${i},${j}`) ?? []) out.add(t)
    }
    return [...out]
  }
}

export interface BusPlanOptions { drivesLeft: boolean; style: BusStopConvention }

export function planBusStops(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V, opts: BusPlanOptions): BusStopPlan[] {
  return runToEnd(busStopPlanSteps(features, toLocal, opts))
}

/** `planBusStops`, pausable between stops. */
export function* busStopPlanSteps(
  features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V, { drivesLeft, style }: BusPlanOptions,
): Steps<BusStopPlan[]> {
  const stops = features.filter((f) => f.style.busStop && f.point)
  if (!stops.length) return []
  const cars = new Near<Way>(30), tracks = new Near<Way>(30), crossings = new Near<Way>(30)
  const walls = new Near<V[]>(30), canopies = new Near<V[]>(30), posts = new Near<{ at: V; r: number }>(20), islands = new Map<string, V[]>()
  let k = 0
  for (const f of features) {
    if (++k % 1500 === 0) yield
    if (f.kind === 'road' && f.ring && f.widthM !== undefined && f.vertical?.structure !== 'tunnel') {
      const car = f.style.roadClass === 'vehicular'
      const into = f.style.crossing ? crossings : car ? cars : f.style.highway === 'cycleway' ? tracks : null
      if (!into) continue
      const pts = f.ring.map(toLocal)
      for (let i = 1; i < pts.length; i++) into.add({ f, a: pts[i - 1], b: pts[i], half: f.widthM / 2 }, [pts[i - 1], pts[i]], f.widthM / 2)
    } else if (f.kind === 'building' && f.ring && (f.height.minHeightM ?? 0) < 2.5 && !f.style.openCanopy) {
      const ring = f.ring.map(toLocal)
      walls.add(ring, ring)
    } else if (f.kind === 'building' && f.ring && f.style.openCanopy && f.height.heightM < 7) {
      const ring = f.ring.map(toLocal)
      canopies.add(ring, ring)
    } else if (f.style.busIsland && f.ring) {
      islands.set(f.id, f.ring.map(toLocal))
    } else if (f.point && f.kind === 'tree') {
      const at = toLocal(f.point); posts.add({ at, r: 0.45 }, [at])
    } else if (f.point && (f.kind === 'signal' || (f.kind === 'furniture' && !f.style.busStop))) {
      const at = toLocal(f.point), w = f.style.furniture
      posts.add({ at, r: w === 'street_access' ? 2.6 : w === 'garage_door' ? 3 : 0.35 }, [at])
    }
  }

  const out: BusStopPlan[] = []
  const standing: Array<{ at: V; r: number }> = []
  // Those whose shelter was seen choose their ground first.
  const order = [...stops].sort((a, b) => Number(!!b.style.busStop!.shelter) - Number(!!a.style.busStop!.shelter) || (a.id < b.id ? -1 : 1))
  for (const f of order) {
    yield
    const plan = planOne(f)
    if (plan) out.push(plan)
  }
  return out

  function planOne(f: OsmFeature): BusStopPlan | null {
    const info = f.style.busStop!, p = toLocal(f.point!)
    const halt = info.halt ? toLocal(info.halt) : null
    const estimated: string[] = []
    const road = roadOf(p, halt)
    const ring = info.island ? islands.get(info.island) : undefined
    if (!road) {
      // No street near: a stop on a square or a road nobody drew. It stands where it was seen.
      if (info.poleUnseen) return null
      const slot = style.form === 'japan' ? 'pole-jp' : 'flag'
      const near = ring ? nearestEdge(p, ring) : null
      const o = near ?? { x: 0, y: 1 }, yaw = Math.atan2(-o.y, -o.x)
      return {
        id: f.id, name: f.name, number: info.number, x: p.x, y: p.y, yaw, items: [{ slot: ring ? 'bay-board' : slot, x: p.x, y: p.y, yaw }],
        out: o, travel: drivesLeft ? { x: o.y, y: -o.x } : { x: -o.y, y: o.x }, kerb: p, road: null, tactile: false, floating: false,
        ...(info.island ? { island: info.island } : {}), estimated: ['orientation'],
      }
    }

    const { foot, n, w } = road
    const travel = drivesLeft ? { x: n.y, y: -n.x } : { x: -n.y, y: n.x }
    const yaw = Math.atan2(-n.y, -n.x)
    const at = (across: number, along: number): V => ({ x: foot.x + n.x * across + travel.x * along, y: foot.y + n.y * across + travel.y * along })
    const asphalt = cars.around(p, REACH_M).filter((s) => !apartLevels(s.f, w.f))
    const onRoad = (q: V, pad = 0): boolean => asphalt.some((s) => segmentM(q, s.a, s.b).d < s.half + pad)

    // The kerb, from the stop towards the road; surveyed on the asphalt, away from it.
    let kerb = w.half
    const off = road.off
    if (off > w.half) { for (let d = off; d >= w.half; d -= 0.2) if (onRoad(at(d, 0))) { kerb = d + 0.2; break } }
    if (onRoad(at(kerb + 0.1, 0))) { let d = kerb; while (d < w.half + 14 && onRoad(at(d + 0.1, 0))) d += 0.2; kerb = d }

    // What lies between the kerb and the walls.
    const paths = tracks.around(p, REACH_M).filter((s) => !apartLevels(s.f, w.f))
    const onTrack = (q: V): boolean => paths.some((s) => segmentM(q, s.a, s.b).d < s.half)
    const houses = walls.around(p, REACH_M)
    const walled = (q: V): boolean => houses.some((r) => inside(q, r))
    let start = kerb, floating = false
    const MAX = kerb + 12
    let t0 = NaN, t1 = NaN
    for (let d = kerb; d < Math.min(MAX, Math.max(off, kerb) + 4); d += 0.2) {
      if (onTrack(at(d, 0))) { if (Number.isNaN(t0)) t0 = d; t1 = d + 0.2 } else if (!Number.isNaN(t0)) break
    }
    if (!Number.isNaN(t0)) {
      const fits = t0 - kerb >= ISLAND_M
      if (fits && off < t1) floating = true
      else if (t0 - kerb < ISLAND_M || off >= t1) start = t1
    }
    let end = start
    const stopAt = floating ? t0 : MAX
    while (end < stopAt && !walled(at(end + 0.1, 0)) && !onRoad(at(end + 0.3, 0)) && !(end > start + 0.4 && onTrack(at(end, 0)))) end += 0.2
    const room = end - start

    const posted = [...posts.around(p, REACH_M), ...standing]
    const stripes = crossings.around(p, REACH_M)
    const free = (slot: BusSlot, across: number, along: number): boolean => {
      const [dep, len] = SIZE[slot], c = at(across, along)
      for (const q of posted) {
        const u = (q.at.x - c.x) * n.x + (q.at.y - c.y) * n.y, v = (q.at.x - c.x) * travel.x + (q.at.y - c.y) * travel.y
        const du = Math.max(0, Math.abs(u) - dep / 2), dv = Math.max(0, Math.abs(v) - len / 2)
        if (Math.hypot(du, dv) < q.r + 0.15) return false
      }
      const nu = Math.max(1, Math.ceil(dep / 0.8)), nv = Math.max(1, Math.ceil(len / 0.8))
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const q = at(across + dep * (i / nu - 0.5), along + len * (j / nv - 0.5))
        if (onRoad(q, 0.15) || onTrack(q) || walled(q)) return false
        if (stripes.some((s) => segmentM(q, s.a, s.b).d < s.half + 0.4)) return false
      }
      return true
    }
    const stand = (slot: BusSlot, across: number, along: number, by: ReadonlyArray<number> = SLIDE_M): BusItem | null => {
      for (const s of by) if (free(slot, across, along + s)) {
        const c = at(across, along + s), [dep, len] = SIZE[slot]
        const e = Math.max(0, (len - dep) / 2)
        for (let v = -e; v <= e + 0.01; v += Math.max(0.5, e / 2)) standing.push({ at: { x: c.x + travel.x * v, y: c.y + travel.y * v }, r: dep / 2 })
        return { slot, x: c.x, y: c.y, yaw }
      }
      return null
    }

    // The roof over its queue was drawn as a building of its own: that one is its shelter.
    const roofed = canopies.around(p, 6).some((r) => inside(p, r) || edgeM(p, r) < 3)
    const items: BusItem[] = []
    const jp = style.form === 'japan'
    if (ring || info.island) {
      // A bay of a terminal: its board under the island's roof.
      const across = Math.max(kerb + 0.9, Math.min(off, kerb + 2.2))
      const q = at(across, 0)
      items.push({ slot: 'bay-board', x: q.x, y: q.y, yaw })
    } else {
      if (info.shelter && !roofed) {
        const sizes: BusSlot[] = jp ? ['shelter-jp', 'shelter-jp-short'] : ['shelter', 'shelter-narrow']
        for (const slot of sizes) {
          const dep = SIZE[slot][0]
          if (room < dep + 0.7) continue
          // Where it was seen, if people can still get past in front of it or behind.
          const front = Math.max(0.5, Math.min(1.6, room - dep - PASS_M))
          const across = Math.max(start + 0.5 + dep / 2, Math.min(start + front + dep / 2, end - dep / 2 - 0.1))
          const it = stand(slot, across, 0)
          if (it) { items.push(it); break }
        }
        if (!items.length) estimated.push('no-room-for-its-shelter')
      }
      const under = items[0]
      if (!under || jp) {
        // The pole stands at the head of the queue, ahead of the shelter.
        const slot: BusSlot = jp ? 'pole-jp' : 'flag'
        const ahead = under ? (under.x - foot.x) * travel.x + (under.y - foot.y) * travel.y + SIZE[under.slot][1] / 2 + 0.7 : 0
        const across = start + Math.min(0.75, Math.max(0.45, room / 2))
        const it = stand(slot, across, ahead) ?? (under ? null : stand(slot, start + Math.min(1.6, Math.max(0.45, room - 0.4)), ahead))
        if (it) items.push(it)
        else if (!under) {
          if (info.poleUnseen) return null
          const q = onRoad(p) ? at(start + 0.5, 0) : p
          items.push({ slot, x: q.x, y: q.y, yaw })
        }
        if (it && info.bench && !under) {
          const b = stand('bench', start + Math.min(2.2, Math.max(1, room - 0.6)), -1.8, [0, -0.8, -1.6])
          if (b) items.push(b)
        }
      }
      if (info.bin && under) { const b = stand('bin', start + 1, -SIZE[under.slot][1] / 2 - 0.8, [0, -0.7, 0.4]); if (b) items.push(b) }
    }
    if (info.shelter === undefined && !info.island) estimated.push('shelter')
    if (info.poleUnseen) estimated.push('pole')
    estimated.push('position')

    const main = items[0], head = items[items.length - 1]
    const along = (main.x - foot.x) * travel.x + (main.y - foot.y) * travel.y
    return {
      id: f.id, name: f.name, number: info.number, x: main.x, y: main.y, yaw, items, out: n, travel, kerb: at(kerb, along),
      road: roadInfo(w, foot, n, kerb), tactile: info.tactile === true && !!head, floating,
      ...(info.island ? { island: info.island } : {}), estimated,
    }
  }

  /** What a stop's paint needs to know of its road. */
  function roadInfo(w: Way, foot: V, n: V, kerb: number): BusStopPlan['road'] {
    const st = w.f.style, line = w.f.ring!.map(toLocal)
    const l = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y) || 1
    const side = ((w.b.x - w.a.x) / l) * n.y - ((w.b.y - w.a.y) / l) * n.x > 0 ? 1 : -1
    const oneway = !!st.oneway, reverse = !!st.onewayReverse, lanes = st.lanes
    const kept = st.laneTags ? reservedLanes(st.laneTags, { lanes, oneway, reverse, drivesLeft }) : null
    const cycleM = kept ? kept.cycle[side > 0 ? 0 : 1] : 0
    const width = 2 * w.half, count = lanes ?? Math.max(1, Math.round(width / 3.2))
    return {
      id: w.f.id, line, side, halfM: Math.max(w.half, kerb),
      laneM: Math.max(2.4, Math.min(3.6, (width - (kept ? kept.cycle[0] + kept.cycle[1] : 0)) / count)),
      busLane: !!kept && lanes !== undefined && kept.bus.includes(side > 0 ? 0 : lanes - 1), cycleM,
    }
  }

  function roadOf(p: V, halt: V | null): { w: Way; foot: V; n: V; off: number } | null {
    let best: { w: Way; foot: V; n: V; off: number } | null = null, least = 16
    for (const s of cars.around(p, REACH_M)) {
      const st = s.f.style, l = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y)
      if (l < 0.5) continue
      const d = { x: (s.b.x - s.a.x) / l, y: (s.b.y - s.a.y) / l }
      const hit = segmentM(p, s.a, s.b)
      if (hit.d > REACH_M) continue
      const cross = d.x * (p.y - s.a.y) - d.y * (p.x - s.a.x)
      const slant = Math.abs(hit.d) > 0.3 ? 1 - Math.min(1, Math.abs(cross) / hit.d) : 0
      let side: 1 | -1 = cross >= 0 ? 1 : -1
      // The way traffic goes, and the side it keeps to.
      const flow = st.onewayReverse ? -1 : 1, door: 1 | -1 = (drivesLeft ? flow : -flow) as 1 | -1
      const inOf = hit.d < s.half - 0.4
      if (inOf && st.oneway) side = door
      let score = Math.max(0, hit.d - s.half) + (inOf ? 0.4 : 0) + slant * 12
      if (st.oneway && side !== door) score += 5
      const cls = st.highway ?? ''
      score += cls === 'busway' ? -1.5 : cls === 'service' ? 3.5 : cls === 'living_street' ? 3 : cls === 'track' ? 8 : cls === 'residential' ? 0.8 : 0
      if (s.f.vertical?.structure === 'bridge') score += 6
      if (halt && segmentM(halt, s.a, s.b).d < 1.6) score -= 9
      if (score >= least) continue
      least = score
      const n = { x: -d.y * side, y: d.x * side }
      best = { w: s, foot: { x: hit.x, y: hit.y }, n, off: Math.max(inOf ? s.half : 0, hit.d) }
    }
    return best
  }
}

/** Is one of them over the other? */
const apartLevels = (a: OsmFeature, b: OsmFeature): boolean => (a.vertical?.structure === 'bridge') !== (b.vertical?.structure === 'bridge')

function nearestEdge(p: V, ring: ReadonlyArray<V>): V | null {
  let best: V | null = null, d = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const h = segmentM(p, ring[j], ring[i])
    if (h.d < d && h.d > 0.05) { d = h.d; best = { x: (p.x - h.x) / h.d, y: (p.y - h.y) / h.d } }
  }
  if (best && !inside(p, ring)) best = { x: -best.x, y: -best.y }
  return best
}

export { edgeM }

/**
 * The pavement a stop needs, as an outline: joined to the street's own where there
 * is one, and all there is beside a road nobody drew one for.
 */
export function stopPavement(p: BusStopPlan): V[] | null {
  if (!p.road || p.island) return null
  const n = p.out, t = p.travel
  let a = -1.5, b = 1.5, back = 1.6
  for (const i of p.items) {
    const u = (i.x - p.kerb.x) * n.x + (i.y - p.kerb.y) * n.y, v = (i.x - p.kerb.x) * t.x + (i.y - p.kerb.y) * t.y, [dep, len] = SIZE[i.slot]
    a = Math.min(a, v - len / 2 - 0.5); b = Math.max(b, v + len / 2 + 0.5); back = Math.max(back, u + dep / 2 + 0.3)
  }
  if (back > 8) return null
  // From inside the road, whose asphalt cuts it at the kerb; with its corners drawn in.
  return [[-1, a], [-1, b], [back - 0.5, b], [back, b - 0.5], [back, a + 0.5], [back - 0.5, a]].map(([u, v]) => ({ x: p.kerb.x + n.x * u + t.x * v, y: p.kerb.y + n.y * u + t.y * v }))
}

/**
 * Move a stop to the kerb as it was drawn. The plan knows the roads as surveyed;
 * the street rounds and widens them, and one stop in fifty was left on the asphalt.
 * The furniture is built after the streets, from these same plans.
 */
export function settleOnKerb(p: BusStopPlan, asphalt: (x: number, y: number) => boolean): void {
  if (!p.road || p.island) return
  const n = p.out, on = (u: number): boolean => asphalt(p.kerb.x + n.x * u, p.kerb.y + n.y * u)
  let d = -1.5
  if (!on(d)) return
  while (d < 2.6 && on(d)) d += 0.1
  if (Math.abs(d) < 0.25 || d > 2.5) return
  p.kerb = { x: p.kerb.x + n.x * d, y: p.kerb.y + n.y * d }
  p.road.halfM += d
  // Only away from the asphalt: what stands further back is where it was seen.
  if (d > 0) for (const q of [p, ...p.items]) { q.x += n.x * d; q.y += n.y * d }
}

/** A stop's own strip of kerb: `s` metres ahead of it, `q` metres into the road. */
export function kerbLine(plan: BusStopPlan): ((s: number, q: number) => V) | null {
  const r = plan.road
  if (!r) return null
  // Along the road as drawn, so the paint follows its bend.
  let best = { d: Infinity, i: 1, u: 0, x: 0, y: 0 }
  for (let i = 1; i < r.line.length; i++) { const h = segmentM(plan.kerb, r.line[i - 1], r.line[i]); if (h.d < best.d) best = { d: h.d, i, u: h.u, x: h.x, y: h.y } }
  const a = r.line[best.i - 1], b = r.line[best.i], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const with_ = ((b.x - a.x) * plan.travel.x + (b.y - a.y) * plan.travel.y) / l >= 0 ? 1 : -1
  // How far the kerb is from the middle of the road, where the stop stands.
  const half = best.d
  return (s, q) => {
    let i = best.i, dir = with_, left = Math.abs(s), at = { x: best.x, y: best.y }
    if (s < 0) dir = -dir
    let d = { x: 0, y: 0 }
    for (;;) {
      const to = dir > 0 ? r.line[i] : r.line[i - 1], len = Math.hypot(to.x - at.x, to.y - at.y)
      const A = r.line[i - 1], B = r.line[i], L = Math.hypot(B.x - A.x, B.y - A.y) || 1
      d = { x: ((B.x - A.x) / L) * dir, y: ((B.y - A.y) / L) * dir }
      const last = dir > 0 ? i >= r.line.length - 1 : i <= 1
      if (left <= len || last) { at = { x: at.x + d.x * left, y: at.y + d.y * left }; break }
      left -= len; at = to; i += dir
    }
    if (s < 0) d = { x: -d.x, y: -d.y }
    // Off the kerb, on the side the stop is.
    const n = { x: -d.y, y: d.x }, k = n.x * plan.out.x + n.y * plan.out.y >= 0 ? 1 : -1
    return { x: at.x + n.x * k * (half - q), y: at.y + n.y * k * (half - q) }
  }
}

const kept = new WeakMap<ReadonlyArray<OsmFeature>, { key: string; plans: BusStopPlan[] }>()

/** The plans of a scene, worked out once: the street paints them and the furniture builds them. */
export function* sceneBusStopSteps(
  features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V, opts: BusPlanOptions, key: string,
): Steps<BusStopPlan[]> {
  const had = kept.get(features)
  if (had?.key === key) return had.plans
  const plans = yield* busStopPlanSteps(features, toLocal, opts)
  kept.set(features, { key, plans })
  return plans
}

export type { BusStopInfo }
