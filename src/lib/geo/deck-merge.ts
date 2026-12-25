// ─── deck-merge ───────────────────────────────────────────────────────────────
// ONE DECK WHERE RAISED ROADS MEET.
//
// Off the ground every way used to be a ribbon with sides, an underside and a
// barrier of its own. A slip road that leaves a viaduct is two of them on top of
// each other for sixty metres: two sheets of asphalt a hair apart, and a barrier
// across a lane. What is built is one deck with one edge, as on the ground there
// is one asphalt with one kerb (street-surface).
//
// So the raised stretches are sorted into SHEETS: stretches that touch at the
// same level are one, and a road that passes over another is never of its sheet.
// A sheet has one outline (strips joined, clefts closed, gores filled), one level
// at any point (the profiles of the roads under it, blended across), and along
// the outline either the side of a deck or the wall of a ramp. A barrier stands
// on the outline only, where there is a drop and no asphalt beyond.
//
// PURE: metres in a local frame in, polygons and edges out. ESTIMATED widths,
// like the roads it is made of.

import ClipperLib, { type Paths } from 'clipper-lib'
import { dropWhere } from './gore-areas'
import { stripRings, type P2, type SurfacePolygon } from './street-surface'
import type { Steps } from './steps'

export interface DeckPoint extends P2 {
  halfWidthM: number
  /** Level of the road and of the ground under it, metres. */
  elevationM: number
  groundM: number
  /** The stretch from here on stands on fill, not in the air. */
  bank: boolean
}

/** A stretch of one road that is off the ground from end to end. */
export interface RaisedRun { id: string; points: ReadonlyArray<DeckPoint> }

export interface DeckLevel { elevationM: number; groundM: number }

/** What closes a deck at a piece of its outline. */
export type EdgeKind = 'deck' | 'bank' | 'inner'

export interface SheetEdge {
  a: P2; b: P2
  /** Out of the deck at the piece and at either end, unit. */
  out: P2; outA: P2; outB: P2
  la: DeckLevel; lb: DeckLevel
  /**
   * `deck`: air under it. `bank`: down to the ground. `inner`: under the deck,
   * where the fill stops and the air begins (an abutment).
   */
  kind: EdgeKind
  /** A barrier stands here; how far this piece is from either end of it, metres. */
  barrier: { from: number; to: number } | null
  /** The same asphalt goes on past it, in the next sheet or as the street: nothing to close. */
  on: boolean
}

export interface DeckSheet {
  polygons: SurfacePolygon[]
  /** The parts with air under them. */
  open: SurfacePolygon[]
  edges: SheetEdge[]
  runs: ReadonlySet<string>
  levelAt(x: number, y: number): DeckLevel
}

export interface DeckPatch {
  ring: ReadonlyArray<P2>
  /** Points of it that lie on the roads it belongs to: they say which sheet. */
  on: ReadonlyArray<P2>
}

/** Asphalt beside a road, a step at a time: it goes with the sheet its road is on there. */
export interface DeckStrip {
  ring: P2[]
  /** Its side on the road's line; `runs[i]` is the road from point i on. */
  on: P2[]
  runs: ReadonlyArray<string>
}

export interface DeckMergeInput {
  runs: ReadonlyArray<RaisedRun>
  /** Node caps: they close the outside of the turn where two roads meet. */
  caps: ReadonlyArray<{ at: P2; radius: number }>
  /** Extra asphalt: gores. */
  patches: ReadonlyArray<DeckPatch>
  strips?: ReadonlyArray<DeckStrip>
  /** Is there asphalt of the street here? A deck that comes down goes on as it. */
  street(x: number, y: number): boolean
}

export interface DeckMerge {
  sheets: DeckSheet[]
  /** The sheet that carries a run at a point, or null. */
  of(runId: string, x: number, y: number): DeckSheet | null
  /** Which sheet took each patch, by its place in the input; -1 for none. */
  patchOf: number[]
}

