// What one person has for each day of this week and the next, by the day that it
// is for. At the weekend this week is over, and they are the two that come. What is late is in none of them, and what has no day is said apart.
// Days without work of anybody (a weekend) are there only if they have something.

import { addDays, dayNumber, type Entry } from './work-all'

export interface DayLoad { day: string; list: Entry[]; week: 0 | 1 }
/** Monday is 0. The first day of 1970 was a Thursday. */
const weekdayOf = (day: string): number => (dayNumber(day) + 3) % 7
export function daysOf(open: readonly Entry[], today: string): DayLoad[] {
  const at = weekdayOf(today), over = at > 4 && !open.some((e) => e.due >= today && e.due < addDays(today, 7 - at)), from = addDays(today, over ? 7 - at : -at), out: DayLoad[] = []
  for (let i = 0; i < 14; i++) {
    const day = addDays(from, i), list = day < today ? [] : open.filter((e) => e.due === day)
    if (i % 7 < 5 || list.length || day === today) out.push({ day, list, week: i < 7 ? 0 : 1 })
  }
  return out
}
