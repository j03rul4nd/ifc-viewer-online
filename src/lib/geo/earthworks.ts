// ─── earthworks ───────────────────────────────────────────────────────────────
// WHERE THE GROUND IS CUT OPEN FOR A SUNK WAY, AND WHERE IT IS BUILT UP UNDER A
// RAISED ONE.
//
// The vertical solver gives every way a height. This turns those heights into
// the two solids they imply: a CUT, the open trench a way runs in between the
// street and the mouth of its tunnel, and a BANK, the ramp or embankment that
// carries a way up to its bridge.
//
// Both are worked out for all the ways together, never one at a time. Two
// carriageways side by side are one trench with one wall each side; drawn way
// by way they had four, and the two in the middle stood across the other's
// lanes. So each way gives a strip, the strips are joined into one outline (and
// a gap too narrow to be anything is closed), and walls are built along that
// outline only.
//
// OSM records none of this: the outline comes from estimated widths and
// estimated depths, and whoever draws it has to say so.
//
// PURE: plain metres in a local frame. No scene, no materials.

import ClipperLib, { type Paths } from 'clipper-lib'
import type { FunctionalType, StructureType } from './vertical'
import { CROSSING_CLEARANCE_M } from './vertical'
import type { CarParkWay } from './parking-access'
import { runToEnd, type Steps } from './steps'

export interface P2 { x: number; y: number }

/** A way with its solved heights, in local metres. */
export interface EarthWay {
  id: string
  points: ReadonlyArray<P2>
  stationM: ReadonlyArray<number>
  elevationM: ReadonlyArray<number>
  groundM: ReadonlyArray<number>
  halfWidthM: number
  functional: FunctionalType
  structure: StructureType
  /** The solver takes this way down on purpose: its ground may be opened. */
  sunk?: boolean
  /** Which layer draws it. Every way counts for what crosses it. */
  drawn: boolean
  name?: string
  carPark?: CarParkWay
  /** Its fill and its sides are deck-merge's: one outline with the decks it meets. */
  decked?: boolean
}

/** Below the ground by this much, a way needs the ground opened, metres. */
export const CUT_FROM_M = 0.12
/** A cutting nowhere this deep is not dug, metres. */
export const CUT_WORTH_M = 1
/** Above it by this much, it needs something to stand on, metres. */
export const BANK_FROM_M = 0.45
/** Room between the carriageway and the wall of its trench, metres. */
export const TRENCH_SHOULDER_M = 0.55
/** Verge outside the carriageway of a ramp, metres. */
export const BANK_SHOULDER_M = 0.35
/** Strips nearer than twice this are one trench, one bank, metres. */
const CLOSE_GAP_M: Record<'cut' | 'bank', number> = { cut: 1.3, bank: 1.5 }
/** An island of ground smaller than this inside a cutting is dug away with it. */
const MIN_ISLAND_M2 = 40
/** Less bank than this beside an opening is not a bank, metres. */
const STUB_M = 9
/** Longest wall piece: short enough to follow the ground and the ramp, metres. */
const WALL_STEP_M = 4
/** A covered stretch up to twice this long is seen through from end to end, metres. */
export const BORE_LENGTH_M = 24
/** How far in a long bore is drawn: far enough for its lamps to run off into the dark, metres. */
const BORE_DEEP_M = 60
/** …and of a vault with its lamps on, which is looked into from outside. */
const VAULT_DEEP_M = 150
/** Least headroom drawn at a mouth: lower, and it reads as a drain, metres. */
const MIN_MOUTH_M = 3
/** What stays between the opening and the street above it, metres. */
export const LINTEL_M = 0.5

/** What a car park leaves of that, metres. */
const CAR_LINTEL_M = 0.3
/** Room between a car park's ramp and its wall: the kerb a tyre scrapes, metres. */
const CAR_SHOULDER_M = 0.3
/** Shorter than this it is a passage; and what the hill has to stand over the road near the mouth, metres. */
export const VAULT_FROM_M = 120, VAULT_COVER_M = 9
/** …or this much near the mouth, and so much further in. */
export const HILL_FROM_M = 6, HILL_M = 18
/** The vault of a tunnel into a hillside, or null where it passes under a street. */
function vaultOf(w: EarthWay, path: ReadonlyArray<{ x: number; y: number; bedM: number; groundM: number }>, whole: number): Portal['vault'] | null {
  if (w.carPark || whole < VAULT_FROM_M || (w.functional !== 'road' && w.functional !== 'railway')) return null
  let run = 0, cover = 0
  for (let i = 0; i < path.length && run < 90; i++) { if (i) run += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y); cover = Math.max(cover, path[i].groundM - path[i].bedM) }
  // Where the slope begins gently, it is a hill all the same if it gets high further in.
  if (cover < VAULT_COVER_M && !(cover >= HILL_FROM_M && path.some((p) => p.groundM - p.bedM >= HILL_M))) return null
  const halfM = w.halfWidthM + shoulderOf(w) + (w.functional === 'road' ? 0.35 : 0.2)
  return { halfM, crownM: vaultCrownM(halfM, w.functional) }
}
/** A wider road has a higher vault; under the wires of a railway it is as high at least. */
export const vaultCrownM = (halfM: number, f: FunctionalType): number => Math.max(f === 'railway' ? 7 : 6.2, Math.min(8.4, 2.6 + 0.8 * halfM))
const shoulderOf = (w: EarthWay): number => (w.carPark ? CAR_SHOULDER_M : TRENCH_SHOULDER_M)
const leastMouthM = (w: EarthWay): number => (w.carPark ? w.carPark.headroomM - 0.2 : MIN_MOUTH_M)

export interface Portal {
  /** The way whose mouth this is. */
  wayId: string
  at: P2
  /** Unit vector INTO the bore. */
  into: P2
  /**
   * How far the mouth runs back per metre across, to the left of `into`: the
   * mouths of parallel tracks under an oblique road stand in one oblique wall.
   */
  skew: number
  /** Half the clear opening, metres. */
  halfWidthM: number
  heightM: number
  /** Road level and street level at the mouth. */
  bedM: number
  groundM: number
  /** The road inside: from the mouth inwards. */
  bore: Array<P2 & { bedM: number; groundM: number }>
  /** The bore comes out again at its end: nothing to close it with. */
  through: boolean
  /** It goes into a hillside: a vault with a front of its own, not a box under a street (tunnel-portal). */
  vault?: { crownM: number; halfM: number }
}

