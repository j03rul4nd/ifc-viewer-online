// ─── model-room ──────────────────────────────────────────────────────────────
// The quick city (city-lod) stands before the detailed district does, and it
// knows nothing of the models: for the first seconds a file placed on the map
// was buried in the block that is there today, with the camera inside its walls.
// The detailed district takes each building out by its outline (footprint-
// suppression); the quick one only knows boxes, so this says which.

import type { ExcludeBox } from '../../workers/city-cells.worker'

interface P { x: number; y: number }

/** A party wall is shared: a neighbour that only touches the model stays. */
const INSET_M = 0.75
/** A long thin plan on the diagonal (a road, a bridge) has a box full of other people's houses. */
const SPARSE = 4
const SMALL_M2 = 2500

const area = (r: readonly P[]): number =>
  Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p.x * q.y - q.x * p.y }, 0)) / 2

const EDGES = ['minNx', 'maxNx', 'minNy', 'maxNy'] as const

/**
 * The boxes to leave free of quick buildings, in the units of the plans. `mToN`: one metre in them.
 * `was`: the last answer, given again while nothing moved half a metre (a new box builds its cells again).
 */
export function roomForModels(plans: ReadonlyArray<readonly P[]>, mToN: number, was: ExcludeBox[] = []): ExcludeBox[] {
  const out: ExcludeBox[] = []
  for (const plan of plans) {
    if (plan.length < 3) continue
    const xs = plan.map((p) => p.x), ys = plan.map((p) => p.y)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const boxM2 = ((x1 - x0) * (y1 - y0)) / (mToN * mToN)
    if (boxM2 > SMALL_M2 && boxM2 > (SPARSE * area(plan)) / (mToN * mToN)) continue
    const inset = Math.min(INSET_M * mToN, (x1 - x0) / 4, (y1 - y0) / 4)
    const box = { minNx: x0 + inset, maxNx: x1 - inset, minNy: y0 + inset, maxNy: y1 - inset }
    if (box.maxNx > box.minNx && box.maxNy > box.minNy) out.push(box)
  }
  const still = out.length === was.length && out.every((b, i) => EDGES.every((e) => Math.abs(b[e] - was[i][e]) < mToN / 2))
  return still ? was : out
}