/** A stretch of road decided on as one, metres. */
const CHUNK_M = 24
const SAMPLE_M = 3
/** Asphalt and shoulder past the lanes once a road is well off the ground, metres. */
export const DECK_SHOULDER_M = 0.4
/** Two roads this far apart in level cannot be one surface, metres. */
const APART_M = 1.6
/** The same for two that only touch, metres. */
const STEP_M = 0.7
/** Lanes with less than this between them are one deck, metres. */
const BESIDE_M = 1.8
/** Clefts narrower than twice this are closed, metres. */
const CLEFT_M = 0.6
/** Fill closes over wider ones: nobody leaves a slot between two ramps. */
const FILL_CLEFT_M = 1.5
/** A drop smaller than this has no barrier, metres. */
export const BARRIER_FROM_M = 0.9
const MIN_BARRIER_M = 7
/** A slot in a deck narrower than this is decked over, metres. */
const SLOT_M = 2.2
/** Asphalt this near in level is the same asphalt, metres. */
const SAME_M = 0.16
const EDGE_STEP_M = 4
/** Reach of a road's level past its edge, metres: it meets the next one's in a gore. */
const BLEND_M = 2.5
const UNIT = 1000

const C = ClipperLib
const nz = C.PolyFillType.pftNonZero

const toPath = (r: ReadonlyArray<P2>): Paths[number] => {
  const p = r.map((q) => ({ X: Math.round(q.x * UNIT), Y: Math.round(q.y * UNIT) }))
  return C.Clipper.Orientation(p) ? p : p.reverse()
}
const back = (p: Paths[number]): P2[] => p.map((q) => ({ x: q.X / UNIT, y: q.Y / UNIT }))

function clip(type: number, subject: Paths, other: Paths): Paths {
  const c = new C.Clipper(), out: Paths = []
  c.AddPaths(subject, C.PolyType.ptSubject, true)
  if (other.length) c.AddPaths(other, C.PolyType.ptClip, true)
  c.Execute(type, out, nz, nz)
  return out
}
const union = (p: Paths): Paths => clip(C.ClipType.ctUnion, p, [])
function offset(paths: Paths, d: number): Paths {
  const co = new C.ClipperOffset(2.5, 50), out: Paths = []
  co.AddPaths(paths, C.JoinType.jtMiter, C.EndType.etClosedPolygon)
  co.Execute(out, d * UNIT)
  return out
}
const close = (p: Paths, d: number): Paths => offset(offset(p, d), -d)

function polygons(paths: Paths, leastM2: number): SurfacePolygon[] {
  const c = new C.Clipper(), tree = new C.PolyTree(), out: SurfacePolygon[] = []
  c.AddPaths(paths, C.PolyType.ptSubject, true)
  c.Execute(C.ClipType.ctUnion, tree, nz, nz)
  const visit = (n: ReturnType<typeof tree.Childs>[number]): void => {
    if (!n.IsHole() && Math.abs(C.Clipper.Area(n.Contour())) > leastM2 * UNIT * UNIT) {
      out.push({ outer: back(n.Contour()), holes: n.Childs().map((h) => back(h.Contour())).filter((h) => h.length > 2) })
    }
    for (const k of n.Childs()) visit(k)
  }
  for (const n of tree.Childs()) visit(n)
  return out
}

/** Is a point inside a set of rings (even-odd)? Bucketed by row. */
class Inside {
  private readonly rows = new Map<number, number[]>()
  constructor(rings: ReadonlyArray<ReadonlyArray<P2>>, private readonly size = 6) {
    for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const a = r[j], b = r[i]
      if (a.y === b.y) continue
      for (let k = Math.floor(Math.min(a.y, b.y) / size); k <= Math.floor(Math.max(a.y, b.y) / size); k++) {
        const row = this.rows.get(k)
        if (row) row.push(a.x, a.y, b.x, b.y); else this.rows.set(k, [a.x, a.y, b.x, b.y])
      }
    }
  }
  has(x: number, y: number): boolean {
    const row = this.rows.get(Math.floor(y / this.size)) ?? []
    let c = false
    for (let i = 0; i < row.length; i += 4) {
      if ((row[i + 1] > y) !== (row[i + 3] > y) && x < ((row[i + 2] - row[i]) * (y - row[i + 1])) / (row[i + 3] - row[i + 1]) + row[i]) c = !c
    }
    return c
  }
}
const ringsOf = (p: ReadonlyArray<SurfacePolygon>): P2[][] => p.flatMap((q) => [q.outer, ...q.holes])

interface Chunk { run: number; from: number; to: number }
interface Part { run: number; points: DeckPoint[]; stationM: number[]; first: boolean; last: boolean }

/** Too short a piece to say how steep a road is: drawn on past its end it made a tower of a few centimetres. */
const MIN_SLOPE_M = 1

