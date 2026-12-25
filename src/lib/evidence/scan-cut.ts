// ─── A cut of a scan is a sheet ──────────────────────────────────────────────
// Seen from above, what there is between the knee and the head draws the walls.
// The scan is read twice: once to know what is up, where its floors are and how
// far it goes, and once more to draw one floor. Points are never all in memory.

import type { PointConsumer } from '../pointcloud/pc-reader'
import type { UpAxis } from '../pointcloud/pc-types'

export type { UpAxis }
/** What is said beside the drawing of a scan. */
export interface ScanFacts {
  /** Metres that the sheet is wide, and where its top left corner is in the metres of the file. */
  wide: number; x0: number; y1: number
  /** Height of each floor in the file. Each one is a page. */
  floors: number[]
  up: UpAxis; sureUp: boolean
  /** `said` by the file. If not, taken for metres, or for millimetres when a room would be a kilometre long. */
  unit: 'said' | 'm' | 'mm'
  points: number; /** Not all of them were read. */ some: boolean
}
/** Metres over the floor. Under it there are tables and pipes along the wall; over it, the tops of the doors. */
export const CUT = { from: 0.9, to: 1.7, slab: 0.1 } as const
/** Less than this over a floor there is no other one: it is a table, or a step. */
export const STOREY_M = 2.2
const BIN = 0.02, SIDE = 0.1, OUT = 0.0005

type Three = readonly [number, number, number]
/** To metres, with the height last and seen from above as a plan is: `y` up turns so that nothing comes out as in a mirror. */
export const upright = (x: number, y: number, z: number, up: UpAxis, k: number): Three => (up === 'z' ? [x * k, y * k, z * k] : [x * k, -z * k, y * k])

class Count {
  readonly n = new Map<number, number>()
  constructor(readonly step: number) {}
  add(v: number): void { const k = Math.floor(v / this.step); this.n.set(k, (this.n.get(k) ?? 0) + 1) }
  /** Without the few that are far away from all the rest. */
  ends(out: number, all: number): [number, number] {
    const keys = [...this.n.keys()].sort((a, b) => a - b), least = all * out; let a = 0, b = keys.length - 1, s = 0
    while (a < b && (s += this.n.get(keys[a])!) <= least) a++
    s = 0; while (b > a && (s += this.n.get(keys[b])!) <= least) b--
    return [keys[a] * this.step, (keys[b] + 1) * this.step]
  }
}

/** First reading. Both ways of being up are counted when the file does not say which one it is. */
export class Survey implements PointConsumer {
  count = 0
  private readonly x: Count; private readonly y: Count; private readonly z: Count
  private readonly fy: Count; private readonly fz: Count
  constructor(readonly k: number) { this.x = new Count(SIDE); this.y = new Count(SIDE); this.z = new Count(SIDE); this.fy = new Count(BIN); this.fz = new Count(BIN) }
  push(x: number, y: number, z: number): void {
    if (!(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))) return
    const k = this.k; this.count++; this.x.add(x * k); this.y.add(y * k); this.z.add(z * k); this.fy.add(y * k); this.fz.add(z * k)
  }
  /** The part of the points that lie on the flattest heights: a floor and a ceiling hold many, a wall spreads them. */
  private flat(c: Count): number { const l = [...c.n.values()].sort((a, b) => b - a); return l.slice(0, 6).reduce((s, n) => s + n, 0) / Math.max(1, this.count) }
  up(): UpAxis { return this.flat(this.fz) >= this.flat(this.fy) ? 'z' : 'y' }
  /** Heights of its floors, in metres, from the lowest. Empty: nothing flat with walls over it. */
  floors(up: UpAxis): number[] {
    const c = (up === 'z' ? this.fz : this.fy).n, [lo, hi] = (up === 'z' ? this.z : this.y).ends(OUT, this.count), a = Math.floor(lo / BIN) - 1, b = Math.ceil(hi / BIN) + 1
    const at = (i: number): number => c.get(i) ?? 0, near = (i: number): number => at(i - 1) + at(i) + at(i + 1)
    const between = (h: number, from: number, to: number): number => { let s = 0; for (let i = Math.round((h + from) / BIN); i < Math.round((h + to) / BIN); i++) s += at(i); return s }
    let most = 0; for (let i = a; i <= b; i++) most = Math.max(most, near(i))
    // A mean height of the points that are not on anything flat: over it is where something flat begins.
    const mean = this.count / Math.max(1, b - a), out: number[] = []
    for (let i = a; i <= b; i++) {
      const n = near(i); if (n < most * 0.2 || n < mean * 4 || n < near(i - 1) || n < near(i + 1) || (n === near(i - 1))) continue
      // The middle of the three heights, each with its weight: better than the 2 cm it was counted in.
      const h = ((i - 1) * at(i - 1) + i * at(i) + (i + 1) * at(i + 1)) / n * BIN + BIN / 2, last = out[out.length - 1]
      if (last !== undefined && h - last < STOREY_M) { continue }
      const walls = between(h, CUT.from, CUT.to); if (walls < this.count * 0.005) continue
      // The walls come out of a floor. Over a ceiling there is the slab, and nothing in it.
      if (between(h, 0.06, 0.2) < (walls * 0.14 * 0.2) / (CUT.to - CUT.from)) continue
      out.push(h)
    }
    return out
  }
  /** What there is of it in the plan, in metres. */
  box(up: UpAxis): { x0: number; y0: number; x1: number; y1: number } {
    const [x0, x1] = this.x.ends(OUT, this.count), [p, q] = (up === 'z' ? this.y : this.z).ends(OUT, this.count)
    return up === 'z' ? { x0, x1, y0: p, y1: q } : { x0, x1, y0: -q, y1: -p }
  }
}

