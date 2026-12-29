// The team in a text to paste: how each project is and what each person has,
// by its name and its day, for whoever does not open this. Counts alone made
// people ask again.

import type { At } from './strings'
import { hoursText } from '../../hours/data'
import type { useH } from '../../hours/strings'
import { fullDay } from '../../dates'
import { many } from '../round/strings'
import { counts, isLate, isOpen, type Entry } from '../../../../lib/workspace/work/work-all'

const FEW = 6
export interface Around { a: At; h: ReturnType<typeof useH>; lang: string; today: string; /** The option an entry is of, in words. */ option?: (e: Entry) => string; /** Who, in the order of the page, and what else is known of each one. */ who: ReadonlyArray<{ id: string; name: string; more: readonly string[] }> }

const byDay = (today: string) => (x: Entry, y: Entry): number => Number(isLate(y, today)) - Number(isLate(x, today)) || (x.due || '9').localeCompare(y.due || '9')
const open = ({ a, lang }: Around, n: number): string => many(a('{{n}} open/{{n}} open'), n, lang), late = ({ a, lang }: Around, n: number): string => many(a('{{n}} is late/{{n}} are late'), n, lang)

export function teamText(entries: readonly Entry[], at: Around): string[] {
  const { a, h, today, who } = at, l = entries.filter((e) => isOpen(e) && counts(e)), aside = entries.filter((e) => isOpen(e) && !!e.aside), out: string[] = []
  const count = (x: readonly Entry[]): string => { const n = x.filter((e) => isLate(e, today)).length; return [open(at, x.length), ...(n ? [late(at, n)] : [])].join(', ') }
  const projects = new Map<string, Entry[]>(); for (const e of l) if (e.project) projects.set(e.project, [...(projects.get(e.project) ?? []), e])
  for (const [name, x] of [...projects].sort(([p], [q]) => p.localeCompare(q))) { const last = x.reduce((m, e) => (e.due > m ? e.due : m), ''); out.push(`${name}: ${count(x)}. ${last ? a('The last day written: {{day}}.', { day: fullDay(last) }) : a('No day is written.')}`) }
  for (const p of who) {
    const own = l.filter((e) => e.who.includes(p.id)).sort(byDay(today)), hours = own.reduce((n, e) => n + (e.hours || 0), 0)
    const theirs = aside.filter((e) => e.who.includes(p.id)).sort(byDay(today))
    if (!own.length && !theirs.length && !p.more.length) continue
    // Of a thing that two people have, the hours are of both: it is not known whose.
    if (out.length) out.push('')
    out.push(`${p.name}: ${[count(own), ...(hours && own.every((e) => !e.hours || e.who.length === 1) ? [a('{{h}} planned', { h: hoursText(h, hours) }), ...(own.some((e) => !e.hours) ? [a('{{n}} with no hours written', { n: own.filter((e) => !e.hours).length })] : [])] : []), ...p.more].join(', ')}`)
    for (const e of own.slice(0, FEW)) out.push(`- ${e.title}${e.project ? ` (${e.project})` : ''}${e.due ? `: ${fullDay(e.due)}${isLate(e, today) ? `, ${a('late')}` : ''}` : ''}`)
    if (own.length > FEW) out.push(`- ${a('and {{n}} more', { n: own.length - FEW })}`)
    if (theirs.length) out.push(`${a('Of options that do not count')}: ${theirs.length}`, ...theirs.slice(0, FEW).map((e) => `- ${e.title}${at.option?.(e) ? ` · ${at.option(e)}` : ''}`), ...(theirs.length > FEW ? [`- ${a('and {{n}} more', { n: theirs.length - FEW })}`] : []))
  }
  return out
}
