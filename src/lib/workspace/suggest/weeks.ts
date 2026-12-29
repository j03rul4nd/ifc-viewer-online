// ─── Weeks, by their number and the one after next ───────────────────────────
// On a German site a week is called by its number: "KW 2". It is the week of
// ISO 8601: it begins on monday, and the first one has the 4 of January.
// Patterns are of the flat text of ./when.ts; <D> is the number, <W> a weekday.

import { addDays, dayNumber } from '../work/work-all'

export interface Weeks { /** "Week 2", with what goes before it. */ n: string; /** Between the weekday and that. */ of: string; /** The week after next, where there is a word for it. */ after: string }
export const WEEKS: Record<string, Weeks> = {
  es: { n: 'semana (?:n\\.?º? ?|numero )?<D>(?! ?h)', of: ',? (?:de (?:la )?)?', after: '' },
  ca: { n: 'setmana (?:n\\.?º? ?|numero )?<D>(?! ?h)', of: ',? (?:de (?:la )?)?', after: '' },
  en: { n: '(?:week|wk|cw|kw) ?<D>(?! ?h)', of: ',? (?:of |in )?', after: '(?:the )?week after next' },
  fr: { n: '(?:semaine|sem\\.?) (?:n\\.?[o°]? ?)?<D>(?! ?h)', of: ',? (?:de (?:la )?|en )?', after: '' },
  de: { n: '(?:kw|kalenderwoche|woche) ?<D>(?! ?(?:h|st))', of: ',? (?:(?:in|der|in der) )?', after: '(?:in der |bis )?(?:uber|ueber)nachste[rn]? woche' },
  it: { n: 'settimana (?:n\\.?º? ?|numero )?<D>(?! ?(?:h|or))', of: ',? (?:della )?', after: '' },
  pt: { n: 'semana (?:n\\.?º? ?|numero )?<D>(?! ?h)', of: ',? (?:da )?', after: '' },
  ja: { n: '第<D>週', of: 'の?', after: '再来週' },
  zh: { n: '第<D>周', of: '的?', after: '下下个?(?:周|星期)' },
  th: { n: 'สัปดาห์ที่ ?<D>', of: ' ?', after: '' },
}

const mondayOf = (day: string): string => addDays(day, -((dayNumber(day) + 3) % 7))
/** The monday of that week of that year; '' when the year has no such week. */
export function weekStart(n: number, year: number): string {
  if (n < 1 || n > 53) return ''
  const at = addDays(mondayOf(`${year}-01-04`), (n - 1) * 7)
  return n < 53 || addDays(at, 3).startsWith(String(year)) ? at : ''
}
/** "Week 2" said in December is of January; said two weeks later it is the one that has just gone. */
export function weekFrom(n: number, today: string): string {
  const y = Number(today.slice(0, 4)), from = addDays(today, -60)
  for (const x of [y - 1, y, y + 1]) { const at = weekStart(n, x); if (at && addDays(at, 6) >= from) return at }
  return ''
}
