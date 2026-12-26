// ─── ride-line ────────────────────────────────────────────────────────────────
// The pieces a ride's line is mapped in, joined into whole lines, and the line made smooth.
//
// A coaster of a kilometre is thirty ways: a new one wherever the layer changes. They share
// their end nodes, so they chain; which way riders go is the way most of its length is drawn.
//
// A vertical loop has no width in plan: the map shows it as a line that runs ahead, doubles
// back on itself and goes on. Those reversals are kept as such (`tips`), and everything else
// is a curve through the mapped points.
//
// PURE: metres in a local plane.

import type { RideTags } from './ride-tags'

export interface P { x: number; y: number }
export interface RideWay { id: string; pts: ReadonlyArray<P>; ride: RideTags; heightM?: number; name?: string }

export interface RideChain {
  ways: RideWay[]
  pts: P[]
  /** For each stretch between two points, the way it is of (index in `ways`). */
  of: number[]
  closed: boolean
}

const key = (p: P): string => `${Math.round(p.x * 5)},${Math.round(p.y * 5)}`

/** Whole lines. At a fork the straightest way on is taken; what is left is a line of its own. */
export function joinRideWays(ways: ReadonlyArray<RideWay>): RideChain[] {
  const at = new Map<string, number[]>(), used = new Set<number>(), out: RideChain[] = []
  ways.forEach((w, i) => { if (w.pts.length > 1) for (const p of [w.pts[0], w.pts[w.pts.length - 1]]) { const k = key(p); at.set(k, [...(at.get(k) ?? []), i]) } })
  const starts = ways.map((_, i) => i).filter((i) => ways[i].pts.length > 1)
    // Lines with a loose end begin there.
    .sort((a, b) => (at.get(key(ways[a].pts[0]))!.length > 1 ? 1 : 0) - (at.get(key(ways[b].pts[0]))!.length > 1 ? 1 : 0))
  for (const first of starts) {
    if (used.has(first)) continue
    used.add(first)
    const pts = [...ways[first].pts], mine = [ways[first]], of = pts.slice(1).map(() => 0)
    let ahead = lengthOf(ways[first].pts), against = 0
    const grow = (): boolean => {
      const end = pts[pts.length - 1], from = pts[pts.length - 2], h = Math.atan2(end.y - from.y, end.x - from.x)
      if (pts.length > 3 && key(end) === key(pts[0])) return false
      let best = -1, turn = Infinity, flip = false
      for (const i of at.get(key(end)) ?? []) {
        if (used.has(i)) continue
        const w = ways[i].pts, back = key(w[0]) !== key(end), a = back ? w[w.length - 1] : w[0], b = back ? w[w.length - 2] : w[1]
        const t = Math.abs(wrap(Math.atan2(b.y - a.y, b.x - a.x) - h)) + (back ? 0.4 : 0)
        if (t < turn) { turn = t; best = i; flip = back }
      }
      if (best < 0) return false
      used.add(best)
      const w = flip ? [...ways[best].pts].reverse() : ways[best].pts
      mine.push(ways[best])
      for (let k = 1; k < w.length; k++) { pts.push(w[k]); of.push(mine.length - 1) }
      if (flip) against += lengthOf(w); else ahead += lengthOf(w)
      return true
    }
    while (grow());
    const loop = pts.length > 3 && key(pts[0]) === key(pts[pts.length - 1])
    // Begun in its middle: the other end has to be followed too.
    if (!loop) { pts.reverse(); of.reverse(); while (grow()); pts.reverse(); of.reverse() }
    if (mine.some((w) => w.ride.back) !== against > ahead) { pts.reverse(); of.reverse() }
    out.push({ ways: mine, pts, of, closed: loop || (pts.length > 3 && key(pts[0]) === key(pts[pts.length - 1])) })
  }
  return out
}

export const lengthOf = (l: ReadonlyArray<P>): number => l.reduce((s, p, i) => (i ? s + Math.hypot(p.x - l[i - 1].x, p.y - l[i - 1].y) : 0), 0)
export const wrap = (a: number): number => { const t = (a + Math.PI) % (2 * Math.PI); return (t < 0 ? t + 2 * Math.PI : t) - Math.PI }