export interface RegionVertex extends P2 {
  /** Level of the way beside this point, and of the ground on ITS centreline. */
  roadM: number
  roadGroundM: number
  /** Ground at the point itself. */
  groundM: number
  /** The edge that starts here crosses a carriageway: an end, not a side. */
  cap: boolean
  /** Only people use the way beside this point. */
  walk: boolean
}

export interface Region {
  outer: RegionVertex[]
  holes: RegionVertex[][]
}

export interface Earthworks {
  ways: ReadonlyArray<EarthWay>
  cuts: Region[]
  banks: Region[]
  /** Raised ground carried over a way that passes through it. */
  spans: Region[]
  portals: Portal[]
  /** Stations of each way that lie in an open cut / on a bank, metres. */
  openOn: Map<string, Array<[number, number]>>
  bankOn: Map<string, Array<[number, number]>>
  spanOn: Map<string, Array<[number, number]>>
  /** The same as `spanOn` for the ways of deck-merge, which draws them. */
  carriedOn: Map<string, Array<[number, number]>>
  /** Level of the road in an open cut at a point, or null outside every cut. */
  cutAt(x: number, y: number): RegionVertex | null
  /**
   * Is there another raised way beside this point, at about this level? Then
   * the two are one deck and nothing stands between them.
   */
  besideM(x: number, y: number, elevationM: number, exceptId: string): boolean
  /** Clear width to the raised way beside a point, looking along `n`, or null past `withinM`. */
  gapM(x: number, y: number, n: P2, elevationM: number, exceptId: string, withinM: number): number | null
  /** How far the highest track near a point stands over its ground, metres. */
  riseBesideM(x: number, y: number, withinM: number): number
  /** Is that track carried on a bridge there, rather than on a bank? */
  bridgedBeside(x: number, y: number, withinM: number): boolean
  /**
   * A ring at a level, less the streets and tracks that run under it: where it
   * can come down to the ground.
   */
  footing(ring: ReadonlyArray<P2>, elevationM: number, marginM: number): P2[][]
  /** Does a street or a track run under a point, at least `belowM` below a level. */
  under(x: number, y: number, elevationM: number, marginM: number, exceptId: string): boolean
}

/** Ways looked at between two pauses for the main thread. */
const WAYS_PER_STEP = 200
const UNIT = 1000
const toPath = (ring: ReadonlyArray<P2>): Array<{ X: number; Y: number }> =>
  ring.map((p) => ({ X: Math.round(p.x * UNIT), Y: Math.round(p.y * UNIT) }))

/** A way's own part between two stations, with both ends exact. */
function part(w: EarthWay, s0: number, s1: number): Array<P2 & { s: number; e: number; g: number }> {
  const out: Array<P2 & { s: number; e: number; g: number }> = []
  const add = (s: number): void => {
    let i = 0
    while (i < w.stationM.length - 2 && w.stationM[i + 1] < s) i++
    const run = w.stationM[i + 1] - w.stationM[i]
    const t = run > 0 ? Math.max(0, Math.min(1, (s - w.stationM[i]) / run)) : 0
    const mix = (a: number, b: number): number => a + (b - a) * t
    out.push({ s, x: mix(w.points[i].x, w.points[i + 1].x), y: mix(w.points[i].y, w.points[i + 1].y),
      e: mix(w.elevationM[i], w.elevationM[i + 1]), g: mix(w.groundM[i], w.groundM[i + 1]) })
  }
  add(s0)
  for (let i = 0; i < w.stationM.length; i++) if (w.stationM[i] > s0 + 0.01 && w.stationM[i] < s1 - 0.01) add(w.stationM[i])
  add(s1)
  return out
}

/** Runs of stations where `f` (sampled at the points, linear between) is positive. */
export function positiveRuns(stationM: ReadonlyArray<number>, f: ReadonlyArray<number>): Array<[number, number]> {
  const out: Array<[number, number]> = []
  let from = f[0] > 0 ? stationM[0] : NaN
  for (let i = 1; i < f.length; i++) {
    if (f[i - 1] > 0 === f[i] > 0) continue
    const s = stationM[i - 1] + (stationM[i] - stationM[i - 1]) * (f[i - 1] / (f[i - 1] - f[i]))
    if (f[i] > 0) from = s
    else { out.push([from, s]); from = NaN }
  }
  if (Number.isFinite(from)) out.push([from, stationM[stationM.length - 1]])
  return out.filter(([a, b]) => b - a > 0.5)
}

function minus(runs: ReadonlyArray<[number, number]>, holes: ReadonlyArray<[number, number]>): Array<[number, number]> {
  let out = runs.map((r) => [r[0], r[1]] as [number, number])
  for (const [a, b] of holes) {
    out = out.flatMap(([s, e]): Array<[number, number]> =>
      b <= s || a >= e ? [[s, e]] : [[s, Math.min(e, a)], [Math.max(s, b), e]])
  }
  return out.filter(([a, b]) => b - a > 0.5)
}

function mergeRuns(runs: Array<[number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (const r of runs.sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1]
    if (last && r[0] <= last[1] + 1) last[1] = Math.max(last[1], r[1])
    else out.push([r[0], r[1]])
  }
  return out
}

