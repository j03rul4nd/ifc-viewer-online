// ─── The same pieces with other days ──────────────────────────────────────────
// Planned and real, two schedules, or two versions of a model: what comes later,
// what comes earlier, by how many days, and what is only in one of the two. Only
// of what both of them say: a piece that nobody dated is never late. Pure.

import type { Day } from './days'
import { OPEN_END, type Build, type Piece } from './pieces'
import type { BuildFile } from './types'

export interface Shift { /** Its place in the pieces of what is seen, and in the ones it is compared with. */ p: number; q: number; /** Days: more than 0, later. */ start: number; end: number; /** It has begun and nobody said that it ended: only its beginning is compared. */ open: boolean }
export interface Against { shifts: Shift[]; later: Shift[]; earlier: Shift[]; same: Shift[]; /** Places in the pieces of each one. */ onlyHere: number[]; onlyThere: number[]; most: number }

const by = (s: Shift): number => (s.open ? s.start : s.end || s.start)
/** The days that count: when it goes up; of one that only comes down, when it does. */
const from = (p: Piece): Day => (p.b0 >= 0 ? p.b0 : p.d0), to = (p: Piece): Day => (p.b0 >= 0 ? p.b1 : p.d1)

/** `link`: the thing of the other one that is this one; −1, none. */
export function against(here: Build, there: Build, link: (t: number) => number = (t) => t): Against {
  const at = new Map(there.pieces.map((p, i) => [p.t, i])), used = new Set<number>(), shifts: Shift[] = [], onlyHere: number[] = []
  for (const [i, p] of here.pieces.entries()) {
    const q = at.get(link(p.t)); if (q === undefined) { onlyHere.push(i); continue }
    const o = there.pieces[q], open = to(p) >= OPEN_END || to(o) >= OPEN_END
    used.add(q); shifts.push({ p: i, q, start: from(p) - from(o), end: open ? 0 : to(p) - to(o), open })
  }
  const later = shifts.filter((s) => by(s) > 0).sort((a, b) => by(b) - by(a)), earlier = shifts.filter((s) => by(s) < 0).sort((a, b) => by(a) - by(b))
  return { shifts, later, earlier, same: shifts.filter((s) => by(s) === 0), onlyHere, onlyThere: there.pieces.flatMap((_, i) => (used.has(i) ? [] : [i])), most: Math.max(0, ...[later[0], earlier[0]].map((s) => (s ? Math.abs(by(s)) : 0))) }
}
/** How many days it moved: of its end, and when that is the same, of its beginning. */
export const daysOf = by
/** Between two versions, a piece is the same one by its GlobalId. */
export function linkOf(here: BuildFile, there: BuildFile): (t: number) => number {
  const at = new Map(there.things.map((x, i) => [x.g, i]))
  return (t) => at.get(here.things[t].g) ?? -1
}