export interface RidePlan {
  /** Points about `STEP_M` apart, in the way riders go. A closed line does not repeat its first. */
  pts: P[]
  /** Metres along to each point, and in all. */
  s: number[]
  lengthM: number
  closed: boolean
  /** The mapped way of each point (index in the chain's ways). */
  of: number[]
  /** Points where the line doubles back on itself. */
  tips: number[]
}

export const STEP_M = 1

/** Two passes nearer than this, two metres before and after a point, are one line folded: no hairpin is so tight. */
const FOLD_M = 2.2

/** The mapped line as a smooth one. */
export function planRide(c: RideChain): RidePlan {
  const src: P[] = [], of: number[] = []
  c.pts.forEach((p, i) => { const q = src[src.length - 1]; if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 0.2) { src.push(p); of.push(c.of[Math.min(i, c.of.length - 1)]) } })
  if (c.closed && src.length > 3 && Math.hypot(src[0].x - src[src.length - 1].x, src[0].y - src[src.length - 1].y) < 0.3) { src.pop(); of.pop() }
  const n = src.length, at = (i: number): P => (c.closed ? src[((i % n) + n) % n] : src[Math.max(0, Math.min(n - 1, i))])
  // Straight stretches first, a point every half metre: where it folds is read off those.
  const fine: P[] = [], vertex: number[] = []
  const last = c.closed ? n : n - 1
  for (let i = 0; i < last; i++) {
    const a = at(i), b = at(i + 1), k = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) * 2))
    vertex.push(fine.length)
    for (let j = 0; j < k; j++) fine.push({ x: a.x + ((b.x - a.x) * j) / k, y: a.y + ((b.y - a.y) * j) / k })
  }
  if (!c.closed) { vertex.push(fine.length); fine.push(at(n - 1)) }
  const m = fine.length, F = (i: number): P => (c.closed ? fine[((i % m) + m) % m] : fine[Math.max(0, Math.min(m - 1, i))])
  const gap = fine.map((_, i) => (!c.closed && (i < 9 || i > m - 10) ? Infinity : Math.hypot(F(i - 4).x - F(i + 4).x, F(i - 4).y - F(i + 4).y)))
  const turned = (i: number): number => Math.abs(wrap(Math.atan2(F(i + 9).y - F(i + 4).y, F(i + 9).x - F(i + 4).x) - Math.atan2(F(i - 4).y - F(i - 9).y, F(i - 4).x - F(i - 9).x)))
  const folds = new Set<number>()
  for (let i = 0; i < m; i++) {
    if (gap[i] > FOLD_M || turned(i) < 2.3) continue
    let least = true
    for (let j = -12; j <= 12 && least; j++) if (j !== 0 && gap[((i + j) % m + m) % m] < gap[i] - (j < 0 ? 0 : 1e-6)) least = false
    if (!least) continue
    // The mapped point nearest it is the tip.
    let best = 0, d = Infinity
    vertex.forEach((v, k) => { const e = Math.min(Math.abs(v - i), c.closed ? m - Math.abs(v - i) : Infinity); if (e < d) { d = e; best = k } })
    if (d < 9 && ![...folds].some((k) => Math.abs(vertex[k] - vertex[best]) < 9)) folds.add(best)
  }
  // Rows of tight hairpins are a mouse, not a string of loops.
  if (folds.size > 16) folds.clear()
  const pts: P[] = [], own: number[] = [], tips: number[] = []
  for (let i = 0; i < last; i++) {
    const p1 = at(i), p2 = at(i + 1)
    const f1 = folds.has(((i % n) + n) % n), f2 = folds.has((((i + 1) % n) + n) % n)
    // The curve stops at a tip: its tangent there is the leg's own.
    const p0 = f1 ? { x: 2 * p1.x - p2.x, y: 2 * p1.y - p2.y } : at(i - 1), p3 = f2 ? { x: 2 * p2.x - p1.x, y: 2 * p2.y - p1.y } : at(i + 2)
    const k = Math.max(1, Math.round(Math.hypot(p2.x - p1.x, p2.y - p1.y) / STEP_M))
    if (f1) tips.push(pts.length)
    for (let j = 0; j < k; j++) { pts.push(centripetal(p0, p1, p2, p3, j / k)); own.push(of[i]) }
  }
  if (!c.closed) { pts.push(at(n - 1)); own.push(of[n - 1]) }
  smooth(pts, tips, c.closed)
  const s = [0]
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
  const lengthM = s[s.length - 1] + (c.closed ? Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) : 0)
  return { pts, s, lengthM, closed: c.closed, of: own, tips }
}

