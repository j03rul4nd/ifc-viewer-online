// How a day, a week and a piece are said here.

import { dateOf, type Day } from '../../../../lib/workspace/build/days'
import { OPEN_END, type Piece } from '../../../../lib/workspace/build/pieces'
import type { BuildFile } from '../../../../lib/workspace/build/types'
import { noun, shortName } from '../round/review/say'

const made = new Map<string, Intl.DateTimeFormat>()
const fmt = (lang: string, o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => { const k = `${lang}${JSON.stringify(o)}`; let f = made.get(k); if (!f) made.set(k, f = new Intl.DateTimeFormat(lang, { ...o, timeZone: 'UTC' })); return f }
/** `names`: there are no days, only an order, and these are its steps. */
export type Names = readonly string[] | undefined
export const longDay = (d: Day, lang: string, names?: Names): string => (names ? names[Math.max(0, Math.min(names.length - 1, d))] ?? '' : fmt(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(dateOf(d)))
export const weekDay = (d: Day, lang: string): string => fmt(lang, { weekday: 'long' }).format(dateOf(d))
export const shortDay = (d: Day, lang: string, names?: Names): string => (names ? longDay(d, lang, names) : fmt(lang, { day: 'numeric', month: 'short', year: 'numeric' }).format(dateOf(d)))
export const monthOf = (d: Day, lang: string, year: boolean): string => fmt(lang, year ? { month: 'short', year: 'numeric' } : { month: 'short' }).format(dateOf(d))
/** "4–10 ene 2027". Not every browser joins them. */
const rangeOf = (a: Day, b: Day, lang: string): string => { const f = fmt(lang, { day: 'numeric', month: 'short', year: 'numeric' }) as Intl.DateTimeFormat & { formatRange?: (a: Date, b: Date) => string }; return f.formatRange?.(dateOf(a), dateOf(b)) ?? `${shortDay(a, lang)} – ${shortDay(b, lang)}` }
export const spanText = (a: Day, b: Day, lang: string, names?: Names): string => (a === b ? shortDay(a, lang, names) : b >= OPEN_END ? `${shortDay(a, lang, names)} –` : names ? `${shortDay(a, lang, names)} – ${shortDay(b, lang, names)}` : rangeOf(a, b, lang))
export const nameOf = (f: BuildFile, t: number, lang: string): string => shortName(f.things[t].n) || noun(lang, [f.things[t].c], 1)
export const kindOf = (f: BuildFile, t: number, lang: string): string => [noun(lang, [f.things[t].c], 1), f.things[t].at].filter(Boolean).join(' · ')
export const firstOf = (p: Piece): Day => (p.b0 >= 0 ? p.b0 : p.d0)