const smooth = (t: number): number => { const v = Math.max(0, Math.min(1, t)); return v * v * (3 - 2 * v) }
const shoulderOf = (p: DeckPoint): number => DECK_SHOULDER_M * smooth((p.elevationM - p.groundM - 0.12) / 0.9)

/** Levels of a sheet: its roads', blended where two are near. */
class Field {
  private readonly cells = new Map<string, number[]>()
  private readonly segs: Array<{ part: number; i: number }> = []
  constructor(private readonly parts: ReadonlyArray<Part>, private readonly cell = 8) {
    parts.forEach((p, k) => {
      for (let i = 0; i + 1 < p.points.length; i++) {
        const a = p.points[i], b = p.points[i + 1], r = Math.max(a.halfWidthM, b.halfWidthM) + BLEND_M, id = this.segs.length
        this.segs.push({ part: k, i })
        for (let x = Math.floor((Math.min(a.x, b.x) - r) / cell); x <= Math.floor((Math.max(a.x, b.x) + r) / cell); x++) {
          for (let y = Math.floor((Math.min(a.y, b.y) - r) / cell); y <= Math.floor((Math.max(a.y, b.y) + r) / cell); y++) {
            const key = `${x}:${y}`, l = this.cells.get(key)
            if (l) l.push(id); else this.cells.set(key, [id])
          }
        }
      }
    })
  }
  /** Each road near a point, once: how far its line is, its level there, how far past its end. */
  near(x: number, y: number, all = false): Array<{ part: number; d: number; past: number; half: number; e: number; g: number; ux: number; uy: number }> {
    const best = new Map<number, ReturnType<Field['near']>[number]>()
    const list = all ? this.segs.map((_, i) => i) : this.cells.get(`${Math.floor(x / this.cell)}:${Math.floor(y / this.cell)}`) ?? []
    for (const id of list) {
      const { part, i } = this.segs[id], p = this.parts[part], a = p.points[i], b = p.points[i + 1]
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      if (l2 < 1e-9) continue
      const raw = ((x - a.x) * dx + (y - a.y) * dy) / l2, t = Math.max(0, Math.min(1, raw)), l = Math.sqrt(l2)
      const d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t), had = best.get(part)
      if (had && had.d <= d) continue
      const past = raw < 0 && i === 0 ? -raw * l : raw > 1 && i === p.points.length - 2 ? (raw - 1) * l : 0
      // Past its end a road goes on as it was going, for the metre it is asked about.
      const on = past && l > MIN_SLOPE_M ? (raw < 0 ? -1 : 1) * Math.min(past, 3) / l : 0
      best.set(part, { part, d, past, half: a.halfWidthM + (b.halfWidthM - a.halfWidthM) * t, ux: dx / l, uy: dy / l,
        e: a.elevationM + (b.elevationM - a.elevationM) * (t + on), g: a.groundM + (b.groundM - a.groundM) * (t + on) })
    }
    return [...best.values()]
  }
  /** Asked for every corner of the mesh: no lists are made. */
  at(x: number, y: number): DeckLevel {
    let sum = 0, e = 0, g = 0, part = -1, d2 = Infinity, seg = -1, t = 0
    const add = (): void => {
      if (seg < 0) return
      const p = this.parts[part].points, i = this.segs[seg].i, a = p[i], b = p[i + 1], k = Math.max(0, Math.min(1, t))
      const l = Math.hypot(b.x - a.x, b.y - a.y), past = t < 0 && i === 0 ? -t * l : t > 1 && i === p.length - 2 ? (t - 1) * l : 0
      const reach = 1 - Math.sqrt(d2) / (a.halfWidthM + (b.halfWidthM - a.halfWidthM) * k + BLEND_M)
      if (reach <= 0 || past >= 1) return
      const w = reach * reach * (1 - past), on = past && l > MIN_SLOPE_M ? t : k
      sum += w; e += w * (a.elevationM + (b.elevationM - a.elevationM) * on); g += w * (a.groundM + (b.groundM - a.groundM) * on)
    }
    // A cell's list goes road by road, as they were put in.
    for (const id of this.cells.get(`${Math.floor(x / this.cell)}:${Math.floor(y / this.cell)}`) ?? []) {
      const s = this.segs[id], p = this.parts[s.part].points, a = p[s.i], b = p[s.i + 1]
      if (s.part !== part) { add(); part = s.part; d2 = Infinity; seg = -1 }
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      if (l2 < 1e-9) continue
      const raw = ((x - a.x) * dx + (y - a.y) * dy) / l2, k = raw < 0 ? 0 : raw > 1 ? 1 : raw
      const ex = x - a.x - dx * k, ey = y - a.y - dy * k, d = ex * ex + ey * ey
      if (d < d2) { d2 = d; seg = id; t = raw }
    }
    add()
    if (sum > 1e-9) return { elevationM: e / sum, groundM: g / sum }
    const near = this.near(x, y), any = near.length ? near : this.near(x, y, true)
    // A run shorter than a step has a point and no line. One such took a whole town's streets down with it.
    if (any.length === 0) { const p = this.parts.find((q) => q.points.length > 0)?.points[0]; return { elevationM: p?.elevationM ?? 0, groundM: p?.groundM ?? 0 } }
    const n = any.reduce((p, q) => (q.d - q.half < p.d - p.half ? q : p))
    return { elevationM: n.e, groundM: n.g }
  }
}