/** Never finer than a point of a phone is sure of, nor bigger than a picture that can be drawn. */
export const cellOf = (w: number, h: number, most = 3000): number => Math.max(0.01, Math.max(w, h) / most)

/** Second reading: of each point of the plan, in which slabs of the cut there is something. */
export class CutGrid implements PointConsumer {
  readonly w: number; readonly h: number; readonly cell: number; readonly slabs: Uint16Array; hit = 0
  /** Where its floor was seen, a cell of 25 cm each: the scan went by there. */
  private readonly seen = new Set<number>()
  constructor(readonly k: number, readonly up: UpAxis, readonly floor: number, readonly box: { x0: number; y0: number; x1: number; y1: number }, most?: number) {
    this.cell = cellOf(box.x1 - box.x0, box.y1 - box.y0, most); this.w = Math.max(1, Math.ceil((box.x1 - box.x0) / this.cell)); this.h = Math.max(1, Math.ceil((box.y1 - box.y0) / this.cell)); this.slabs = new Uint16Array(this.w * this.h)
  }
  push(x: number, y: number, z: number): void {
    const [a, b, c] = upright(x, y, z, this.up, this.k), s = Math.floor((c - this.floor - CUT.from) / CUT.slab + 1e-9)
    if (Math.abs(c - this.floor) <= 0.1) { this.seen.add(Math.floor((a - this.box.x0) / GROUND_M) * 1e5 + Math.floor((this.box.y1 - b) / GROUND_M)); return }
    if (!(s >= 0 && s < SLABS)) return
    const i = Math.floor((a - this.box.x0) / this.cell), j = Math.floor((this.box.y1 - b) / this.cell); if (i < 0 || j < 0 || i >= this.w || j >= this.h) return
    this.hit++; this.slabs[j * this.w + i] |= 1 << s
  }
  ground(): Float32Array { return Float32Array.from([...this.seen].flatMap((k) => [this.box.x0 + (Math.floor(k / 1e5) + 0.5) * GROUND_M, this.box.y1 - ((k % 1e5) + 0.5) * GROUND_M])) }
}
export const GROUND_M = 0.25
export const SLABS = Math.round((CUT.to - CUT.from) / CUT.slab)
/** Two by two, until each point of a wall has some company: a scan with few points is drawn thicker, not fainter. */
export function thicker(g: Pick<CutGrid, 'w' | 'h' | 'cell' | 'slabs'>): Pick<CutGrid, 'w' | 'h' | 'cell' | 'slabs'> {
  let at = g
  while (at.cell < 0.1) {
    let some = 0, sum = 0; for (const s of at.slabs) if (s) { some++; sum += bits(s) } if (!some || sum / some >= 2) break
    const w = Math.ceil(at.w / 2), h = Math.ceil(at.h / 2), slabs = new Uint16Array(w * h); for (let j = 0; j < at.h; j++) for (let i = 0; i < at.w; i++) slabs[(j >> 1) * w + (i >> 1)] |= at.slabs[j * at.w + i]
    at = { w, h, cell: at.cell * 2, slabs }
  }
  return at
}
/** x, y in metres of what stands: there is something in most of the slabs. Of the walls that were seen worse, fewer slabs are enough: what is asked is what half of all that stands can give, or a corner where somebody stopped would be the only one that counts. */
export function standing(g: Pick<CutGrid, 'w' | 'h' | 'cell' | 'slabs'>, box: { x0: number; y1: number }): Float32Array {
  const of = (least: number): { at: number[]; long: number } => { const at: number[] = [], squares = new Set<number>(), r = Math.max(1, Math.round(0.1 / g.cell)); for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (bits(g.slabs[j * g.w + i]) >= least) { at.push(box.x0 + (i + 0.5) * g.cell, box.y1 - (j + 0.5) * g.cell); squares.add(Math.floor(j / r) * g.w + Math.floor(i / r)) } return { at, long: squares.size } }
  const all = of(3); for (const least of [6, 5, 4]) { const x = of(least); if (x.at.length > 600 && x.long >= all.long / 2) return Float32Array.from(x.at) }
  return Float32Array.from(all.at)
}
const bits = (n: number): number => { let c = 0; for (; n; n &= n - 1) c++; return c }

/**
 * How dark each point is, 0 to 255. A scan has holes between its points: each one
 * is seen with the ones beside it, and what is in nearly all the slabs is black
 * and some centimetres wide, so that a wall is seen from far away.
 */
export function inkOf(g: Pick<CutGrid, 'w' | 'h' | 'cell' | 'slabs'>): Uint8ClampedArray {
  const n = g.w * g.h, tone = new Uint8Array(n), out = new Uint8ClampedArray(n), r = g.cell < 0.02 ? 1 : 0, wide = Math.min(2, Math.round(0.03 / g.cell))
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
    if (!g.slabs[j * g.w + i]) continue
    let all = 0; for (let q = -r; q <= r; q++) for (let p = -r; p <= r; p++) { const a = i + p, b = j + q; if (a >= 0 && b >= 0 && a < g.w && b < g.h) all |= g.slabs[b * g.w + a] }
    tone[j * g.w + i] = 60 + (195 * (bits(all) - 1)) / (SLABS - 1)
  }
  for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
    const v = tone[j * g.w + i]; if (!v) continue
    out[j * g.w + i] = Math.max(out[j * g.w + i], v)
    if (v < STRONG) continue
    for (let q = -wide; q <= wide; q++) for (let p = -wide; p <= wide; p++) { const a = i + p, b = j + q; if (a >= 0 && b >= 0 && a < g.w && b < g.h && out[b * g.w + a] < v) out[b * g.w + a] = v }
  }
  return out
}
const STRONG = 160
