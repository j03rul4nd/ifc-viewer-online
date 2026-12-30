// The days of the timeline: how wide each one is, from which to which it goes,
// and where it opens, so that there is always something to see. Pure.

import { addDays, dayNumber, type Bar } from '../../../../lib/workspace/work/work-all'

export type Scale = 'week' | 'month' | 'quarter'
export const SCALES: readonly Scale[] = ['week', 'month', 'quarter']
export const widthOf = (s: Scale, phone: boolean): number => (phone ? { week: 26, month: 10, quarter: 4 } : { week: 34, month: 13, quarter: 5 })[s]
const MOST_DAYS = 540, BACK = 200

const first = (l: readonly Bar[]): string => l.reduce((m, b) => (b.from < m ? b.from : m), l[0].from), last = (l: readonly Bar[]): string => l.reduce((m, b) => (b.to > m ? b.to : m), l[0].to)
/** The closest look in which the open work fits, today included. */
export function scaleFor(open: readonly Bar[], today: string, room: number, phone: boolean): Scale {
  // What was left long ago has its own arrow: it does not push the rest away.
  const old = addDays(today, -45); open = open.filter((b) => b.to >= old)
  if (!open.length) return 'month'
  const lo = Math.min(dayNumber(today), dayNumber(first(open))), hi = Math.max(dayNumber(today), dayNumber(last(open))), days = hi - lo + 1
  return SCALES.find((s) => days * widthOf(s, phone) <= room) ?? 'quarter'
}
/** From a Monday, with room around today, around the work and around the days that things have to end. */
export function range(l: readonly Bar[], marks: readonly string[], today: string): { from: string; days: number } {
  const t = dayNumber(today), lo = Math.max(t - BACK, Math.min(t - 14, l.length ? dayNumber(first(l)) - 7 : t)), hi = Math.max(t + 60, l.length ? dayNumber(last(l)) + 21 : t, ...marks.map((d) => dayNumber(d) + 14)), monday = lo - ((lo + 3) % 7)
  return { from: addDays('1970-01-01', monday), days: Math.min(MOST_DAYS, hi - monday + 1) }
}
/** The day at the left when it opens: today, with what is behind it if there is, when there is something in sight; and if not, the nearest thing. */
export function opensAt(open: readonly Bar[], today: string, seen: number): string {
  const near = addDays(today, -Math.round(seen * 0.25)), lead = Math.round(seen * (open.some((b) => b.from < today && b.to >= near) ? 0.25 : 0.08)), from = addDays(today, -lead), to = addDays(from, seen - 1)
  if (!open.length || open.some((b) => b.from <= to && b.to >= from)) return from
  const next = open.filter((b) => b.from > to).map((b) => b.from).sort()[0], back = open.filter((b) => b.to < from).map((b) => b.to).sort().slice(-1)[0]
  return next ? addDays(next, -Math.round(seen * 0.15)) : addDays(back, -Math.round(seen * 0.6))
}
/** Where a bar is of what is seen: before, in it, or after. */
export const sideOf = (left: number, width: number, seen: readonly [number, number]): -1 | 0 | 1 => (left + width < seen[0] + 6 ? -1 : left > seen[1] - 6 ? 1 : 0)
