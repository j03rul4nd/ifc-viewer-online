// Which element of the plan is under the finger. Pure.

import type { Plan } from '../../../../lib/evidence/plan'
import { STRUCTURE } from './draw'


/**
 * The nearest line, up to `far` metres. A wall before what hangs on it, and the one the finger is
 * inside of before its neighbour: two layers of a wall share a line, and it is as near to both.
 */
export function elementUnder(plan: Plan, px: number, py: number, far: number): string | null {
  // Seen from above, a pier is under a deck and its paving: the finger is inside of all of them, and the smallest is the one that was aimed at.
  if (plan.each) return allUnder(plan, px, py, far)[0] ?? null
  const x = px - plan.origin[0], y = py - plan.origin[1], L = plan.lines, near = new Map<number, number>(), inside = new Map<number, boolean>()
  for (let i = 0; i < plan.of.length; i++) {
    const k = plan.of[i]; if (!plan.elements[k].g) continue
    const x1 = L[i * 4], y1 = L[i * 4 + 1], dx = L[i * 4 + 2] - x1, dy = L[i * 4 + 3] - y1, l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0, d = Math.hypot(x - x1 - u * dx, y - y1 - u * dy)
    if (d < (near.get(k) ?? Infinity)) near.set(k, d)
    if ((y1 > y) !== (y1 + dy > y) && x < x1 + ((y - y1) * dx) / dy) inside.set(k, !inside.get(k))
  }
  let best = far, g: string | null = null
  for (const [k, d] of near) {
    const e = plan.elements[k], w = STRUCTURE.test(e.c) ? d * (plan.cut !== null && inside.get(k) ? 0.5 : 0.7) : d
    if (w < best) { best = w; g = e.g }
  }
  return g
}

/** Of a work seen from above: what is under the finger, the smallest first; and then what is near it. */
export function allUnder(plan: Plan, px: number, py: number, far: number): string[] {
  const x = px - plan.origin[0], y = py - plan.origin[1], L = plan.lines, of = new Map<number, { d: number; x0: number; y0: number; x1: number; y1: number; in: boolean }>()
  for (let i = 0; i < plan.of.length; i++) {
    const k = plan.of[i]; if (!plan.elements[k].g) continue
    const x1 = L[i * 4], y1 = L[i * 4 + 1], x2 = L[i * 4 + 2], y2 = L[i * 4 + 3], dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0, d = Math.hypot(x - x1 - u * dx, y - y1 - u * dy)
    let e = of.get(k); if (!e) of.set(k, (e = { d: Infinity, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, in: false }))
    e.d = Math.min(e.d, d); e.x0 = Math.min(e.x0, x1, x2); e.y0 = Math.min(e.y0, y1, y2); e.x1 = Math.max(e.x1, x1, x2); e.y1 = Math.max(e.y1, y1, y2)
    if ((y1 > y) !== (y2 > y) && x < x1 + ((y - y1) * dx) / dy) e.in = !e.in
  }
  const size = (e: { x0: number; y0: number; x1: number; y1: number }): number => (e.x1 - e.x0) * (e.y1 - e.y0), all = [...of].filter(([, e]) => e.in || e.d < far)
  // Outside of a small thing by less than the width of a finger is still that thing, before the big one that is under everything.
  return all.sort(([, a], [, b]) => Number(b.in) - Number(a.in) || (a.in ? size(a) - size(b) : a.d - b.d)).map(([k]) => plan.elements[k].g)
}
