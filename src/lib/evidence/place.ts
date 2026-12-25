// ─── Putting a plan on the plan ──────────────────────────────────────────────
// Pure. Points of the sheet against the same points of the project. Two of them
// move, turn and scale it; from three on there is something to check with, and
// it is said how far off each one is.

import { fitSimilarity } from '../drawing/align'
import { toModel, type Placement } from '../drawing/types'
import type { PlanPoint } from './types'

/** `from`: in widths of the sheet, x to the right and y up from its top left corner. `to`: in metres of the project. */
export interface Pair { from: PlanPoint; to: PlanPoint }
export interface Laid {
  placement: Placement
  /** Metres each pair is from where the others say. Null with two: they always fit, and that proves nothing. What is left over after fitting them all would say less than the truth: one of three on the wrong pillar, six metres off, left half a metre. */
  off: number[] | null
  /** The one that spoils the others: without it they fit five times better. Never with three: any of them could be it. */
  bad: { i: number; without: number } | null
}

const mean = (l: readonly number[]): number => Math.sqrt(l.reduce((n, x) => n + x * x, 0) / l.length)
const offOf = (p: Placement, pairs: readonly Pair[]): number[] => pairs.map((q) => { const m = toModel(p, q.from); return Math.hypot(m.x - q.to.x, m.y - q.to.y) })
const fit = (pairs: readonly Pair[]): Placement | null => fitSimilarity(pairs.map((p) => p.from), pairs.map((p) => p.to))
/** Closer than this, two pairs do not say which way it is turned. In widths of the sheet, and in metres. */
export const TOO_NEAR = { from: 0.005, to: 0.05 } as const
export const apart = (a: Pair, b: Pair): boolean => Math.hypot(a.from.x - b.from.x, a.from.y - b.from.y) > TOO_NEAR.from && Math.hypot(a.to.x - b.to.x, a.to.y - b.to.y) > TOO_NEAR.to

/** Null: with these there is no place to put it. */
export function layPairs(pairs: readonly Pair[]): Laid | null {
  if (pairs.length < 2 || !pairs.some((a, i) => pairs.some((b, j) => j > i && apart(a, b)))) return null
  const placement = fit(pairs)
  if (!placement || !(placement.scale > 0)) return null
  if (pairs.length === 2) return { placement, off: null, bad: null }
  const left = offOf(placement, pairs), off = pairs.map((q, i) => { const rest = pairs.filter((_, j) => j !== i), p = rest.some((a, k) => rest.some((b, l) => l > k && apart(a, b))) ? fit(rest) : null; return p ? offOf(p, [q])[0] : left[i] })
  let bad: Laid['bad'] = null
  if (pairs.length > 3) {
    const all = mean(left)
    for (let i = 0; i < pairs.length; i++) {
      const rest = pairs.filter((_, j) => j !== i), p = fit(rest); if (!p) continue
      const without = mean(offOf(p, rest))
      // Under a centimetre nobody has pressed badly.
      if (all > 0.01 && without * 5 < all && (!bad || without < bad.without)) bad = { i, without }
    }
  }
  return { placement, off, bad }
}

/** The scale of a paper of these millimetres of width: 50 is 1:50. */
export const paperScale = (p: Placement, mmWide: number): number => (p.scale * 1000) / mmWide

/** Corner of the plan nearest to a point, within `metres`. */
export function cornerNear(lines: ArrayLike<number>, origin: readonly [number, number], p: PlanPoint, metres: number): PlanPoint | null {
  const x = p.x - origin[0], y = p.y - origin[1]; let best = metres * metres, at: PlanPoint | null = null
  for (let i = 0; i < lines.length; i += 2) { const d = (lines[i] - x) ** 2 + (lines[i + 1] - y) ** 2; if (d < best) { best = d; at = { x: lines[i] + origin[0], y: lines[i + 1] + origin[1] } } }
  return at
}

// ── With the lines of both ────────────────────────────────────────────────────