/** The runs in chunks, and the chunks in sheets. */
function* sortSteps(runs: ReadonlyArray<RaisedRun>): Steps<Array<Chunk[]>> {
  const chunks: Chunk[] = []
  runs.forEach((r, run) => {
    let from = 0, long = 0
    for (let i = 1; i < r.points.length; i++) {
      long += Math.hypot(r.points[i].x - r.points[i - 1].x, r.points[i].y - r.points[i - 1].y)
      if (long < CHUNK_M && i < r.points.length - 1) continue
      chunks.push({ run, from, to: i })
      from = i; long = 0
    }
  })
  const cell = 12, grid = new Map<string, Array<{ c: number; x: number; y: number; half: number; e: number }>>()
  chunks.forEach((c, k) => {
    const p = runs[c.run].points
    for (let i = c.from; i < c.to; i++) {
      const a = p[i], b = p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / SAMPLE_M))
      for (let j = 0; j <= n; j++) {
        const t = j / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, key = `${Math.floor(x / cell)}:${Math.floor(y / cell)}`
        const s = { c: k, x, y, half: a.halfWidthM + (b.halfWidthM - a.halfWidthM) * t, e: a.elevationM + (b.elevationM - a.elevationM) * t }
        const l = grid.get(key)
        if (l) l.push(s); else grid.set(key, [s])
      }
    }
  })
  yield
  const pairs = new Map<number, { over: number; dz: number }>(), foes = chunks.map(() => new Set<number>())
  for (const [key, list] of grid) {
    const [x, y] = key.split(':').map(Number)
    for (let dx = 0; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      if (dx === 0 && dy < 0) continue
      const others = dx || dy ? grid.get(`${x + dx}:${y + dy}`) ?? [] : list
      for (const a of list) for (const b of others) {
        if (a.c === b.c || (others === list && a.c > b.c)) continue
        const reach = a.half + b.half + BESIDE_M
        if (Math.abs(a.x - b.x) > reach || Math.abs(a.y - b.y) > reach) continue
        const over = a.half + b.half - Math.hypot(a.x - b.x, a.y - b.y), dz = Math.abs(a.e - b.e)
        if (over < -BESIDE_M) continue
        // Side by side a step is two decks with a wall between; where one lies
        // inside the other it takes more to say that it passes over it.
        const most = STEP_M + (APART_M - STEP_M) * Math.max(0, Math.min(1, over))
        if (dz > most) { foes[a.c].add(b.c); foes[b.c].add(a.c); continue }
        if (dz > most * 0.8) continue
        const id = Math.min(a.c, b.c) * chunks.length + Math.max(a.c, b.c), had = pairs.get(id)
        if (!had || over > had.over) pairs.set(id, { over, dz })
      }
    }
  }
  yield
  const root = chunks.map((_, i) => i)
  const find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]]; return i }
  // Two that overlap first; then a road with its own next piece. What a sheet
  // may not hold is cut there, across the road, and goes on in the next sheet.
  const links = [...pairs].map(([id, p]) => {
    const a = Math.floor(id / chunks.length), b = id % chunks.length
    return { a, b, first: chunks[a].run === chunks[b].run ? 0 : p.over > 1 ? 2 : p.over > 0 ? 1 : -1, over: p.over }
  })
  links.sort((p, q) => q.first - p.first || q.over - p.over)
  for (const { a, b } of links) {
    const p = find(a), q = find(b)
    if (p === q || [...foes[p]].some((f) => find(f) === q) || [...foes[q]].some((f) => find(f) === p)) continue
    root[q] = p
    for (const f of foes[q]) foes[p].add(f)
  }
  const out = new Map<number, Chunk[]>()
  chunks.forEach((c, k) => { const r = find(k), l = out.get(r); if (l) l.push(c); else out.set(r, [c]) })
  return [...out.values()]
}

