// Which days are counted, and how hours are written and read. Pure. Days are
// text (yyyy-mm-dd): nothing here has an hour, so no clock moves it.

import { addDays } from '../work/work-all'
import { DAY, inSteps, weekOf } from './book'

export interface Span { from: string; to: string }
export type Preset = 'week' | 'last-week' | 'month' | 'last-month' | 'between'
export const PRESETS: readonly Preset[] = ['week', 'last-week', 'month', 'last-month', 'between']
export const isDay = (v: string | null | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && addDays(v, 0) === v

export const weekDays = (day: string): string[] => { const m = weekOf(day); return Array.from({ length: 7 }, (_, n) => addDays(m, n)) }
const monthOf = (day: string): Span => { const from = `${day.slice(0, 7)}-01`; return { from, to: addDays(`${addDays(from, 31).slice(0, 7)}-01`, -1) } }
export function spanOf(p: Exclude<Preset, 'between'>, today: string): Span {
  if (p === 'week' || p === 'last-week') { const from = weekOf(p === 'week' ? today : addDays(today, -7)); return { from, to: addDays(from, 6) } }
  const m = monthOf(today); return p === 'month' ? m : monthOf(addDays(m.from, -1))
}
/** Two days in the wrong order are the same two days. */
export const between = (a: string, b: string): Span => (a <= b ? { from: a, to: b } : { from: b, to: a })
export const within = (day: string, s: Span): boolean => day >= s.from && day <= s.to

export type ReadHours = { ok: true; hours: number } | { ok: false; why: 'form' | 'step' | 'day' }
/** "1,5", "1.5", "1:30", "1h30", "2 h" or nothing. What is not in quarters is said, and not rounded. */
export function readHours(text: string): ReadHours {
  const t = text.normalize('NFKC').trim().toLowerCase()
  if (!t) return { ok: true, hours: 0 }
  const clock = /^(\d{1,3})\s*(?::|h)\s*(\d{2})(?:\s*m(?:in)?)?$/.exec(t), plain = /^(\d{1,3}(?:[.,]\d+)?|[.,]\d+)\s*h?$/.exec(t)
  if (clock && Number(clock[2]) > 59) return { ok: false, why: 'form' }
  const hours = clock ? Number(clock[1]) + Number(clock[2]) / 60 : plain ? Number(plain[1].replace(',', '.')) : NaN
  return Number.isNaN(hours) ? { ok: false, why: 'form' } : hours > DAY ? { ok: false, why: 'day' } : inSteps(hours) ? { ok: true, hours } : { ok: false, why: 'step' }
}
