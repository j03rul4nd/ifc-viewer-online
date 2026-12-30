// ─── A whole model out of place ──────────────────────────────────────────────
// Said only with proof, and the proof is twofold:
//   1. The two models share elements (the columns the architect and the engineer
//      both draw, same size) and nearly all of them are apart by the SAME vector.
//   2. Undoing that vector makes most of the crossings disappear. Those, and only
//      those, are put down to it.
// Two models with nothing in common prove nothing: then nothing is said.

import { TWIN_SLACK, twinFamily, type Tested } from './design'

export interface MovedModel {
  /** Indexes in `ClashRun.sides`. */
  a: number; b: number
  /** How far b is from where a has it. Metres, IFC axes. */
  by: [number, number, number]
  /** Elements both models have, apart by that vector. */
  twins: number
  /** Crossings that disappear without it (indexes). */
  clashes: number[]
}

/** Shorter than this and it is drawing; longer, and with columns every few metres nobody can tell which is whose. */
const LEAST = 0.05, MOST = 2
const ENOUGH = 8, NEARLY_ALL = 0.8, SAME = 0.02

/** The vector (scene axes) from the elements of `a` to their twins in `b`, or null when it is not proven. */
export function shiftBetween(a: readonly Tested[], b: readonly Tested[]): { by: [number, number, number]; twins: number } | null {
  const size = (e: Tested): number[] => [0, 1, 2].map((k) => e.box[k + 3] - e.box[k])
  const centre = (e: Tested, k: number): number => (e.box[k] + e.box[k + 3]) / 2
  const byFamily = new Map<string, Tested[]>()
  for (const e of b) { const f = twinFamily(e.c); if (f) byFamily.set(f, [...(byFamily.get(f) ?? []), e]) }
  const steps: Array<[number, number, number]> = []
  let asked = 0
  for (const e of a) {
    const f = twinFamily(e.c), s = size(e)
    let best: [number, number, number] | null = null, far = Infinity, sameSize = false
    for (const o of (f && byFamily.get(f)) || []) {
      if (size(o).some((v, k) => Math.abs(v - s[k]) > TWIN_SLACK)) continue
      sameSize = true
      const v: [number, number, number] = [0, 1, 2].map((k) => centre(o, k) - centre(e, k)) as [number, number, number], l = Math.hypot(...v)
      if (l < far) { far = l; best = v }
    }
    if (sameSize) asked++
    if (best && far <= MOST) steps.push(best)
  }
  if (steps.length < ENOUGH) return null
  const mid = [0, 1, 2].map((k) => steps.map((v) => v[k]).sort((p, q) => p - q)[steps.length >> 1]) as [number, number, number]
  const agree = steps.filter((v) => v.every((x, k) => Math.abs(x - mid[k]) <= SAME)).length
  return agree >= ENOUGH && agree >= asked * NEARLY_ALL && Math.hypot(...mid) >= LEAST ? { by: mid, twins: agree } : null
}