/** Chunks of one road that follow each other, as one strip. */
function partsOf(runs: ReadonlyArray<RaisedRun>, chunks: ReadonlyArray<Chunk>): Part[] {
  const out: Part[] = []
  let last: Chunk | null = null
  for (const c of [...chunks].sort((a, b) => a.run - b.run || a.from - b.from)) {
    const p = runs[c.run].points, joined = last && last.run === c.run && last.to === c.from ? out[out.length - 1] : null
    if (joined) { joined.points.push(...p.slice(c.from + 1, c.to + 1)); joined.last = c.to === p.length - 1 }
    else out.push({ run: c.run, points: p.slice(c.from, c.to + 1), stationM: [], first: c.from === 0, last: c.to === p.length - 1 })
    last = c
  }
  for (const p of out) p.points.forEach((q, i) => p.stationM.push(i ? p.stationM[i - 1] + Math.hypot(q.x - p.points[i - 1].x, q.y - p.points[i - 1].y) : 0))
  return out
}

/** A strip a little longer than its road: two that only touch leave a line between them. */
function strip(points: ReadonlyArray<DeckPoint>, lap: number): P2[][] {
  const n = points.length, line = points.map((p) => ({ x: p.x, y: p.y }))
  const on = (p: P2, q: P2): P2 => { const l = Math.hypot(p.x - q.x, p.y - q.y) || 1; return { x: p.x + ((p.x - q.x) / l) * lap, y: p.y + ((p.y - q.y) / l) * lap } }
  line[0] = on(line[0], line[1])
  line[n - 1] = on(points[n - 1], points[n - 2])
  return stripRings(line, points.map((p) => p.halfWidthM + shoulderOf(p)))
}

/** Mean width of a long hole, metres. */
const slotM = (h: ReadonlyArray<P2>): number => 2 * Math.abs(C.Clipper.Area(toPath(h))) / UNIT / UNIT
  / h.reduce((l, p, i) => { const q = h[(i + 1) % h.length]; return l + Math.hypot(q.x - p.x, q.y - p.y) }, 0)

const disc = (at: P2, r: number): P2[] => Array.from({ length: 20 }, (_, i) => ({ x: at.x + Math.cos((i / 20) * 2 * Math.PI) * r, y: at.y + Math.sin((i / 20) * 2 * Math.PI) * r }))