export interface Tuned { pairs: Pair[]; /** Part of the corners of the sheet that fall on one of the floor, 0 to 1. */ share: number }
/** What counts as falling on it. */
export const ON_IT_M = 0.02
const STEPS_M = [0.6, 0.4, 0.25, 0.12, 0.06, 0.03, ON_IT_M] as const, MOST = 6000, HALF = 0.5

class Corners {
  private cells = new Map<string, PlanPoint[]>()
  constructor(readonly all: readonly PlanPoint[], private size: number) { for (const p of all) { const k = this.key(p.x, p.y), l = this.cells.get(k); if (l) l.push(p); else this.cells.set(k, [p]) } }
  private key(x: number, y: number): string { return `${Math.floor(x / this.size)}|${Math.floor(y / this.size)}` }
  near(x: number, y: number, r: number): PlanPoint | null {
    let best = r * r, at: PlanPoint | null = null
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of this.cells.get(this.key(x + i * this.size, y + j * this.size)) ?? []) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d <= best) { best = d; at = p } }
    return at
  }
}
const cornersOf = (lines: ArrayLike<number>, o: readonly [number, number], step: number): PlanPoint[] => { const seen = new Map<string, PlanPoint>(); for (let i = 0; i < lines.length; i += 2) { const x = lines[i] + o[0], y = lines[i + 1] + o[1], k = `${Math.round(x / step)}|${Math.round(y / step)}`; if (!seen.has(k)) seen.set(k, { x, y }) } return [...seen.values()] }

/**
 * Two points pressed by a hand are some centimetres off. From there, the corners
 * of the sheet look for the ones of the floor, closer each time. What comes out
 * are the same points, each one on its corner. Null when the drawings do not
 * agree: another building, or a sheet with little of it.
 */
export function tune(pairs: readonly Pair[], sheet: ArrayLike<number>, floor: { lines: ArrayLike<number>; origin: readonly [number, number] }): Tuned | null {
  let p = layPairs(pairs)?.placement
  if (!p || sheet.length < 40 || floor.lines.length < 40) return null
  const to = new Corners(cornersOf(floor.lines, floor.origin, 0.005), STEPS_M[0]), every = cornersOf(sheet, [0, 0], 0.005 / p.scale), from = every.length > MOST ? every.filter((_, i) => i % Math.ceil(every.length / MOST) === 0) : every
  const inside = boxOf(to.all, 1)
  const match = (r: number): { a: PlanPoint[]; b: PlanPoint[]; n: number } => { const a: PlanPoint[] = [], b: PlanPoint[] = []; let n = 0; for (const q of from) { const m = toModel(p!, q); if (m.x < inside.x0 || m.x > inside.x1 || m.y < inside.y0 || m.y > inside.y1) continue; n++; const c = to.near(m.x, m.y, r); if (c) { a.push(q); b.push(c) } } return { a, b, n } }
  for (const r of STEPS_M) for (let i = 0; i < 3; i++) { const m = match(r); if (m.a.length < 8) return null; const next = fitSimilarity(m.a, m.b); if (!next || !(next.scale > 0)) return null; p = next }
  const end = match(ON_IT_M), share = end.n ? end.a.length / end.n : 0
  // The title and the frame are outside; of what falls on the building, half has to be the building.
  if (share < HALF) return null
  const wide = end.a.map((a, i) => ({ from: a, to: end.b[i] })), used = new Set<number>()
  const put = pairs.map((q): Pair => {
    let best = Infinity, k = -1
    wide.forEach((w, i) => { const d = Math.hypot(w.to.x - q.to.x, w.to.y - q.to.y); if (d < best && !used.has(i)) { best = d; k = i } })
    if (k < 0) return q
    used.add(k); return wide[k]
  })
  return { pairs: put, share }
}
const boxOf = (l: readonly PlanPoint[], more: number): { x0: number; y0: number; x1: number; y1: number } => l.reduce((b, p) => ({ x0: Math.min(b.x0, p.x - more), y0: Math.min(b.y0, p.y - more), x1: Math.max(b.x1, p.x + more), y1: Math.max(b.y1, p.y + more) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity })
