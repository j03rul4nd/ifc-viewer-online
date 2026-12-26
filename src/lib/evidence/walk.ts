// ─── Photos along a walk ─────────────────────────────────────────────────────
// Somebody draws the way they went and the photos of that visit are spread over
// it by their hour. It is an approximation and is said to be one: a photo put by
// hand is not moved, and it pulls the ones before and after it.

import { hasHour, saidOf, seconds, whenOf } from './facts'
import type { Fact, PlanPoint, Proof } from './types'

/** Longer than this between two photos is a stop and not more way: a coffee does not take half of the plan. */
export const STOP_S = 120
/** Nobody draws where they were better than this, in metres. */
const DRAWN_M = 4.5
/** Of the way to the nearest photo that is sure (or end of the walk), how much it may be off. Measured against photos whose place is known, see walk.test.ts. */
const DRIFT = 0.8
/** How much a metre away from what the hour expects weighs, against a metre away from the way. */
const BY_HOUR = 0.05

const far = (a: PlanPoint, b: PlanPoint): number => Math.hypot(a.x - b.x, a.y - b.y)

/** A line drawn with a finger has hundreds of points: only the corners, none further than `off` metres from what was drawn. */
export function corners(path: readonly PlanPoint[], off = 0.15): PlanPoint[] {
  if (path.length < 3) return [...path]
  const keep = new Set([0, path.length - 1]), left = [[0, path.length - 1]]
  while (left.length) {
    const [a, b] = left.pop()!, p = path[a], q = path[b], d = far(p, q)
    let most = off, at = -1
    for (let i = a + 1; i < b; i++) { const x = path[i], u = d ? Math.max(0, Math.min(1, ((x.x - p.x) * (q.x - p.x) + (x.y - p.y) * (q.y - p.y)) / (d * d))) : 0, m = far(x, { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u }); if (m > most) { most = m; at = i } }
    if (at > 0) { keep.add(at); left.push([a, at], [at, b]) }
  }
  return [...keep].sort((a, b) => a - b).map((i) => path[i])
}

/** Metres walked at each corner. */
function lengths(path: readonly PlanPoint[]): number[] { const l = [0]; for (let i = 1; i < path.length; i++) l.push(l[i - 1] + far(path[i - 1], path[i])); return l }
function pointAt(path: readonly PlanPoint[], l: readonly number[], s: number): PlanPoint {
  let i = 1
  while (i < path.length - 1 && l[i] < s) i++
  const a = path[i - 1], b = path[i], d = l[i] - l[i - 1], u = d ? Math.max(0, Math.min(1, (s - l[i - 1]) / d)) : 0
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
}

/**
 * Where on the way each sure photo was, in metres walked, never going back in
 * time: a way passes twice by the same door, and the nearest point may be of
 * the other pass. The least total distance, over the nearest point of each
 * stretch; between two that are as near, the one that the hour expects.
 */
function onWay(path: readonly PlanPoint[], l: readonly number[], sure: readonly PlanPoint[], expected: readonly number[]): number[] {
  const near = sure.map((p, k) => path.slice(1).map((b, i) => {
    const a = path[i], dx = b.x - a.x, dy = b.y - a.y, d = dx * dx + dy * dy, u = d ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / d)) : 0
    const s = l[i] + u * (l[i + 1] - l[i])
    return { s, off: Math.hypot(a.x + dx * u - p.x, a.y + dy * u - p.y) + BY_HOUR * Math.abs(s - expected[k]) }
  }))
  let cost: Array<{ total: number; way: number[] }> = near[0]?.map((n) => ({ total: n.off, way: [n.s] })) ?? []
  for (let k = 1; k < near.length; k++) {
    cost = near[k].map((n) => {
      let best: { total: number; way: number[] } | null = null
      for (const c of cost) if (c.way[c.way.length - 1] <= n.s + 1e-6 && (!best || c.total < best.total)) best = c
      // Behind all of them: it stays where the last one was.
      if (!best) { const c = cost.reduce((x, y) => (y.total < x.total ? y : x)), s = c.way[c.way.length - 1]; return { total: c.total + n.off + (s - n.s), way: [...c.way, s] } }
      return { total: best.total + n.off, way: [...best.way, n.s] }
    })
  }
  return cost.length ? cost.reduce((x, y) => (y.total < x.total ? y : x)).way : []
}

