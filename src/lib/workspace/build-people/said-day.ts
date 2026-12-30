// "Before Friday", said over the 17 of March, is the Friday of that week, and not
// the one of today. "Tomorrow" is still tomorrow, and "3 May" is the 3 of May:
// only the names of the days of the week are counted from the day in sight. Pure.

import type { Understood } from '../suggest/understand'

const DAY = 86_400_000
const dayIn = (u: Understood): string => u.parts.find((p): p is Extract<typeof p, { kind: 'day' }> => p.kind === 'day')?.day ?? ''
/** `read`: what the line says, read as if today were that day. `day`: the one in sight, that is after today. */
export function readOnDay(read: (now?: Date) => Understood, day: string): Understood {
  const now = read(); if (!dayIn(now)) return now
  // At noon, so that no change of the clock takes it to another day.
  const from = Date.parse(`${day}T12:00:00`), at = (n: number): string => dayIn(read(new Date(from + n * DAY))), here = read(new Date(from)), a = Date.parse(dayIn(here)), after = (n: number): number => Math.round((Date.parse(at(n)) - a) / DAY)
  return a && after(1) !== 1 && after(7) === 7 ? here : now
}
