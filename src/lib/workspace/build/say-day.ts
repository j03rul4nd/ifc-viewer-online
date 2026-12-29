// ─── A day written by a person ────────────────────────────────────────────────
// `2026-11-23`, `23/11/2026`, `11/23/2026`, `23.11.26`. Which of the first two
// numbers is the month is a thing of the whole column: one 23 in it says it of
// all. When none does, it is asked, and never taken for known.

import { dayOf, isoDay, type Day } from './days'

export type Order = 'dmy' | 'mdy'
const SPLIT = /^\s*(\d{1,2})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{4}|\d{2})(?:[ T,].*)?$/, YEAR_FIRST = /^\s*(\d{4})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{1,2})(?:[ T,].*)?$/, EAST = /^\s*(\d{4})\s*[年]\s*(\d{1,2})\s*[月]\s*(\d{1,2})\s*日/

export function sayDay(text: string, order: Order): Day | null {
  const y = YEAR_FIRST.exec(text) ?? EAST.exec(text); if (y) return dayOf(Number(y[1]), Number(y[2]), Number(y[3]))
  const m = SPLIT.exec(text); if (!m) return isoDay(text)
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
  return order === 'dmy' ? dayOf(year, Number(m[2]), Number(m[1])) : dayOf(year, Number(m[1]), Number(m[2]))
}
/** `sure`: one of the days says it by itself, or no day is written in that way. */
export function orderOf(texts: Iterable<string>, otherwise: Order): { order: Order; sure: boolean } {
  let dmy = 0, mdy = 0, any = false
  for (const t of texts) { const m = SPLIT.exec(t); if (!m) continue; if (m[1] !== m[2]) any = true; if (Number(m[1]) > 12) dmy++; if (Number(m[2]) > 12) mdy++ }
  if (dmy && !mdy) return { order: 'dmy', sure: true }
  if (mdy && !dmy) return { order: 'mdy', sure: true }
  return { order: mdy > dmy ? 'mdy' : dmy > mdy ? 'dmy' : otherwise, sure: !any }
}
/** Enough of them are days to be a column of days. */
export function areDays(texts: readonly string[]): boolean {
  const l = texts.filter((t) => t.trim()); if (!l.length) return false
  return l.filter((t) => sayDay(t, 'dmy') !== null || sayDay(t, 'mdy') !== null).length >= l.length * 0.8
}