/** Segments of every way on a grid: the lateral questions all go through it. */
class Lanes {
  private readonly cells = new Map<number, number[]>()
  private readonly segs: Array<{ w: number; i: number }> = []
  constructor(private readonly ways: ReadonlyArray<EarthWay>, private readonly cell = 16) {
    ways.forEach((way, w) => {
      const r = way.halfWidthM + 4
      for (let i = 0; i + 1 < way.points.length; i++) {
        const a = way.points[i], b = way.points[i + 1], id = this.segs.length
        this.segs.push({ w, i })
        const x1 = Math.floor((Math.max(a.x, b.x) + r) / cell), y1 = Math.floor((Math.max(a.y, b.y) + r) / cell)
        for (let x = Math.floor((Math.min(a.x, b.x) - r) / cell); x <= x1; x++) {
          for (let y = Math.floor((Math.min(a.y, b.y) - r) / cell); y <= y1; y++) {
            const k = this.key(x, y), list = this.cells.get(k)
            if (list) list.push(id); else this.cells.set(k, [id])
          }
        }
      }
    })
  }
  private key(x: number, y: number): number { return (x + 32768) * 65536 + (y + 32768) }
  /** Each way near a point, once, at its nearest place. */
  near(x: number, y: number): Array<{ w: number; s: number; d: number; e: number; g: number }> {
    const best = new Map<number, { w: number; s: number; d: number; e: number; g: number }>()
    for (const id of this.cells.get(this.key(Math.floor(x / this.cell), Math.floor(y / this.cell))) ?? []) {
      const { w, i } = this.segs[id], way = this.ways[w]
      const a = way.points[i], b = way.points[i + 1]
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0
      const d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t)
      const had = best.get(w)
      if (had && had.d <= d) continue
      best.set(w, { w, d, s: way.stationM[i] + (way.stationM[i + 1] - way.stationM[i]) * t,
        e: way.elevationM[i] + (way.elevationM[i + 1] - way.elevationM[i]) * t,
        g: way.groundM[i] + (way.groundM[i + 1] - way.groundM[i]) * t })
    }
    return [...best.values()]
  }
}

interface Strip { w: number; s0: number; s1: number; half: number }

interface Box { x0: number; y0: number; x1: number; y1: number }

const boxOf = (points: ReadonlyArray<P2>, r: number): Box => {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const p of points) {
    b.x0 = Math.min(b.x0, p.x - r); b.x1 = Math.max(b.x1, p.x + r)
    b.y0 = Math.min(b.y0, p.y - r); b.y1 = Math.max(b.y1, p.y + r)
  }
  return b
}
const meet = (a: Box, b: Box): boolean => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1

/**
 * Strips in groups that can touch, each with the streets that pass near it.
 * One union of a whole district took a second and a half; its parts, a tenth.
 */
function clusters(ways: ReadonlyArray<EarthWay>, strips: ReadonlyArray<Strip>, level: ReadonlyArray<Strip>): Array<{ strips: Strip[]; level: Strip[] }> {
  const boxes = strips.map((s) => boxOf(part(ways[s.w], s.s0, s.s1), s.half + 2))
  const root = strips.map((_, i) => i)
  const find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]]; return i }
  for (let i = 0; i < strips.length; i++) for (let j = i + 1; j < strips.length; j++) {
    if (meet(boxes[i], boxes[j])) root[find(j)] = find(i)
  }
  const out = new Map<number, { strips: Strip[]; level: Strip[]; boxes: Box[]; box: Box }>()
  strips.forEach((s, i) => {
    const r = find(i), g = out.get(r), b = boxes[i]
    if (!g) { out.set(r, { strips: [s], level: [], boxes: [b], box: { ...b } }); return }
    g.strips.push(s); g.boxes.push(b)
    g.box = { x0: Math.min(g.box.x0, b.x0), y0: Math.min(g.box.y0, b.y0), x1: Math.max(g.box.x1, b.x1), y1: Math.max(g.box.y1, b.y1) }
  })
  for (const s of level) {
    const w = ways[s.w]
    let whole: Box | null = null
    for (const g of out.values()) {
      whole ??= boxOf(w.points, s.half)
      if (!meet(g.box, whole)) continue
      // Only the stretch that comes near: a long street is mostly elsewhere.
      let from = NaN
      for (let i = 0; i + 1 < w.points.length; i++) {
        const near = w.stationM[i + 1] > s.s0 && w.stationM[i] < s.s1
          && g.boxes.some((b) => meet(b, boxOf([w.points[i], w.points[i + 1]], s.half)))
        if (near && !Number.isFinite(from)) from = Math.max(s.s0, w.stationM[i])
        const end = near && i + 2 < w.points.length ? NaN : Math.min(s.s1, near ? w.stationM[i + 1] : w.stationM[i])
        if (Number.isFinite(from) && Number.isFinite(end)) { if (end - from > 0.5) g.level.push({ ...s, s0: from, s1: end }); from = NaN }
      }
    }
  }
  return [...out.values()]
}

/** One outline round many strips, narrow gaps closed. */
/** Steepest oblique headwall, metres back per metre across. */
const MAX_SKEW = 1.2

/** Give mouths that stand side by side, each a little further back, one wall. */
function alignMouths(portals: Portal[]): void {
  const left = new Set(portals)
  for (const seed of portals) {
    if (!left.delete(seed)) continue
    const row = [seed]
    for (let i = 0; i < row.length; i++) for (const o of [...left]) {
      const p = row[i], dx = o.at.x - p.at.x, dy = o.at.y - p.at.y
      const lat = Math.abs(dy * p.into.x - dx * p.into.y), fwd = Math.abs(dx * p.into.x + dy * p.into.y)
      if (o.vault || p.vault || o.into.x * p.into.x + o.into.y * p.into.y < 0.97 || lat < 1 || lat - p.halfWidthM - o.halfWidthM > 2.5 || fwd > MAX_SKEW * lat) continue
      left.delete(o)
      row.push(o)
    }
    if (row.length < 2) continue
    const u = seed.into, xs = row.map((p) => p.at.y * u.x - p.at.x * u.y), ys = row.map((p) => p.at.x * u.x + p.at.y * u.y)
    const mx = xs.reduce((s, v) => s + v, 0) / row.length, my = ys.reduce((s, v) => s + v, 0) / row.length
    const skew = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0) / (xs.reduce((s, v) => s + (v - mx) ** 2, 0) || 1)
    if (Math.abs(skew) > 0.08) for (const p of row) p.skew = Math.max(-MAX_SKEW, Math.min(MAX_SKEW, skew))
  }
}

/** Is a point within `reachM` of the line a mouth stands on? */
export const onMouth = (q: Portal, x: number, y: number, reachM: number): boolean => {
  const dx = x - q.at.x, dy = y - q.at.y, lat = dy * q.into.x - dx * q.into.y
  return Math.abs(dx * q.into.x + dy * q.into.y - lat * q.skew) < reachM && Math.abs(lat) < q.halfWidthM + 0.3
}

