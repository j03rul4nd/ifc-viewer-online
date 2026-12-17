// Dates as people say them: "today", "in 2 days", "12 Nov". Intl does the
// wording in each language, so there is nothing to translate.

import { localDay } from '../../lib/workspace/work/model'
import { wsLocale } from './i18n'

const asDate = (d: string) => new Date(d.length === 10 ? `${d}T00:00:00` : d)

export function daysFromToday(d: string, now = new Date()): number {
  return Math.round((asDate(localDay(asDate(d))).getTime() - asDate(localDay(now)).getTime()) / 86_400_000)
}

export function dayText(d: string, now = new Date()): string {
  const date = asDate(d)
  if (Number.isNaN(date.getTime())) return d
  const n = daysFromToday(d, now)
  if (Math.abs(n) <= 6) return new Intl.RelativeTimeFormat(wsLocale(), { numeric: 'auto' }).format(n, 'day')
  return new Intl.DateTimeFormat(wsLocale(), { day: 'numeric', month: 'short', ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) }).format(date)
}

/** A date in a table or a list: "16 Nov 2026", in the reader's language. Text that is not a date stays as it is. */
export const shortDay = (d: string): string => {
  const date = asDate(d)
  return Number.isNaN(date.getTime()) ? d : new Intl.DateTimeFormat(wsLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

export const longDay = (d: string | Date): string => new Intl.DateTimeFormat(wsLocale(), { day: 'numeric', month: 'long', year: 'numeric' }).format(typeof d === 'string' ? asDate(d) : d)
