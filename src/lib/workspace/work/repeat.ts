// ─── What comes back ─────────────────────────────────────────────────────────
// A task said to be of every week is one task at a time: when it is finished the
// next one is written, with its day. Pure.

import type { Every } from './extra'
import { addDays } from './work-all'

const weekday = (day: string): number => new Date(`${day}T12:00:00Z`).getUTCDay()
/** The same day of the next month, or its last one when it has fewer. */
function monthOn(day: string): string {
  const [y, m, d] = day.split('-').map(Number), last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10)
}
/** The first turn after its day that is still to come. Of every day: the ones of the weekend are not, unless it was of a weekend. */
export function nextTurn(due: string, every: Every, today: string): string {
  const free = every === 'day' && ![0, 6].includes(weekday(due || today))
  let at = due || today
  do { at = every === 'month' ? monthOn(at) : addDays(at, every === 'week' ? 7 : every === '2weeks' ? 14 : 1) } while (at <= today || (free && [0, 6].includes(weekday(at))))
  return at
}
