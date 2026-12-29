// ─── The same three points, pressed in two photos ────────────────────────────
// What somebody said of two photos of one place: these three things of one are
// these three of the other. Kept with the places of the project (../rows.ts), so
// it goes in its copies, and is undone like the rest.

import { byThree, inverse, type Three, type Uv } from './over'

export interface OverSaid extends Three { of: [string, string]; /** Their width over their height, as they were pressed. */ shapes: [number, number]; off?: boolean }

export const overId = (a: string, b: string): string => `ov|${[a, b].sort().join('|')}`
const isUv = (l: unknown): l is Uv[] => Array.isArray(l) && l.length === 3 && l.every((p: unknown) => { const q = p as Uv | null; return !!q && [q.u, q.v].every((x) => typeof x === 'number' && x >= 0 && x <= 1) })
/** What takes `b` to `a`. Null: nobody said it, it was taken off, or it cannot be read. */
export function saidOver(v: Partial<OverSaid> | null | undefined, a: string): number[] | null {
  if (!v || v.off || !isUv(v.a) || !isUv(v.b) || !v.of || !v.shapes) return null
  const m = byThree({ a: v.a, b: v.b }, v.shapes[0], v.shapes[1])
  return m && (v.of[0] === a ? m : inverse(m))
}
