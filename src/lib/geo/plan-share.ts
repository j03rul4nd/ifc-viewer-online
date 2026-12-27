// ─── plan-share ───────────────────────────────────────────────────────────────
// How much ground two plans really have in common, when one of them has a notch.
//
// The suppressor clips the mapped plan by the model's CONVEX HULL, which is exact enough for
// a block and wrong for an L, a U or a garden between houses: what stands in the notch lies
// wholly in the hull and shares nothing with the model. Measured in Las Tablas (Madrid): the
// garden of an estate took the block of flats beside it off the map.
//
// PURE. Any planar unit; both plans round the same origin.

import { ringTester } from './pond-carve'

interface Pt { x: number; y: number }
/** A plan that fills this much of its hull has no notch to speak of: the hull will do. */
export const FILLS_HULL = 0.97
const N = 28

/** Area of `ring` that lies in `plan`, counted on a grid over what their boxes share. */
export function sharedByCount(ring: ReadonlyArray<Pt>, plan: ReadonlyArray<Pt>): number {
  let x0 = -Infinity, y0 = -Infinity, x1 = Infinity, y1 = Infinity
  for (const r of [ring, plan]) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity
    for (const p of r) { a = Math.min(a, p.x); b = Math.min(b, p.y); c = Math.max(c, p.x); d = Math.max(d, p.y) }
    x0 = Math.max(x0, a); y0 = Math.max(y0, b); x1 = Math.min(x1, c); y1 = Math.min(y1, d)
  }
  if (!(x1 > x0 && y1 > y0)) return 0
  const inRing = ringTester(ring), inPlan = ringTester(plan), dx = (x1 - x0) / N, dy = (y1 - y0) / N
  let n = 0
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = x0 + (i + 0.5) * dx, y = y0 + (j + 0.5) * dy
    if (inRing(x, y) && inPlan(x, y)) n++
  }
  return n * dx * dy
}