/** The corner a mouth's skew adds to the open cut, and what lies past the wall. */
function skewCorners(q: Portal): { add: P2[]; take: P2[] } {
  const on = (lat: number, past = 0): P2 => ({
    x: q.at.x - q.into.y * lat + q.into.x * (lat * q.skew + past), y: q.at.y + q.into.x * lat + q.into.y * (lat * q.skew + past),
  })
  const h = q.halfWidthM, deep = (q.skew > 0 ? 1 : -1) * h, wide = h + CLOSE_GAP_M.cut, past = Math.abs(q.skew) * h + 2
  return {
    add: [q.at, { x: q.at.x - q.into.y * deep, y: q.at.y + q.into.x * deep }, on(deep)],
    take: [on(-wide), on(wide), on(wide, past), on(-wide, past)],
  }
}

const inRing = (x: number, y: number, ring: ReadonlyArray<P2>): boolean => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

type Ringed = { outer: P2[]; holes: P2[][] }

/** Flat pieces less what lies over an opening: nothing hangs in the air there. */
export function* outsideCutsSteps(pieces: ReadonlyArray<Ringed>, regions: ReadonlyArray<Region>): Steps<Ringed[]> {
  if (!regions.length) return [...pieces]
  const C = ClipperLib, odd = C.PolyFillType.pftEvenOdd
  const near = regions.map((r) => ({ r, box: boxOf(r.outer, 0) })), out: Ringed[] = []
  const back = (path: ReadonlyArray<{ X: number; Y: number }>): P2[] => path.map((p) => ({ x: p.X / UNIT, y: p.Y / UNIT }))
  for (const p of pieces) {
    const box = boxOf(p.outer, 0), hit = near.filter((n) => meet(n.box, box))
    if (!hit.length) { out.push(p); continue }
    yield
    const c = new C.Clipper(), tree = new C.PolyTree()
    c.AddPaths([p.outer, ...p.holes].map(toPath), C.PolyType.ptSubject, true)
    c.AddPaths(hit.flatMap(({ r }) => [r.outer, ...r.holes].map(toPath)), C.PolyType.ptClip, true)
    c.Execute(C.ClipType.ctDifference, tree, odd, odd)
    const visit = (n: ReturnType<typeof tree.Childs>[number]): void => {
      if (!n.IsHole() && Math.abs(C.Clipper.Area(n.Contour())) > 0.05 * UNIT * UNIT) out.push({ outer: back(n.Contour()), holes: n.Childs().map((h) => back(h.Contour())) })
      for (const k of n.Childs()) visit(k)
    }
    for (const n of tree.Childs()) visit(n)
  }
  return out
}

/** The strips of ways as polygons, square at their ends. */
function buffered(ways: ReadonlyArray<EarthWay>, list: ReadonlyArray<Strip>): Paths {
  const C = ClipperLib, all: Paths = []
  for (const s of list) {
    const path = toPath(part(ways[s.w], s.s0, s.s1)).filter((p, i, l) => i === 0 || Math.hypot(p.X - l[i - 1].X, p.Y - l[i - 1].Y) > 20)
    if (path.length < 2) continue
    const co = new C.ClipperOffset(2.5, 50), out: Paths = []
    co.AddPaths([path], C.JoinType.jtMiter, C.EndType.etOpenButt)
    co.Execute(out, s.half * UNIT)
    all.push(...out)
  }
  return all
}

/**
 * What of the openings no way has a floor of its own on (`sideM` past its
 * edges): the ground between two roads that part.
 */
export function betweenWays(works: Pick<Earthworks, 'ways' | 'openOn'>, region: Region, sideM: number): Ringed[] {
  const box = boxOf(region.outer, 0), strips: Strip[] = []
  works.ways.forEach((w, k) => {
    const half = w.halfWidthM + sideM
    if (!meet(boxOf(w.points, half), box)) return
    for (const [s0, s1] of works.openOn.get(w.id) ?? []) strips.push({ w: k, s0, s1, half })
  })
  const C = ClipperLib, c = new C.Clipper(), tree = new C.PolyTree(), out: Ringed[] = [], fill = C.PolyFillType.pftNonZero
  const back = (path: ReadonlyArray<{ X: number; Y: number }>): P2[] => path.map((p) => ({ x: p.X / UNIT, y: p.Y / UNIT }))
  const own = new C.Clipper(), subject: Paths = []
  own.AddPaths([region.outer, ...region.holes].map(toPath), C.PolyType.ptSubject, true)
  own.Execute(C.ClipType.ctUnion, subject, C.PolyFillType.pftEvenOdd, C.PolyFillType.pftEvenOdd)
  c.AddPaths(subject, C.PolyType.ptSubject, true)
  c.AddPaths(buffered(works.ways, strips), C.PolyType.ptClip, true)
  c.Execute(C.ClipType.ctDifference, tree, fill, fill)
  const visit = (n: ReturnType<typeof tree.Childs>[number]): void => {
    if (!n.IsHole() && Math.abs(C.Clipper.Area(n.Contour())) > 0.02 * UNIT * UNIT) out.push({ outer: back(n.Contour()), holes: n.Childs().map((h) => back(h.Contour())) })
    for (const k of n.Childs()) visit(k)
  }
  for (const n of tree.Childs()) visit(n)
  return out
}

/** What is left of a ring once some strips are taken out of it. */
function ringLess(ways: ReadonlyArray<EarthWay>, ring: ReadonlyArray<P2>, strips: ReadonlyArray<Strip>): P2[][] {
  if (!strips.length) return [[...ring]]
  const C = ClipperLib, c = new C.Clipper(), out: Paths = []
  c.AddPaths([toPath(ring)], C.PolyType.ptSubject, true)
  c.AddPaths(buffered(ways, strips), C.PolyType.ptClip, true)
  c.Execute(C.ClipType.ctDifference, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero)
  // Closed in and out again: a spike between two streets is not a wall.
  const move = (paths: Paths, d: number): Paths => {
    const co = new C.ClipperOffset(2.5, 50), o: Paths = []
    co.AddPaths(paths, C.JoinType.jtMiter, C.EndType.etClosedPolygon)
    co.Execute(o, d * UNIT)
    return o
  }
  return move(move(C.Clipper.CleanPolygons(out, 60), -0.6), 0.6).filter((p) => Math.abs(C.Clipper.Area(p)) > 4 * UNIT * UNIT).map((p) => p.map((q) => ({ x: q.X / UNIT, y: q.Y / UNIT })))
}