export function* mergeDecksSteps(input: DeckMergeInput): Steps<DeckMerge> {
  const { runs } = input
  const groups = yield* sortSteps(runs)
  const built = groups.map((g) => { const parts = partsOf(runs, g); return { parts, field: new Field(parts) } })
  const patchOf = input.patches.map(({ on }) => {
    let best = -1, near = 0.6
    built.forEach(({ field }, k) => {
      let worst = 0
      for (const p of on) worst = Math.max(worst, field.near(p.x, p.y).reduce((m, n) => (n.past > 0.5 ? m : Math.min(m, n.d - n.half)), Infinity))
      if (worst < near) { near = worst; best = k }
    })
    return best
  })
  yield
  const partsBy = new Map<string, Array<{ k: number; part: Part }>>()
  built.forEach(({ parts }, k) => parts.forEach((part) => { const id = runs[part.run].id, l = partsBy.get(id); if (l) l.push({ k, part }); else partsBy.set(id, [{ k, part }]) }))
  /** Which sheet has a road at a point, -1 where the road is not off the ground. */
  const onSheet = (id: string, x: number, y: number, reach = Infinity): { k: number; shoulder: number } => {
    let best = { k: -1, shoulder: 0 }, d = reach
    for (const { k, part } of partsBy.get(id) ?? []) for (let i = 1; i < part.points.length; i++) {
      const e = toSegment(x, y, part.points[i - 1], part.points[i])
      if (e < d) { d = e; best = { k, shoulder: shoulderOf(part.points[i]) } }
    }
    return best
  }
  const sheetOf = (id: string, x: number, y: number, reach?: number): number => onSheet(id, x, y, reach).k
  const beside: P2[][][] = built.map(() => [])
  for (const s of input.strips ?? []) {
    const n = s.on.length, at = s.on.slice(1).map((b, i) => onSheet(s.runs[i], (s.on[i].x + b.x) / 2, (s.on[i].y + b.y) / 2, 1))
    // With the shoulder its road has there, or the edge has a notch where it begins.
    const ring = s.ring.map((p, i) => {
      if (i < n) return p
      const on = s.on[2 * n - 1 - i], h = at[Math.min(at.length - 1, 2 * n - 1 - i)].shoulder, l = Math.hypot(p.x - on.x, p.y - on.y) || 1
      return { x: p.x + ((p.x - on.x) / l) * h, y: p.y + ((p.y - on.y) / l) * h }
    })
    for (const k of new Set(at.map((o) => o.k))) if (k >= 0) for (const d of dropWhere({ ring, on: s.on }, (_, i) => at[i].k === k)) beside[k].push(d.ring)
  }
  const shapes: SurfacePolygon[][] = [], tests: Inside[] = [], fills: SurfacePolygon[][] = []
  for (const [k, { parts, field }] of built.entries()) {
    yield
    const rings: P2[][] = parts.flatMap((p) => strip(p.points, 0.12))
    for (const c of input.caps) {
      // Only of a node this sheet has: another road's lies over or under it.
      const ends = parts.some((p) => [p.points[0], p.points[p.points.length - 1]].some((e) => Math.hypot(e.x - c.at.x, e.y - c.at.y) < 0.5))
      if (ends) rings.push(disc(c.at, c.radius + shoulderOf({ ...c.at, ...field.at(c.at.x, c.at.y), halfWidthM: 0, bank: false })))
    }
    input.patches.forEach((p, i) => { if (patchOf[i] === k) rings.push([...p.ring]) })
    rings.push(...beside[k])
    const shape = polygons(C.Clipper.CleanPolygons(close(union(rings.map(toPath)), CLEFT_M), 25), 0.6)
      // A slot in a deck that is not between two roads is a hole somebody falls into.
      .map((p) => ({ outer: p.outer, holes: p.holes.filter((h) => slotM(h) > SLOT_M) }))
    const solid = parts.flatMap((p) => {
      const out: P2[][] = []
      let from = -1
      p.points.forEach((q, i) => {
        const last = i === p.points.length - 1
        if (q.bank && !last && from < 0) from = i
        if (from >= 0 && (last || !q.bank)) { if (i > from) out.push(...strip(p.points.slice(from, i + 1), 0.12)); from = -1 }
      })
      return out
    })
    shapes.push(shape)
    tests.push(new Inside(ringsOf(shape)))
    fills.push(solid.length ? polygons(clip(C.ClipType.ctIntersection, close(union(solid.map(toPath)), FILL_CLEFT_M), ringsOf(shape).map((r) => orient(shape, r))), 0.6) : [])
  }
  const sheets: DeckSheet[] = []
  for (const [k, { parts, field }] of built.entries()) {
    yield
    const shape = shapes[k], fill = fills[k], inFill = new Inside(ringsOf(fill))
    const open = fill.length
      ? polygons(clip(C.ClipType.ctDifference, ringsOf(shape).map((r) => orient(shape, r)), ringsOf(fill).map((r) => orient(fill, r))), 0.3)
      : shape
    /** How far off this level the asphalt past the edge is; Infinity where there is none. */
    const beyond = (x: number, y: number, l: DeckLevel): number => {
      let off = input.street(x, y) ? l.elevationM - l.groundM : Infinity
      built.forEach((o, j) => { if (j !== k && tests[j].has(x, y)) off = Math.min(off, Math.abs(o.field.at(x, y).elevationM - l.elevationM)) })
      return off
    }
    const edges: SheetEdge[] = []
    for (const p of shape) for (const ring of [p.outer, ...p.holes]) {
      const from = edges.length
      for (const e of around(ring, ring !== p.outer)) {
        const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2, l = field.at(mx, my), rise = l.elevationM - l.groundM
        const off = beyond(mx + e.out.x * 0.4, my + e.out.y * 0.4, l)
        const cap = off < BARRIER_FROM_M || field.near(mx, my).some((n) => n.past === 0 ? false : n.d < n.half + 0.6 && Math.abs(n.ux * e.out.x + n.uy * e.out.y) > 0.8)
        edges.push({ ...e, la: field.at(e.a.x, e.a.y), lb: field.at(e.b.x, e.b.y),
          kind: inFill.has(mx - e.out.x * 0.25, my - e.out.y * 0.25) ? 'bank' : 'deck',
          on: off < SAME_M, barrier: !cap && rise > BARRIER_FROM_M ? { from: Infinity, to: Infinity } : null })
      }
      guard(edges, from)
    }
    const inShape = tests[k]
    for (const p of fill) for (const ring of [p.outer, ...p.holes]) for (const e of around(ring, ring !== p.outer)) {
      const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2
      if (!inShape.has(mx + e.out.x * 0.3, my + e.out.y * 0.3)) continue
      edges.push({ ...e, la: field.at(e.a.x, e.a.y), lb: field.at(e.b.x, e.b.y), kind: 'inner', barrier: null, on: false })
    }
    sheets.push({ polygons: shape, open, edges, runs: new Set(parts.map((p) => runs[p.run].id)), levelAt: (x, y) => field.at(x, y) })
  }
  return {
    sheets, patchOf,
    of: (id, x, y) => sheets[sheetOf(id, x, y)] ?? null,
  }
}

