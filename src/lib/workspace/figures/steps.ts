// Which stretches there are: days, weeks from Monday, months. Days are text
// (yyyy-mm-dd) and are counted without hours, so no change of the clock moves one.

import { addDays, dayAt, dayNumber } from '../work/work-all'
import type { Span, Step, TimeStep } from './types'

export { addDays, dayAt, dayNumber }
/** The same few thousand days are asked for once by each thing: with fifty thousand of them that was most of the time. */
const MONDAYS = new Map<string, string>()
export const mondayOf = (day: string): string => { let m = MONDAYS.get(day); if (m === undefined) { const n = dayNumber(day); m = dayAt(n - (((n + 3) % 7) + 7) % 7); if (MONDAYS.size > 30_000) MONDAYS.clear(); MONDAYS.set(day, m) } return m }
/** The key of the stretch a day is in: its first day, or its month. */
export const stretchOf = (day: string, by: TimeStep): string => (by === 'day' ? day : by === 'week' ? mondayOf(day) : day.slice(0, 7))
const firstOf = (key: string, by: TimeStep): string => (by === 'month' ? `${key}-01` : key)
const lastOf = (key: string, by: TimeStep): string => (by === 'day' ? key : by === 'week' ? addDays(key, 6) : addDays(`${addDays(`${key}-01`, 31).slice(0, 7)}-01`, -1))
const nextOf = (key: string, by: TimeStep): string => (by === 'day' ? addDays(key, 1) : by === 'week' ? addDays(key, 7) : addDays(`${key}-01`, 31).slice(0, 7))

/** The two days of a stretch that was asked in words. "The last four weeks" are this one and the three before. */
export function daysOf(span: Span, first: string, today: string): { from: string; to: string } {
  if (span === 'all') return { from: first || today, to: today }
  if ('from' in span) return { from: span.from, to: span.to < today ? span.to : today }
  let key = stretchOf(today, span.unit)
  for (let n = 1; n < span.last; n++) key = stretchOf(addDays(firstOf(key, span.unit), -1), span.unit)
  return { from: firstOf(key, span.unit), to: today }
}
const MOST = 20_000
export function stepsOf(days: { from: string; to: string }, by: TimeStep, today: string, /** Said by hand: its first and last stretch are cut where it says. */ exact: boolean): Step[] {
  const out: Step[] = []
  if (!days.from || days.from > days.to) return out
  for (let key = stretchOf(days.from, by); firstOf(key, by) <= days.to && out.length < MOST; key = nextOf(key, by)) {
    const from = firstOf(key, by), to = lastOf(key, by)
    out.push({ key, from: exact && from < days.from ? days.from : from, to: exact && to > days.to ? days.to : to, ...(to >= today && from <= today ? { going: true as const } : {}) })
  }
  return out
}
/** The same number of days, just before. */
export const before = (d: { from: string; to: string }): { from: string; to: string } => { const n = dayNumber(d.to) - dayNumber(d.from) + 1; return { from: addDays(d.from, -n), to: addDays(d.from, -1) } }
