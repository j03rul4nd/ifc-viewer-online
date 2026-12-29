// Dates as people say them: "today", "in 2 days", "12 Nov". Intl does the
// wording in each language, so there is nothing to translate.

import { localDay } from '../../lib/workspace/work/model'
import { wsLocale } from './i18n'

/** Making one of these is slow, and a long list asks for hundreds. */
const made = new Map<string, Intl.DateTimeFormat | Intl.RelativeTimeFormat>()
const keep = <T extends Intl.DateTimeFormat | Intl.RelativeTimeFormat>(key: string, make: () => T): T => { const had = made.get(key); if (had) return had as T; const f = make(); made.set(key, f); return f }
const asDate = (d: string) => new Date(d.length === 10 ? `${d}T00:00:00` : d)

export function daysFromToday(d: string, now = new Date()): number {
  return Math.round((asDate(localDay(asDate(d))).getTime() - asDate(localDay(now)).getTime()) / 86_400_000)
}

export function dayText(d: string, now = new Date()): string {
  const date = asDate(d)
  if (Number.isNaN(date.getTime())) return d
  const n = daysFromToday(d, now)
  if (Math.abs(n) <= 6) return keep(`near ${wsLocale()}`, () => new Intl.RelativeTimeFormat(wsLocale(), { numeric: 'auto' })).format(n, 'day')
  const year = date.getFullYear() !== now.getFullYear()
  return keep(`day ${year} ${wsLocale()}`, () => new Intl.DateTimeFormat(wsLocale(), { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) })).format(date)
}

/** A day that is coming: "tomorrow", and from then on its name and its number, "Thu, 31 Dec". "In 5 days" has to be counted. */
export function dueText(d: string, now = new Date()): string {
  const n = daysFromToday(d, now)
  return n > 1 && n <= 6 ? keep(`due ${wsLocale()}`, () => new Intl.DateTimeFormat(wsLocale(), { weekday: 'short', day: 'numeric', month: 'short' })).format(asDate(d)) : dayText(d, now)
}

/** The same, with the name of the day however far it is: who puts work on a day wants to see that it is a Saturday. */
export function namedDay(d: string, now = new Date()): string {
  const n = daysFromToday(d, now), date = asDate(d), year = date.getFullYear() !== now.getFullYear()
  return Math.abs(n) <= 6 || Number.isNaN(date.getTime()) ? dueText(d, now) : keep(`named ${year} ${wsLocale()}`, () => new Intl.DateTimeFormat(wsLocale(), { weekday: 'short', day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) })).format(date)
}

/** A date in a table or a list: "16 Nov 2026", in the reader's language. Text that is not a date stays as it is. */
export const shortDay = (d: string): string => {
  const date = asDate(d)
  return Number.isNaN(date.getTime()) ? d : new Intl.DateTimeFormat(wsLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

/** The same with its hour: two things of one day are told apart by it. A day alone has none. */
export const shortMoment = (d: string): string => {
  const date = asDate(d)
  return d.length === 10 || Number.isNaN(date.getTime()) ? shortDay(d) : `${shortDay(d)}, ${keep(`hour ${wsLocale()}`, () => new Intl.DateTimeFormat(wsLocale(), { hour: '2-digit', minute: '2-digit' })).format(date)}`
}

/** "10:42". Two things of the same name on the same day are told apart by it. */
export const hourOf = (d: string): string => { const date = asDate(d); return Number.isNaN(date.getTime()) ? '' : keep(`hour ${wsLocale()}`, () => new Intl.DateTimeFormat(wsLocale(), { hour: '2-digit', minute: '2-digit' })).format(date) }

/** A day in something that is pasted and read another day, where "tomorrow" would be wrong: "Thursday, 31 December". */
export const fullDay = (d: string): string => { const date = asDate(d); return Number.isNaN(date.getTime()) ? d : new Intl.DateTimeFormat(wsLocale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(date) }

export const longDay = (d: string | Date): string => new Intl.DateTimeFormat(wsLocale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(typeof d === 'string' ? asDate(d) : d)
