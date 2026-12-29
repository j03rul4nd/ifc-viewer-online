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

/** Where a press falls, and the metres it can be off without anybody seeing it. */
export interface Pressed { at: PlanPoint; doubt: number }
/**
 * What a press on a plan says. Near one corner, that corner. When what is
 * pressed is so small on the screen that several corners are as near (a pillar
 * seen from far away), going to one of them is a guess, another one on the other
 * drawing, and three such guesses agree with each other: it goes to the middle
 * of the small thing, that is the same on both, or it stays where it was pressed.
 */
export function pressAt(lines: ArrayLike<number>, origin: readonly [number, number], p: PlanPoint, metres: number): Pressed {
  const x = p.x - origin[0], y = p.y - origin[1], same = metres / 200, hand = metres * 0.35, near: number[] = []
  for (let i = 0; i < lines.length; i += 4) if (Math.min(Math.hypot(lines[i] - x, lines[i + 1] - y), Math.hypot(lines[i + 2] - x, lines[i + 3] - y)) < 3 * metres) near.push(i)
  const ends = near.flatMap((i) => [i, i + 2]).map((i) => ({ x: lines[i], y: lines[i + 1], d: Math.hypot(lines[i] - x, lines[i + 1] - y) })).filter((e) => e.d < metres).sort((a, b) => a.d - b.d), first = ends[0]
  if (!first) return { at: p, doubt: metres / 4 }
  const to = (q: { x: number; y: number }): PlanPoint => ({ x: q.x + origin[0], y: q.y + origin[1] }), meet = (a: { x: number; y: number }, b: { x: number; y: number }): boolean => Math.hypot(a.x - b.x, a.y - b.y) <= same
  if (!ends.some((e) => !meet(e, first) && e.d < first.d + hand)) return { at: to(first), doubt: 0 }
  // The shape of the nearest corner, from end to end.
  const shape = [first as { x: number; y: number }], left = new Set(near)
  for (let more = true; more;) {
    more = false
    for (const i of left) {
      const a = { x: lines[i], y: lines[i + 1] }, b = { x: lines[i + 2], y: lines[i + 3] }
      if (!shape.some((q) => meet(q, a) || meet(q, b))) continue
      left.delete(i); more = true; for (const q of [a, b]) if (!shape.some((s) => meet(s, q))) shape.push(q)
    }
  }
  const b = boxOf(shape, 0), closed = shape.length > 2 && b.x1 - b.x0 <= 2 * metres && b.y1 - b.y0 <= 2 * metres && x > b.x0 - hand && x < b.x1 + hand && y > b.y0 - hand && y < b.y1 + hand
  return closed ? { at: to({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }), doubt: 0 } : { at: p, doubt: metres / 4 }
}

// ── With the lines of both ────────────────────────────────────────────────────

export interface Tuned { pairs: Pair[]; /** Part of the corners of the sheet that fall on one of the floor, 0 to 1. */ share: number }
/**
 * Of three points one does not fit, and three do not say which: the metres of each one blame the good ones as well.
 * The drawing does: where the corners of the sheet fall on the floor, two of the points are in their place and one is not.
 */
export function oddOfThree(pairs: readonly Pair[], sheet: ArrayLike<number>, floor: { lines: ArrayLike<number>; origin: readonly [number, number] }): number | null {
  if (pairs.length !== 3 || sheet.length < 40 || floor.lines.length < 40) return null
  const to = new Corners(cornersOf(floor.lines, floor.origin, 0.005), BIN_M), box = boxOf(to.all, 0.05)
  // Any two of them give a place. The one of the two that are right is where the corners fall; there, each point says how far it was pressed.
  const best = pairs.flatMap((_, i) => {
    const start = layPairs(pairs.filter((_, j) => j !== i))?.placement; if (!start) return []
    const every = cornersOf(sheet, [0, 0], 0.005 / start.scale), from = every.length > MOST ? every.filter((_, k) => k % Math.ceil(every.length / MOST) === 0) : every, p = settle(start, from, to, start.scale), on = countOn(p, from, to)
    const inside = from.reduce((n, q) => { const m = toModel(p, q); return n + Number(m.x > box.x0 && m.x < box.x1 && m.y > box.y0 && m.y < box.y1) }, 0); return on >= 4 * PILLAR && on >= ALIKE * Math.min(to.all.length, inside) ? [{ p, on }] : []
  }).sort((a, b) => b.on - a.on)[0]; if (!best) return null
  const far = offOf(best.p, pairs), order = [0, 1, 2].sort((a, b) => far[b] - far[a]); return far[order[0]] > 0.3 && far[order[0]] > 3 * far[order[1]] ? order[0] : null
}
/** How many corners of the floor have one of the sheet on them. */
function countOn(p: Placement, from: readonly PlanPoint[], to: Corners): number { const used = new Set<PlanPoint>(); for (const q of from) { const m = toModel(p, q), c = to.near(m.x, m.y, ON_IT_M); if (c) used.add(c) } return used.size }
/** From a place that is nearly right, each corner to the nearest one, closer each time. It does not change the scale by more than a little: that would be another place. */
function settle(start: Placement, from: readonly PlanPoint[], to: Corners, scale: number): Placement {
  let p = start
  for (const r of [BIN_M, 0.12, 0.06, 0.03, ON_IT_M]) for (let i = 0; i < 2; i++) {
    const a: PlanPoint[] = [], b: PlanPoint[] = []; for (const q of from) { const m = toModel(p, q), c = to.near(m.x, m.y, r); if (c) { a.push(q); b.push(c) } }
    const next = a.length < 8 ? null : fitSimilarity(a, b); if (!next || !(Math.abs(next.scale / scale - 1) < 0.03)) return p; p = next
  }
  return p
}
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