/** `sure`: where a person put it. In the order of their hours. */
export interface Step { id: string; at: string; sure: PlanPoint | null }
/** Metres of the plan and how far off, for the ones that are not sure. */
export function alongWalk(path: readonly PlanPoint[], steps: readonly Step[]): Map<string, { at: PlanPoint; margin: number }> {
  const out = new Map<string, { at: PlanPoint; margin: number }>()
  if (path.length < 2 || !steps.length) return out
  const l = lengths(path), whole = l[l.length - 1], list = [...steps].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1))
  // Time that counts as walking.
  const t = [0]; for (let i = 1; i < list.length; i++) t.push(t[i - 1] + Math.min(STOP_S, Math.max(0, seconds(list[i].at) - seconds(list[i - 1].at))))
  const sure = list.flatMap((s, i) => (s.sure ? [i] : [])), ways = onWay(path, l, sure.map((i) => list[i].sure!), sure.map((i) => (t[t.length - 1] ? (whole * t[i]) / t[t.length - 1] : 0)))
  // The first photo is at the start and the last one at the end, unless somebody said where they were.
  // That is a guess: between two photos goes this much of the way, and it may have been walked before the first. With two photos on a long round, nearly all of it.
  const guess = whole / list.length, pins = sure.map((i, k) => ({ i, s: ways[k], off: 0 }))
  if (pins[0]?.i !== 0) pins.unshift({ i: 0, s: 0, off: guess })
  if (pins[pins.length - 1].i !== list.length - 1) pins.push({ i: list.length - 1, s: whole, off: guess })
  let k = 0
  list.forEach((step, i) => {
    while (k < pins.length - 2 && pins[k + 1].i < i) k++
    if (step.sure) return
    const a = pins[k], b = pins[k + 1] ?? a, dt = t[b.i] - t[a.i]
    // All of them in the same minute: one after the other.
    const u = dt > 0 ? (t[i] - t[a.i]) / dt : b.i > a.i ? (i - a.i) / (b.i - a.i) : 0, s = a.s + (b.s - a.s) * u
    out.set(step.id, { at: pointAt(path, l, s), margin: DRAWN_M + a.off * (1 - u) + b.off * u + DRIFT * Math.min(s - a.s, b.s - s) })
  })
  return out
}

/**
 * The place of every photo that is on a walk and that nobody has put by hand.
 * `phone`: where its phone says it was. That was measured, and the walk is only
 * worked out from the hours: the walk counts when it is finer and does not
 * contradict it.
 */
export function walkPlaces(proofs: readonly Proof[], phone: (p: Proof) => Fact<PlanPoint> | null = () => null): Map<string, Fact<PlanPoint>> {
  const by = new Map(proofs.map((p) => [p.id, p]))
  const walks = new Map<string, { path: PlanPoint[]; steps: Step[] }>(), out = new Map<string, Fact<PlanPoint>>()
  for (const p of proofs) {
    const w = saidOf(p, 'walk'), at = w && whenOf(p)?.value
    // Moved to another floor since: it is not on this way any more.
    if (!w || !Array.isArray(w.value?.path) || !at || !hasHour(at) || (saidOf(p, 'storey')?.value ?? w.value.storey) !== w.value.storey) continue
    let g = walks.get(w.id); if (!g) walks.set(w.id, g = { path: w.value.path, steps: [] })
    g.steps.push({ id: p.id, at, sure: saidOf(p, 'where')?.value ?? null })
  }
  for (const g of walks.values()) for (const [id, x] of alongWalk(g.path, g.steps)) {
    const f = phone(by.get(id)!)
    if (f && f.margin !== null && (x.margin >= f.margin || Math.hypot(f.value.x - x.at.x, f.value.y - x.at.y) > f.margin + x.margin)) continue
    out.set(id, { value: x.at, from: 'deduced', how: 'walk', margin: x.margin })
  }
  return out
}
