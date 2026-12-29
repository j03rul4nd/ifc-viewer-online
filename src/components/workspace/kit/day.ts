// A day as somebody writes it in a field: "tomorrow", "fri", "12/1", in their
// language. It is the reader of the line of tasks, and here the whole field has
// to be the day: there is no title for what is left.

import { flat, reader } from '../../../lib/workspace/suggest/when'
import { PACKS } from '../../../lib/workspace/suggest/say'

/** The day as `2026-12-28`, or nothing when it cannot be read or could be two. */
export function readDay(text: string, locale: string, today: string): string | null {
  let s = text.trim(); const lang = locale.slice(0, 2)
  // In the United States the month goes first. The words of a sentence are read as in England.
  if (locale === 'en-US') s = s.replace(/^(\d{1,2})\/(\d{1,2})(?=\/|$)/, '$2/$1')
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Number.isNaN(Date.parse(s)) ? null : s
  for (const l of PACKS[lang] && lang !== 'en' ? [lang, 'en'] : ['en']) {
    // "12.1." needs its last dot, and "fri." does not.
    for (const x of [s, s.replace(/\.$/, '')]) {
      const hit = reader(x, l, today)(0)
      if (hit?.kind === 'day' && hit.days && !hit.days.from && hit.to >= flat(x).length) return hit.days.day
    }
  }
  return null
}
