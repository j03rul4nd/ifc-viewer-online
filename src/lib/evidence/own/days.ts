// ─── The ground, day by day ──────────────────────────────────────────────────
// Photos of the ground have a day. On one of them the ground is what had been
// flown by then, the newest over the oldest; never two of them mixed. What has no
// day (a drawing) stays where somebody put it. Pure.

import type { PlanPoint } from '../types'
import type { Cut } from './said'
import type { OnPlan } from './seat'

type Dated = { day: string; on: boolean }
/** The days there are to choose from, the first one first. One alone is no choice. */
export function daysHere(l: readonly Dated[]): string[] { const d = [...new Set(l.filter((x) => x.on && x.day).map((x) => x.day))].sort(); return d.length > 1 ? d : [] }
/** What there was on a day, the lowest first. The ones with a day take, among themselves, the places that they had. */
export function asOf<T extends Dated>(l: readonly T[], day: string): T[] {
  const then = l.filter((x) => !x.day || x.day <= day), dated = then.filter((x) => x.day).map((x, i) => ({ x, i })).sort((a, b) => (a.x.day < b.x.day ? -1 : a.x.day > b.x.day ? 1 : a.i - b.i)); let n = 0
  return then.map((x) => (x.day ? dated[n++].x : x))
}
/** Where a point of the plan falls on a sheet, in parts of it from its top left corner. Null: outside, or in what was cut from it. */
export function partAt(s: OnPlan, p: PlanPoint, cut: Cut | null): [u: number, v: number] | null {
  const x = p.x - s.o.x, y = p.y - s.o.y, det = s.a.x * s.d.y - s.a.y * s.d.x, u = (x * s.d.y - y * s.d.x) / det, v = (s.a.x * y - s.a.y * x) / det, c = cut ?? [0, 0, 0, 0]
  return u >= c[0] && v >= c[1] && u <= 1 - c[2] && v <= 1 - c[3] ? [u, v] : null
}
/** The one that is seen at a point: the highest that has something there. `l` goes from the lowest. */
export function seenAt<T extends { seat: OnPlan; cut: Cut | null }>(l: readonly T[], p: PlanPoint, solid: (x: T, u: number, v: number) => boolean): T | null {
  for (let i = l.length - 1; i >= 0; i--) { const at = partAt(l[i].seat, p, l[i].cut); if (at && solid(l[i], at[0], at[1])) return l[i] }
  return null
}
