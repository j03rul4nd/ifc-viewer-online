// What can be asked, and a question as text: it goes in an address, it is kept
// with a name, and a colleague opens the same one. What does not fit together is
// not a question, so it is not offered either.

import { isDay } from '../hours/period'
import { ASK_VERSION, isTime, type Ask, type By, type Dim, type Form, type Span, type Subject, type TimeStep, type Where } from './types'

const TIME: readonly TimeStep[] = ['day', 'week', 'month']
interface Can { by: readonly By[]; split: readonly Dim[]; /** How it is asked when nobody says how. */ usual: By }
const WHO: readonly Dim[] = ['project', 'person', 'company', 'label']
const moves = (dims: readonly Dim[], version: readonly By[], now: readonly Dim[]): Record<string, Can> => ({
  open: { by: [...TIME, ...version, ...dims, ...now], split: dims, usual: 'week' },
  opened: { by: [...TIME, ...version, ...dims], split: dims, usual: 'week' },
  closed: { by: [...TIME, ...version, ...dims], split: dims, usual: 'week' },
  took: { by: ['month', ...dims, 'all'], split: [], usual: 'month' },
  done: { by: ['month', ...dims, 'all'], split: [], usual: dims[0] },
})
/** Everything that can be asked. By its subject and what of it. */
export const CAN: Partial<Record<Subject, Record<string, Can>>> = {
  issues: moves(['project', 'discipline', 'person', 'company', 'label'], ['version'], ['state']),
  tasks: { ...moves(WHO, [], ['state']), late: { by: [...WHO], split: [], usual: 'project' } },
  hours: { booked: { by: [...TIME, 'project', 'person', 'company', 'fate', 'label'], split: ['project', 'person', 'company', 'fate'], usual: 'week' } },
  versions: {
    came: { by: [...TIME, 'project', 'discipline'], split: ['project', 'discipline'], usual: 'month' },
    score: { by: ['version'], split: [], usual: 'version' },
    problems: { by: ['version'], split: [], usual: 'version' },
    pieces: { by: ['version'], split: ['kind'], usual: 'version' },
  },
  clashes: { open: { by: ['version'], split: [], usual: 'version' } },
  pieces: { volume: { by: ['version'], split: ['kind'], usual: 'version' }, built: { by: [...TIME, 'project'], split: ['project'], usual: 'week' }, planned: { by: [...TIME], split: ['project'], usual: 'week' } },
  photos: { taken: { by: [...TIME, 'project', 'person'], split: ['project', 'person'], usual: 'week' } },
  papers: { came: { by: [...TIME, 'project', 'person'], split: ['project', 'person'], usual: 'week' } },
}
/** What a thing of each sort is of: being asked about something else, there would be none. */
const OF: Partial<Record<Subject, readonly Dim[]>> = {
  issues: ['project', 'discipline', 'stream', 'state', 'label', 'person', 'company'], tasks: ['project', 'state', 'label', 'person', 'company'],
  hours: ['project', 'label', 'person', 'company', 'fate'], versions: ['project', 'discipline', 'stream', 'kind'],
  clashes: ['project', 'discipline', 'stream'], pieces: ['project', 'stream', 'kind'], photos: ['project', 'person'], papers: ['project', 'person'],
}
export const canOf = (of: Subject, what: string): Can | undefined => CAN[of]?.[what]
export const DIMS: readonly Dim[] = ['project', 'discipline', 'stream', 'state', 'label', 'person', 'company', 'fate', 'kind', 'floor']
const FORMS: readonly Form[] = ['line', 'columns', 'bars', 'small']
export const ask = (of: Subject, what: string, by: By, o: Partial<Omit<Ask, 'v' | 'of' | 'what' | 'by'>> = {}): Ask => ({ v: ASK_VERSION, of, what, by, where: {}, span: 'all', ...o })

/** The same question, mended: what does not go with the rest is taken off. Null: it is no question of ours. */
export function mend(a: Ask): Ask | null {
  const can = canOf(a.of, a.what); if (!can) return null
  if (Object.keys(a.where).some((d) => !OF[a.of]!.includes(d as Dim))) return mend({ ...a, where: Object.fromEntries(Object.entries(a.where).filter(([d]) => OF[a.of]!.includes(d as Dim))) })
  const by = can.by.includes(a.by) ? a.by : can.usual, split = a.split && can.split.includes(a.split) && a.split !== by ? a.split : undefined
  // The versions are of one line: without it, nobody knows which ones.
  if (by === 'version' && !a.where.stream?.length) { const other = can.by.find((x) => x !== 'version'); if (!other) return null; return mend({ ...a, by: other }) }
  const { split: _, ...rest } = a
  return { ...rest, by, ...(split ? { split } : {}) }
}

const spanText = (s: Span): Array<[string, string]> => (s === 'all' ? [] : 'last' in s ? [['last', `${s.last}${s.unit[0]}`]] : [['from', s.from], ['to', s.to]])
function readSpan(q: URLSearchParams): Span {
  const m = /^(\d{1,3})([dwm])$/.exec(q.get('last') ?? ''); if (m && Number(m[1]) > 0) return { last: Number(m[1]), unit: m[2] === 'd' ? 'day' : m[2] === 'w' ? 'week' : 'month' }
  const from = q.get('from'), to = q.get('to')
  return isDay(from) && (to === null || isDay(to)) && (to === null || to >= from) ? { from, to: to ?? '9999-12-31' } : 'all'
}
/** "issues.open.week.discipline", and the rest as parameters. */
export function askParams(a: Ask): URLSearchParams {
  const q = new URLSearchParams(); q.set('ask', [a.of, a.what, a.by, ...(a.split ? [a.split] : [])].join('.'))
  for (const d of DIMS) for (const v of a.where[d] ?? []) q.append(d, v)
  for (const [k, v] of spanText(a.span)) if (v !== '9999-12-31') q.set(k, v)
  if (a.form) q.set('form', a.form)
  return q
}
export function readAsk(q: URLSearchParams): Ask | null {
  const [of, what, by, split] = (q.get('ask') ?? '').split('.'), where: Where = {}, form = q.get('form') as Form
  if (!canOf(of as Subject, what)) return null
  for (const d of DIMS) { const l = q.getAll(d); if (l.length) where[d] = l.slice(0, 200) }
  return mend({ v: ASK_VERSION, of: of as Subject, what, by: by as By, ...(split ? { split: split as Dim } : {}), where, span: readSpan(q), ...(FORMS.includes(form) ? { form } : {}) })
}
/** For a test and for what is kept: "issues.open.week?project=h". */
export const textOf = (a: Ask): string => { const q = askParams(a), head = q.get('ask')!; q.delete('ask'); const s = q.toString(); return s ? `${head}?${s}` : head }
export const askOf = (text: string): Ask | null => { const [head, rest = ''] = text.split('?'), q = new URLSearchParams(rest); q.set('ask', head); return readAsk(q) }
export { isTime }