// ── The right points on the wrong ones ────────────────────────────────────────

export interface Better { pairs: Pair[]; /** Corners of the sheet on one of the floor: there, and where it is now. */ there: number; here: number; turned: boolean; /** How far from here, in metres: its middle when it is turned. */ moved: number; /** There it fits as well as here: the columns repeat, and only who presses them knows. */ alike?: true }
const BIN_M = 0.25, REACH_M = 12, SOME = 1500, MORE = 24, TIMES = 1.5, PILLAR = 4, PART = 0.05, ALIKE = 0.4
/**
 * The columns of a floor are nearly the same turned half a circle, or one bay
 * further on: three points pressed on the wrong ones agree to the millimetre.
 * The rest of the columns do not. Looks for the place, near here or turned
 * half a circle, where more corners of the sheet fall on one of the floor: on a
 * platform with eight rows of columns, one bay aside seven still fall on another, so one row more is already an answer.
 * Null when there is none: also for a floor that is the same both ways.
 */
export function betterPlace(pairs: readonly Pair[], sheet: ArrayLike<number>, floor: { lines: ArrayLike<number>; origin: readonly [number, number] }): Better | null {
  const now = layPairs(pairs)?.placement
  if (!now || sheet.length < 40 || floor.lines.length < 40) return null
  const to = new Corners(cornersOf(floor.lines, floor.origin, 0.005), BIN_M), every = cornersOf(sheet, [0, 0], 0.005 / now.scale), reach = Math.max(REACH_M, Math.hypot(...[0, 1].map((i) => Math.max(...pairs.map((p) => (i ? p.to.y : p.to.x))) - Math.min(...pairs.map((p) => (i ? p.to.y : p.to.x))))) / 2), box = boxOf(to.all, reach), floorBox = boxOf(to.all, 0.05)
  const thin = <T,>(l: readonly T[], most: number): readonly T[] => (l.length > most ? l.filter((_, i) => i % Math.ceil(l.length / most) === 0) : l), from = thin(every, MOST), few = thin(to.all, SOME)
  const around = boxOf(pairs.map((p) => p.to), 0), mid = { x: (around.x0 + around.x1) / 2, y: (around.y0 + around.y1) / 2 }, here = countOn(settle(now, from, to, now.scale), from, to)
  let best: Better | null = null, twin: Better | null = null; const more = Math.max(PILLAR, here * PART)
  for (const turned of [false, true]) {
    const base = turned ? fit(pairs.map((p) => ({ from: p.from, to: { x: 2 * mid.x - p.to.x, y: 2 * mid.y - p.to.y } }))) : now; if (!base) continue
    // Every corner of the sheet votes for how far it is from each corner of the floor: the true one is the vote of all.
    const votes = new Map<string, number>(), put = thin(from.map((q) => toModel(base, q)).filter((m) => m.x > box.x0 && m.x < box.x1 && m.y > box.y0 && m.y < box.y1), SOME)
    for (const m of put) for (const c of few) { const dx = c.x - m.x, dy = c.y - m.y; if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue; const k = `${Math.round(dx / BIN_M)}|${Math.round(dy / BIN_M)}`; votes.set(k, (votes.get(k) ?? 0) + 1) }
    for (const [k] of [...votes].sort((a, b) => b[1] - a[1]).slice(0, 4)) {
      const [i, j] = k.split('|').map(Number), start = fit(pairs.map((p) => { const m = toModel(base, p.from); return { from: p.from, to: { x: m.x + i * BIN_M, y: m.y + j * BIN_M } } })); if (!start) continue
      const p = settle(start, from, to, now.scale), there = countOn(p, from, to), put2 = pairs.map((q): Pair => ({ from: q.from, to: toModel(p, q.from) })), a = toModel(now, { x: 0.5, y: 0 }), b = toModel(p, { x: 0.5, y: 0 })
      // A few corners more are only an answer when it is the same building: between two that are not, some always fall by chance.
      const sure = there >= here * TIMES && there >= here + MORE, same = there >= ALIKE * Math.min(to.all.length, from.reduce((n, q) => { const m = toModel(p, q); return n + Number(m.x > floorBox.x0 && m.x < floorBox.x1 && m.y > floorBox.y0 && m.y < floorBox.y1) }, 0))
      const moved = turned ? 0 : Math.hypot(a.x - b.x, a.y - b.y)
      if ((sure || (same && there >= here + more)) && there > (best?.there ?? 0)) best = { pairs: put2, there, here, turned, moved }
      else if (same && !turned && moved > 1 && there > here - more && here >= 2 * PILLAR && there > (twin?.there ?? 0)) twin = { pairs: put2, there, here, turned, moved, alike: true }
    }
  }
  // A step of less than this is the hand, and `tune` is for that.
  return best && !best.turned && best.moved < 0.3 ? null : best ?? twin
}