function toSegment(x: number, y: number, a: P2, b: P2): number {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(x - a.x - dx * t, y - a.y - dy * t)
}

/** A ring of a polygon as clipper wants it: outers one way, holes the other. */
function orient(of: ReadonlyArray<SurfacePolygon>, r: ReadonlyArray<P2>): Paths[number] {
  const p = toPath(r)
  return of.some((q) => q.outer === r) ? p : p.reverse()
}

/** The pieces of a ring, none longer than EDGE_STEP_M, with what points out of the polygon. */
function around(ring: ReadonlyArray<P2>, hole: boolean): Array<{ a: P2; b: P2; out: P2; outA: P2; outB: P2 }> {
  let area = 0
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; area += a.x * b.y - b.x * a.y })
  const side = (area > 0) !== hole ? 1 : -1, n = ring.length
  const out = ring.map((a, i) => { const b = ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: ((b.y - a.y) / l) * side, y: (-(b.x - a.x) / l) * side } })
  /** At a corner the two sides share a line: mitred, and never far out. */
  const corner = (i: number): P2 => {
    const u = out[(i + n - 1) % n], v = out[i % n], x = u.x + v.x, y = u.y + v.y, l2 = x * x + y * y
    return l2 < 0.7 ? v : { x: (2 * x) / l2, y: (2 * y) / l2 }
  }
  return ring.flatMap((a, i) => {
    const b = ring[(i + 1) % n], long = Math.hypot(b.x - a.x, b.y - a.y), m = Math.max(1, Math.ceil(long / EDGE_STEP_M))
    if (long < 0.01) return []
    const at = (t: number): P2 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    return Array.from({ length: m }, (_, k) => ({ a: at(k / m), b: at((k + 1) / m), out: out[i], outA: k ? out[i] : corner(i), outB: k < m - 1 ? out[i] : corner(i + 1) }))
  })
}

/** Barriers along one ring: none too short to be one, and each piece told how far it is from the ends. */
function guard(edges: SheetEdge[], from: number): void {
  const n = edges.length - from, at = (i: number): SheetEdge => edges[from + (((i % n) + n) % n)]
  const len = (e: SheetEdge): number => Math.hypot(e.b.x - e.a.x, e.b.y - e.a.y)
  let start = -1
  for (let i = 0; i < n; i++) if (!at(i).barrier) { start = i; break }
  if (start < 0) return
  for (let i = start + 1; i <= start + n;) {
    if (!at(i).barrier) { i++; continue }
    let j = i, long = 0
    while (at(j).barrier) long += len(at(j++))
    let run = 0
    // Where the deck goes on in the next sheet, so does its barrier.
    const before = at(i - 1).on, after = at(j).on
    for (let k = i; k < j; k++) {
      const e = at(k)
      if (long < MIN_BARRIER_M && !before && !after) { e.barrier = null; continue }
      e.barrier = { from: before ? Infinity : run, to: after ? Infinity : long - run - len(e) }
      run += len(e)
    }
    i = j
  }
}
