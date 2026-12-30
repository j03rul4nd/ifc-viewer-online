// The large view in its address: the question, what is put beside it, the
// stretch, the point that was left fixed. A link opens the same to somebody else.

import { askOf, askParams, DIMS, mend, readAsk, textOf } from './ask'
import { addDays, daysOf } from './steps'
import type { Ask, Span } from './types'

/** Beside the first one. 'before': the same, in the stretch just before. */
export type Beside = 'before' | Ask
/** With the first one, four. */
export const MOST_BESIDE = 3
export interface FigurePlace {
  ask: Ask | null
  beside: Beside[]
  /** Lined up by the days since each one began, and not by the calendar. */
  start: boolean
  /** In one drawing, where the unit is the same. */
  together: boolean
  /** "step~series" or "step~series~which of them". */
  at: string
  /** With no question: whose are the ones that are offered. */
  project: string
}
const OURS = ['ask', ...DIMS, 'last', 'from', 'to', 'form', 'with', 'line', 'as', 'at']
export function readFigure(search: string): FigurePlace {
  const q = new URLSearchParams(search), ask = readAsk(q)
  const beside = q.getAll('with').flatMap((x): Beside[] => { if (x === 'before') return [x]; const a = askOf(x); return a ? [a] : [] }).slice(0, MOST_BESIDE)
  return { ask, beside: ask ? beside : [], start: q.get('line') === 'start', together: q.get('as') === 'one', at: q.get('at') ?? '', project: ask ? '' : q.get('project') ?? '' }
}
/** What is not of the graphs in the address is left as it is. */
export function writeFigure(p: Partial<FigurePlace>, search = ''): string {
  const was = readFigure(search), next = { ...was, ...p }, q = new URLSearchParams(search)
  for (const k of OURS) q.delete(k)
  if (next.ask) {
    for (const [k, v] of askParams(next.ask)) q.append(k, v)
    // The stretch is one for all: it is said once.
    for (const b of next.beside) q.append('with', b === 'before' ? b : textOf({ ...b, span: 'all', form: undefined }))
    if (next.start && next.beside.length) q.set('line', 'start')
    if (next.together && next.beside.length) q.set('as', 'one')
    if (next.at) q.set('at', next.at)
  } else if (next.project) q.set('project', next.project)
  const s = q.toString(); return `work/figures${s ? `?${s}` : ''}`
}
/** The stretch just before: as many whole weeks or months as it was asked for, or as many days. */
export function spanBefore(span: Span, today: string): Span | null {
  if (span === 'all') return null
  const d = daysOf(span, '', today)
  if ('last' in span) return { from: daysOf({ ...span, last: span.last * 2 }, '', today).from, to: addDays(d.from, -1) }
  const n = Math.round((Date.parse(d.to) - Date.parse(d.from)) / 86_400_000) + 1; return { from: addDays(d.from, -n), to: addDays(d.from, -1) }
}
/** All that is asked, the first one first, with one stretch for all. */
export function asked(p: Pick<FigurePlace, 'ask' | 'beside' | 'start'>, today: string): Ask[] {
  if (!p.ask) return []
  const span: Span = p.start && p.beside.length ? 'all' : p.ask.span
  return [{ ...p.ask, span }, ...p.beside.flatMap((b): Ask[] => { if (b === 'before') { const s = spanBefore(p.ask!.span, today); return s && !p.start ? [{ ...p.ask!, span: s }] : [] } const a = mend({ ...b, by: p.ask!.by, span }); return a ? [a] : [] })]
}