/** The knuckles left at the mapped points taken out; tips and loose ends stay where they are. */
function smooth(pts: P[], tips: ReadonlyArray<number>, closed: boolean): void {
  const n = pts.length, still = new Set(tips)
  for (let pass = 0; pass < 6; pass++) {
    const was = pts.map((p) => ({ ...p }))
    for (let i = 0; i < n; i++) {
      if (still.has(i) || (!closed && (i === 0 || i === n - 1))) continue
      const a = was[(i + n - 1) % n], b = was[(i + 1) % n]
      pts[i] = { x: was[i].x * 0.5 + (a.x + b.x) * 0.25, y: was[i].y * 0.5 + (a.y + b.y) * 0.25 }
    }
  }
}

function centripetal(p0: P, p1: P, p2: P, p3: P, u: number): P {
  const d = (a: P, b: P): number => Math.max(1e-3, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)))
  const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), t = t1 + (t2 - t1) * u
  const mix = (a: P, b: P, ta: number, tb: number): P => { const k = (t - ta) / (tb - ta); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k } }
  const a1 = mix(p0, p1, 0, t1), a2 = mix(p1, p2, t1, t2), a3 = mix(p2, p3, t2, t3)
  return mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2)
}

/** Heading change per metre at each point, over six metres either side; zero at a tip. */
export function bends(p: RidePlan, reach = 5): number[] {
  const n = p.pts.length, tip = new Set(p.tips)
  return p.pts.map((_, i) => {
    let lo = reach, hi = reach
    for (let k = 0; k <= reach; k++) { if (tip.has((i - k + n) % n)) lo = Math.min(lo, k); if (tip.has((i + k) % n)) hi = Math.min(hi, k) }
    if (!p.closed) { lo = Math.min(lo, i); hi = Math.min(hi, n - 1 - i) }
    if (lo < 1 || hi < 1) return 0
    const a = p.pts[(i - lo + n) % n], b = p.pts[i], c = p.pts[(i + hi) % n]
    const h = wrap(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x))
    return h / (0.5 * (Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - b.x, c.y - b.y)) || 1)
  })
}

export interface Crossing { a: number; b: number; /** Index of the line each is on. */ la: number; lb: number }

/** Where lines cross in plan, themselves and one another. */
export function crossingsOf(lines: ReadonlyArray<{ pts: ReadonlyArray<P>; closed: boolean }>): Crossing[] {
  const CELL = 6, grid = new Map<number, Array<[number, number]>>(), out: Crossing[] = []
  const seg = (l: number, i: number): [P, P] => { const p = lines[l].pts; return [p[i], p[(i + 1) % p.length]] }
  lines.forEach((l, li) => {
    const n = l.closed ? l.pts.length : l.pts.length - 1
    for (let i = 0; i < n; i++) {
      const [a, b] = seg(li, i), seen = new Set<number>()
      for (const [x, y] of [[a.x, a.y], [b.x, b.y], [a.x, b.y], [b.x, a.y]]) seen.add((Math.floor(x / CELL) + 50_000) * 100_000 + Math.floor(y / CELL) + 50_000)
      const met = new Set<number>()
      for (const k of seen) for (const [lj, j] of grid.get(k) ?? []) {
        if (met.has(lj * 1e6 + j)) continue
        met.add(lj * 1e6 + j)
        if (li === lj && Math.min(Math.abs(i - j), l.closed ? n - Math.abs(i - j) : Infinity) < 5) continue
        const [c, d] = seg(lj, j)
        if (cut(a, b, c, d)) out.push({ la: lj, a: j, lb: li, b: i })
      }
      for (const k of seen) { const g = grid.get(k); if (g) g.push([li, i]); else grid.set(k, [[li, i]]) }
    }
  })
  return out
}

const side = (a: P, b: P, c: P): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
const cut = (a: P, b: P, c: P, d: P): boolean => side(a, b, c) > 0 !== side(a, b, d) > 0 && side(c, d, a) > 0 !== side(c, d, b) > 0