function outline(ways: ReadonlyArray<EarthWay>, strips: ReadonlyArray<Strip>, closeM: number, level: ReadonlyArray<Strip>, skewed: ReadonlyArray<Portal> = []): Array<{ outer: P2[]; holes: P2[][] }> {
  if (strips.length === 0) return []
  const C = ClipperLib
  const union = (paths: Paths): Paths => {
    const c = new C.Clipper(), out: Paths = []
    c.AddPaths(paths, C.PolyType.ptSubject, true)
    c.Execute(C.ClipType.ctUnion, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero)
    return out
  }
  const offset = (paths: Paths, d: number): Paths => {
    const co = new C.ClipperOffset(2.5, 50), out: Paths = []
    co.AddPaths(paths, C.JoinType.jtMiter, C.EndType.etClosedPolygon)
    co.Execute(out, d * UNIT)
    return out
  }
  const corners = skewed.map(skewCorners), solid = (p: P2[]): Paths[number] => {
    const path = toPath(p)
    return C.Clipper.Orientation(path) ? path : path.reverse()
  }
  let closed = offset(offset(union([...buffered(ways, strips), ...corners.map((c) => solid(c.add))]), closeM), -closeM)
  if (corners.length) {
    const c = new C.Clipper(), out: Paths = []
    c.AddPaths(closed, C.PolyType.ptSubject, true)
    c.AddPaths(corners.map((q) => solid(q.take)), C.PolyType.ptClip, true)
    c.Execute(C.ClipType.ctDifference, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero)
    closed = offset(offset(out, -0.3), 0.3)
  }
  // A street at grade alongside keeps all of its asphalt: the wall stands at
  // its edge, not across its lanes.
  const beside = level.length ? buffered(ways, level) : []
  if (beside.length) {
    const c = new C.Clipper(), out: Paths = []
    c.AddPaths(closed, C.PolyType.ptSubject, true)
    c.AddPaths(beside, C.PolyType.ptClip, true)
    c.Execute(C.ClipType.ctDifference, out, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero)
    // Slivers left between the two are not a trench.
    closed = offset(offset(out, -0.5), 0.5)
  }
  const c = new C.Clipper(), tree = new C.PolyTree()
  c.AddPaths(C.Clipper.CleanPolygons(closed, 60), C.PolyType.ptSubject, true)
  c.Execute(C.ClipType.ctUnion, tree, C.PolyFillType.pftNonZero, C.PolyFillType.pftNonZero)
  const ring = (path: ReadonlyArray<{ X: number; Y: number }>): P2[] => path.map((p) => ({ x: p.X / UNIT, y: p.Y / UNIT }))
  const out: Array<{ outer: P2[]; holes: P2[][] }> = []
  const visit = (n: InstanceType<typeof C.PolyTree>['Childs'] extends () => Array<infer N> ? N : never): void => {
    const path = n.Contour()
    if (!n.IsHole() && Math.abs(C.Clipper.Area(path)) > 4 * UNIT * UNIT) {
      out.push({ outer: ring(path), holes: n.Childs().map((h) => h.Contour())
        .filter((h) => Math.abs(C.Clipper.Area(h)) > MIN_ISLAND_M2 * UNIT * UNIT).map(ring) })
    }
    for (const h of n.Childs()) for (const inner of h.IsHole() ? h.Childs() : [h]) visit(inner)
  }
  for (const n of tree.Childs()) visit(n)
  return out
}

/**
 * The stretches of each sunk way that need the ground open. A dip that nowhere
 * reaches `CUT_WORTH_M` is the tail of somebody else's ramp, not a cutting: the
 * way just lies on the ground there. Judged over ways joined end to end, since
 * the map cuts one ramp into as many pieces as it likes.
 */
function deepRuns(ways: ReadonlyArray<EarthWay>): Map<number, Array<[number, number]>> {
  const runs: Array<{ k: number; run: [number, number]; ends: string[]; deep: boolean }> = []
  ways.forEach((w, k) => {
    if (!w.sunk || w.points.length < 2 || !opens(w.structure)) return
    const down = w.elevationM.map((e, i) => w.groundM[i] - e), end = w.stationM[w.stationM.length - 1]
    for (const run of positiveRuns(w.stationM, down.map((d) => d - CUT_FROM_M))) {
      const ends: string[] = []
      if (run[0] <= 0.01) ends.push(endKey(w.points[0]))
      if (run[1] >= end - 0.01) ends.push(endKey(w.points[w.points.length - 1]))
      runs.push({ k, run, ends, deep: down.some((d, i) => d >= CUT_WORTH_M && w.stationM[i] >= run[0] - 0.01 && w.stationM[i] <= run[1] + 0.01) })
    }
  })
  const hot = new Set(runs.filter((r) => r.deep).flatMap((r) => r.ends))
  for (let more = true; more;) {
    more = false
    for (const r of runs) if (!r.deep && r.ends.some((e) => hot.has(e))) { r.deep = more = true; r.ends.forEach((e) => hot.add(e)) }
  }
  const out = new Map<number, Array<[number, number]>>()
  for (const r of runs) if (r.deep) { const l = out.get(r.k); if (l) l.push(r.run); else out.set(r.k, [r.run]) }
  return out
}

/**
 * May a sunk way open the ground? A covered one too: a ramp does not stop being
 * open where a viaduct passes over it, and leaving those metres closed put a
 * wall across every track, each at its own place, a flight of saw teeth.
 */
const opens = (s: StructureType): boolean => s === 'ground' || s === 'trench' || s === 'covered'

const endKey = (p: P2): string => `${Math.round(p.x * 2)}:${Math.round(p.y * 2)}`

export function planEarthworks(...args: Parameters<typeof planEarthworksSteps>): Earthworks {
  return runToEnd(planEarthworksSteps(...args))
}

