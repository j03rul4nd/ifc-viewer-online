// ─── Whole days ───────────────────────────────────────────────────────────────
// A day is a number: how many since 1 January 1970, counted on the calendar and
// not on a clock. No time zone moves it: neither the one of the file nor the one
// of the computer. docs/BUILD_TIMELINE.md, "How it is counted".

const DAY = 86_400_000
export type Day = number
/** Null when there is no such day (31 of February). */
export function dayOf(y: number, m: number, d: number): Day | null {
  const t = Date.UTC(y, m - 1, d), x = new Date(t)
  return y >= 1900 && y <= 2200 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? t / DAY : null
}
/** The first ten characters of a date of the file: `2026-11-23T08:00:00+08:00` is the 23. */
export function isoDay(s: string): Day | null {
  const m = /^\s*(\d{4})-?(\d\d)-?(\d\d)(?!\d)/.exec(s)
  return m ? dayOf(Number(m[1]), Number(m[2]), Number(m[3])) : null
}
export const isoOf = (d: Day): string => new Date(d * DAY).toISOString().slice(0, 10)
/** For Intl, always with `timeZone: 'UTC'`. */
export const dateOf = (d: Day): Date => new Date(d * DAY)
export const todayDay = (now = new Date()): Day => dayOf(now.getFullYear(), now.getMonth() + 1, now.getDate())!
/** The Monday of its week. */
export const weekOf = (d: Day): Day => d - ((((d + 3) % 7) + 7) % 7)

/** Whole days of a duration of the file (`P7DT0H0M`, `P2W`): null when it is not of whole days, or is not read. */
export function wholeDays(s: string): number | null {
  const m = /^P(?:(\d+)W)?(?:(\d+(?:\.0+)?)D)?(?:T(?:0+(?:\.0+)?H)?(?:0+(?:\.0+)?M)?(?:0+(?:\.0+)?S)?)?$/.exec(s.trim())
  if (!m || (!m[1] && !m[2])) return null
  return Number(m[1] ?? 0) * 7 + Number(m[2] ?? 0)
}
const MIDNIGHT = /^\s*\d{4}-?\d\d-?\d\dT00:?00(:?00(\.0+)?)?(Z|[+-]\d\d:?\d\d)?\s*$/
/** An end at midnight whose duration comes out exact is the end of the day before. */
export function lastDay(start: string, end: string, duration: string): Day | null {
  const e = isoDay(end); if (e === null || !MIDNIGHT.test(end)) return e
  const s = isoDay(start), n = wholeDays(duration)
  return s !== null && n !== null && n > 0 && e - s === n && MIDNIGHT.test(start) ? e - 1 : e
}
