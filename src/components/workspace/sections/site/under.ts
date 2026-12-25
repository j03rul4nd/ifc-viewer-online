// Which element of the plan is under the finger. Pure.

import type { Plan } from '../../../../lib/evidence/plan'
import { STRUCTURE } from './draw'


/**
 * The nearest line, up to `far` metres. A wall before what hangs on it, and the one the finger is
 * inside of before its neighbour: two layers of a wall share a line, and it is as near to both.
 */
export function elementUnder(plan: Plan, px: number, py: number, far: number): string | null {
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