export function* planEarthworksSteps(
  ways: ReadonlyArray<EarthWay>, groundAt: (x: number, y: number) => number,
): Steps<Earthworks> {
  const lanes = new Lanes(ways)
  yield
  const total = (w: EarthWay): number => w.stationM[w.stationM.length - 1]
  const openOn = new Map<string, Array<[number, number]>>()
  const bankOn = new Map<string, Array<[number, number]>>()
  const spanOn = new Map<string, Array<[number, number]>>()
  const carriedOn = new Map<string, Array<[number, number]>>()
  const cutStrips: Strip[] = [], bankStrips: Strip[] = [], spanStrips: Strip[] = []
  const portals: Portal[] = []

  /** Where another way passes across this one, and how much of it that covers. */
  const crossings = (w: number, s0: number, s1: number): Array<{ o: number; s: number; reach: number; e: number; oe: number; og: number; g: number }> => {
    const way = ways[w], out: Array<{ o: number; s: number; reach: number; e: number; oe: number; og: number; g: number }> = []
    for (let i = 0; i + 1 < way.points.length; i++) {
      if (way.stationM[i + 1] < s0 || way.stationM[i] > s1) continue
      const a = way.points[i], b = way.points[i + 1]
      const seen = new Set<number>()
      const steps = Math.max(1, Math.ceil((way.stationM[i + 1] - way.stationM[i]) / 6))
      for (let k = 0; k <= steps; k++) {
        for (const n of lanes.near(a.x + (b.x - a.x) * (k / steps), a.y + (b.y - a.y) * (k / steps))) if (n.w !== w) seen.add(n.w)
      }
      for (const o of seen) {
        const other = ways[o]
        for (let j = 0; j + 1 < other.points.length; j++) {
          const c = other.points[j], d = other.points[j + 1]
          const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y
          const den = rx * sy - ry * sx
          if (Math.abs(den) < 1e-9) continue
          const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den
          if (t < 0 || t >= 1 || u < 0 || u >= 1) continue
          const sin = Math.abs(den) / (Math.hypot(rx, ry) * Math.hypot(sx, sy))
          if (sin < 0.3) continue
          const cot = Math.sqrt(1 - Math.min(1, sin * sin)) / sin
          const at = (l: ReadonlyArray<number>, n: number, f: number): number => l[n] + (l[n + 1] - l[n]) * f
          out.push({ o, s: at(way.stationM, i, t), reach: (other.halfWidthM + 0.5) / sin + way.halfWidthM * cot,
            e: at(way.elevationM, i, t), g: at(way.groundM, i, t), oe: at(other.elevationM, j, u), og: at(other.groundM, j, u) })
        }
      }
    }
    return out
  }

  const cutRuns = deepRuns(ways)

  for (const [k, w] of ways.entries()) {
    if (k % WAYS_PER_STEP === 0) yield
    if (w.points.length < 2 || !w.drawn) continue
    const vehicle = w.functional === 'road' || w.functional === 'railway'
    const rise = w.elevationM.map((e, i) => e - w.groundM[i])
    // ── Built up ─────────────────────────────────────────────────────────────
    if (w.structure === 'ground' || w.structure === 'covered') {
      const runs = positiveRuns(w.stationM, rise.map((r) => r - BANK_FROM_M))
      if (runs.length) {
        const gaps: Array<[number, number]> = []
        for (const [a, b] of runs) for (const c of crossings(k, a, b)) {
          if (c.e - c.oe > 2.6 && c.s > a && c.s < b) gaps.push([Math.max(a, c.s - c.reach), Math.min(b, c.s + c.reach)])
        }
        const over = mergeRuns(gaps)
        if (!w.decked) bankOn.set(w.id, runs)
        const half = w.halfWidthM + BANK_SHOULDER_M
        const solid = minus(runs, over)
        // A stub of bank between two openings, or between one and the bridge,
        // was a wedge of wall hanging under the road: it is carried too.
        const stub = ([a, b]: [number, number]): boolean => b - a < STUB_M
          && over.some((o) => Math.abs(o[1] - a) < 0.6 || Math.abs(o[0] - b) < 0.6)
        const carried = mergeRuns([...over, ...solid.filter(stub)])
        if (carried.length) (w.decked ? carriedOn : spanOn).set(w.id, carried)
        if (!w.decked) for (const [a, b] of solid.filter((r) => !stub(r))) bankStrips.push({ w: k, s0: a, s1: b, half })
        if (!w.decked) for (const [a, b] of carried) if (b - a > 0.5) spanStrips.push({ w: k, s0: a, s1: b, half })
      }
    }
    // ── Cut open ─────────────────────────────────────────────────────────────
    if (!vehicle || !w.sunk || !opens(w.structure)) continue
    const runs = cutRuns.get(k)
    if (!runs) continue
    const lids: Array<[number, number]> = []
    for (const [a, b] of runs) for (const c of crossings(k, a, b)) {
      // Only what is laid on the street itself: a bridge clears the trench on
      // its own, and what is as low as this way is in the trench with it.
      if (c.oe - c.og < -1 || c.oe - c.og > 1 || c.oe - c.e < leastMouthM(w) || c.s <= a || c.s >= b) continue
      lids.push([Math.max(a, c.s - c.reach), Math.min(b, c.s + c.reach)])
    }
    const covered = mergeRuns(lids)
    const open = minus(runs, covered)
    openOn.set(w.id, open)
    for (const [a, b] of open) cutStrips.push({ w: k, s0: a, s1: b, half: w.halfWidthM + shoulderOf(w) })
    for (const [a, b] of covered) {
      if (!open.some((r) => Math.abs(r[1] - a) < 0.6 || Math.abs(r[0] - b) < 0.6)) continue
      const inside = part(w, a, b).map((p) => ({ x: p.x, y: p.y, bedM: p.e, groundM: p.g }))
      const through = b - a <= 2 * BORE_LENGTH_M
      mouth(w, inside, through)
      mouth(w, [...inside].reverse(), through)
    }
  }

  function mouth(w: EarthWay, path: Portal['bore'], through: boolean): void {
    const [p, q] = [path[0], path.find((c) => Math.hypot(c.x - path[0].x, c.y - path[0].y) > 0.5)]
    if (!q) return
    const l = Math.hypot(q.x - p.x, q.y - p.y)
    const bore: Portal['bore'] = [p]
    let run = 0
    // Each mouth of a tunnel has half of it: two bores in one place would fight.
    const whole = path.reduce((s, c, i) => s + (i ? Math.hypot(c.x - path[i - 1].x, c.y - path[i - 1].y) : 0), 0)
    const hill = vaultOf(w, path, whole)
    const reach = through && !hill ? 2 * BORE_LENGTH_M : Math.min(hill ? VAULT_DEEP_M : BORE_DEEP_M, Math.max(BORE_LENGTH_M, whole / 2))
    for (let i = 1; i < path.length && run < reach; i++) {
      const a = path[i - 1], b = path[i], d = Math.hypot(b.x - a.x, b.y - a.y)
      if (d < 0.05) continue
      const n = Math.ceil(d / 4)
      for (let k = 1; k <= n && run < reach; k++) {
        const t = k / n
        bore.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
          bedM: a.bedM + (b.bedM - a.bedM) * t, groundM: a.groundM + (b.groundM - a.groundM) * t })
        run += d / n
      }
    }
    if (bore.length < 2) return
    const cover = p.groundM - p.bedM
    portals.push({
      wayId: w.id, skew: 0, at: { x: p.x, y: p.y }, into: { x: (q.x - p.x) / l, y: (q.y - p.y) / l },
      halfWidthM: w.halfWidthM + shoulderOf(w),
      heightM: Math.min(w.carPark?.headroomM ?? CROSSING_CLEARANCE_M[w.functional], Math.max(leastMouthM(w), cover - (w.carPark ? CAR_LINTEL_M : LINTEL_M))),
      bedM: p.bedM, groundM: p.groundM, bore, through: through && !hill, ...(hill ? { vault: hill } : {}),
    })
  }

  // ── The mouths of the tunnels ──────────────────────────────────────────────
  // A tunnel opens where it meets a way that is not one. The node is the only
  // evidence there is, and it is a good one: OSM ends the tunnel at the portal.
  const ends = new Map<string, Array<{ w: number; end: 0 | 1 }>>()
  ways.forEach((w, k) => {
    for (const end of [0, 1] as const) {
      const key = endKey(w.points[end === 0 ? 0 : w.points.length - 1])
      const list = ends.get(key)
      if (list) list.push({ w: k, end }); else ends.set(key, [{ w: k, end }])
    }
  })
  ways.forEach((w, k) => {
    if (w.structure !== 'tunnel' || !w.drawn || w.points.length < 2 || w.functional === 'pedestrian') return
    for (const end of [0, 1] as const) {
      if (w.carPark?.door?.[end]) continue // the building's own door is there
      const p = w.points[end === 0 ? 0 : w.points.length - 1]
      const meets = (ends.get(endKey(p)) ?? []).filter((o) => o.w !== k && ways[o.w].functional === w.functional)
      if (!meets.some((o) => ways[o.w].structure !== 'tunnel')) continue
      const length = total(w)
      const path = part(w, 0, length).map((c) => ({ x: c.x, y: c.y, bedM: c.e, groundM: c.g }))
      if (end === 1) path.reverse()
      // No cover anywhere near: a mouth here would be a gate in the open.
      let run = 0, cover = 0
      for (let i = 0; i < path.length && run <= BORE_LENGTH_M; i++) {
        if (i) run += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y)
        cover = Math.max(cover, path[i].groundM - path[i].bedM)
      }
      if (cover < leastMouthM(w)) continue
      mouth(w, path, length <= 2 * BORE_LENGTH_M && (ends.get(endKey(w.points[end === 0 ? w.points.length - 1 : 0])) ?? [])
        .some((o) => o.w !== k && ways[o.w].structure !== 'tunnel'))
    }
  })

  // ── Outlines ───────────────────────────────────────────────────────────────
  const inStrip = (list: ReadonlyArray<Strip>): ((w: number, s: number) => boolean) => {
    const by = new Map<number, Strip[]>()
    for (const s of list) { const l = by.get(s.w); if (l) l.push(s); else by.set(s.w, [s]) }
    return (w, s) => (by.get(w) ?? []).some((r) => s >= r.s0 - 0.6 && s <= r.s1 + 0.6)
  }
  alignMouths(portals)
  const regions = function* (strips: Strip[], closeM: number, roomM: number, skewed: ReadonlyArray<Portal> = []): Steps<Region[]> {
    const owns = inStrip(strips)
    const vertex = (p: P2): RegionVertex => {
      let best: { d: number; e: number; g: number; w: number } | null = null
      for (const n of lanes.near(p.x, p.y)) {
        const d = n.d - ways[n.w].halfWidthM
        if (owns(n.w, n.s) && (!best || d < best.d)) best = { d, e: n.e, g: n.g, w: n.w }
      }
      const groundM = groundAt(p.x, p.y)
      return { ...p, groundM, roadM: best?.e ?? groundM, roadGroundM: best?.g ?? groundM,
        walk: best !== null && ways[best.w].functional === 'pedestrian', cap: false }
    }
    const mouthAt = (x: number, y: number): boolean => skewed.some((q) => onMouth(q, x, y, 0.5))
    /** Does this piece of outline run across a way's strip (rather than along it)? */
    const capAt = (a: P2, b: P2, roomM: number): boolean => {
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
      return lanes.near((a.x + b.x) / 2, (a.y + b.y) / 2).some((n) => {
        const w = ways[n.w]
        if (n.d > w.halfWidthM + roomM || !owns(n.w, n.s)) return false
        let i = 0
        while (i < w.stationM.length - 2 && w.stationM[i + 1] < n.s) i++
        const dx = w.points[i + 1].x - w.points[i].x, dy = w.points[i + 1].y - w.points[i].y
        const dot = ((b.x - a.x) * dx + (b.y - a.y) * dy) / l / (Math.hypot(dx, dy) || 1)
        return Math.abs(dot) < 0.6
      })
    }
    const dense = (ring: P2[]): RegionVertex[] => {
      const out: RegionVertex[] = []
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length]
        const length = Math.hypot(b.x - a.x, b.y - a.y)
        const at = (t: number): P2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
        // An end that takes in two ways has a gap between them: that much of it
        // is wall, so an end is looked at in short pieces.
        const probes = Math.max(1, Math.ceil(length / 1.5))
        const across = Array.from({ length: probes }, (_, k) => k).some((k) => {
          const mid = at((k + 0.5) / probes)
          return capAt(at(k / probes), at((k + 1) / probes), 0) || mouthAt(mid.x, mid.y)
        })
        const n = Math.max(1, Math.ceil(length / (across ? 0.4 : WALL_STEP_M)))
        for (let k = 0; k < n; k++) {
          const mid = at((k + 0.5) / n)
          out.push({ ...vertex(at(k / n)), cap: across && (capAt(at(k / n), at((k + 1) / n), roomM) || mouthAt(mid.x, mid.y)) })
        }
      })
      return out
    }
    // The mouth belongs to the tunnel; the cutting is the way that ends at it.
    const endsAt = (s: Strip, p: P2): boolean => {
      const open = part(ways[s.w], s.s0, s.s1)
      return [open[0], open[open.length - 1]].some((e) => Math.hypot(e.x - p.x, e.y - p.y) < 1)
    }
    const out: Region[] = []
    for (const g of clusters(ways, strips, level)) {
      yield
      for (const r of outline(ways, g.strips, closeM, g.level, skewed.filter((q) => g.strips.some((s) => endsAt(s, q.at))))) {
        yield
        out.push({ outer: dense(r.outer), holes: r.holes.map((h) => dense(h)) })
      }
    }
    return out
  }
  const cutOwns = inStrip(cutStrips)
  const level: Strip[] = []
  if (cutStrips.length + bankStrips.length) ways.forEach((w, k) => {
    if (w.functional === 'pedestrian' || (w.structure !== 'ground' && w.structure !== 'covered')) return
    const rise = w.elevationM.map((e, i) => CUT_FROM_M - Math.abs(e - w.groundM[i]))
    for (const [a, b] of positiveRuns(w.stationM, rise)) level.push({ w: k, s0: a, s1: b, half: w.halfWidthM })
  })

  /** Is this the next piece of the same road, met round the node they share? */
  const goesOn = (w: number, s: number, id: string): boolean => {
    const way = ways[w], first = s < way.halfWidthM
    if (!first && s < total(way) - way.halfWidthM) return false
    return (ends.get(endKey(way.points[first ? 0 : way.points.length - 1])) ?? []).some((o) => ways[o.w].id === id)
  }

  yield
  const cuts = yield* regions(cutStrips, CLOSE_GAP_M.cut, TRENCH_SHOULDER_M, portals.filter((q) => q.skew !== 0))
  const banks = yield* regions(bankStrips, CLOSE_GAP_M.bank, BANK_SHOULDER_M)
  const spans = yield* regions(spanStrips, CLOSE_GAP_M.bank, BANK_SHOULDER_M)

  return {
    ways, cuts, banks, spans,
    portals, openOn, bankOn, spanOn, carriedOn,
    cutAt(x, y) {
      let best: { d: number; e: number; g: number; between: boolean } | null = null
      for (const n of lanes.near(x, y)) {
        const past = n.d - ways[n.w].halfWidthM - TRENCH_SHOULDER_M
        if (past > 2 * CLOSE_GAP_M.cut || !cutOwns(n.w, n.s)) continue
        if (!best || n.d < best.d) best = { d: n.d, e: n.e, g: n.g, between: past > 0 }
      }
      // Between two carriageways of one trench the ground is open as well.
      if (best?.between && !cuts.some((r) => inRing(x, y, r.outer) && !r.holes.some((h) => inRing(x, y, h)))) return null
      return best && { x, y, roadM: best.e, roadGroundM: best.g, groundM: groundAt(x, y), cap: false, walk: false }
    },
    besideM(x, y, elevationM, exceptId) {
      return lanes.near(x, y).some((n) => ways[n.w].id !== exceptId && n.d < ways[n.w].halfWidthM + 0.25
        && n.e - n.g > BANK_FROM_M && Math.abs(n.e - elevationM) < 0.9 && !goesOn(n.w, n.s, exceptId))
    },
    gapM(x, y, n, elevationM, exceptId, withinM) {
      for (let d = 0; d <= withinM; d += 0.3) if (this.besideM(x + n.x * d, y + n.y * d, elevationM, exceptId)) return d
      return null
    },
    riseBesideM(x, y, withinM) {
      let rise = 0
      for (const n of lanes.near(x, y)) {
        if (ways[n.w].functional === 'railway' && n.d < ways[n.w].halfWidthM + withinM) rise = Math.max(rise, n.e - n.g)
      }
      return rise
    },
    bridgedBeside(x, y, withinM) {
      const beside = lanes.near(x, y).filter((n) => ways[n.w].functional === 'railway'
        && n.d < ways[n.w].halfWidthM + withinM && n.e - n.g > BANK_FROM_M)
      return beside.length > 0 && beside.every((n) => ways[n.w].structure === 'bridge')
    },
    footing(ring, elevationM, marginM) {
      const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y)
      const x0 = Math.min(...xs) - 20, x1 = Math.max(...xs) + 20, y0 = Math.min(...ys) - 20, y1 = Math.max(...ys) + 20
      const strips: Strip[] = []
      ways.forEach((w, k) => {
        if (w.structure === 'tunnel' || w.functional === 'pedestrian') return
        for (let i = 1; i < w.points.length; i++) {
          const a = w.points[i - 1], b = w.points[i]
          if (Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 || Math.max(a.y, b.y) < y0 || Math.min(a.y, b.y) > y1) continue
          if (elevationM - Math.max(w.elevationM[i - 1], w.elevationM[i]) < 2.5) continue
          // One strip for the whole passage: piece by piece it gapes at bends.
          const last = strips[strips.length - 1]
          if (last?.w === k && last.s1 === w.stationM[i - 1]) last.s1 = w.stationM[i]
          else strips.push({ w: k, s0: w.stationM[i - 1], s1: w.stationM[i], half: w.halfWidthM + marginM })
        }
      })
      return ringLess(ways, ring, strips)
    },
    under(x, y, elevationM, marginM, exceptId) {
      return lanes.near(x, y).some((n) => ways[n.w].id !== exceptId && ways[n.w].structure !== 'tunnel'
        && ways[n.w].functional !== 'pedestrian' && n.d < ways[n.w].halfWidthM + marginM && elevationM - n.e > 2)
    },
  }
}
