// What was understood, in one line that says exactly what will happen, and what
// was not, with the nearest that can be done. Pure but for the words.

import { begin } from '../../../lib/workspace/acts/say-it'
import { tagOf } from '../../../lib/workspace/share/number'
import type { Option, Reading } from '../../../lib/workspace/acts/read'
import type { World } from '../../../lib/workspace/acts/types'
import { issueIn, isOpen, type Entry } from '../../../lib/workspace/work/work-all'
import { pathOf } from '../../../lib/workspace/acts/pick'
import { daysFromToday, fullDay } from '../dates'
import { kindText } from '../sections/all-work/pick'
import type { At } from '../sections/all-work/strings'
import { stepText } from '../theirs/use'
import type { SearchItem } from '../search/items'
import type { Yt } from './strings'

export interface Words { y: Yt; a: At; lang: string }
/** The day whole, with its name: whoever reads it sees at once if it is another one. */
export const whichDay = (d: string): string => (daysFromToday(d) > 90 ? `${fullDay(d)}, ${d.slice(0, 4)}` : fullDay(d))
export const numbered = (e: Entry): string => `${e.n ? `${tagOf(e)}` : ''}${e.title}`
const several = (l: readonly Entry[]): string => l.map(numbered).join(' · ')
const list = (l: string[], n = 3): string => l.slice(0, n).join(' · ') + (l.length > n ? ` +${l.length - n}` : '')
/** What tells one from another that is called the same. */
export const about = (e: Entry, w: World, { a }: Words): string => [kindText(a, e.kind), e.project, e.who.map(w.name).join(', '), isOpen(e) ? '' : stepText(a, e)].filter(Boolean).join(' · ')
const signOf = (e: Entry): 'task' | 'issue' => (issueIn(e) ? 'issue' : 'task')
const item = (key: string, label: string, target: SearchItem['target'], hint?: string): SearchItem => ({ key: `act:${key}`, kind: 'act', label, target, ...(hint ? { hint } : {}) })
export const opens = (e: Entry, w: World, x: Words): SearchItem => ({ ...item(`open:${e.key}`, x.y('Open {{what}}', { what: numbered(e) }), { type: 'path', path: pathOf(e) }, about(e, w, x)), sign: signOf(e) })

/** The line of what will be done. */
export function lineOf(r: Extract<Reading, { is: 'do' }>, w: World, { y }: Words): string {
  const c = r.change ?? {}, what = several(r.things), who = (c.who ?? []).map(w.name).join(', ')
  switch (r.act) {
    case 'finish': return y('Mark as done: {{what}}', { what })
    case 'reopen': return y('Open again: {{what}}', { what })
    case 'give': return [y('Give to {{who}}: {{what}}', { who, what }), c.due && y('for {{day}}', { day: whichDay(c.due) })].filter(Boolean).join(' · ')
    case 'set_day': return y('Move to {{day}}: {{what}}', { day: whichDay(c.due ?? ''), what })
    case 'label': return y('Put the label “{{label}}”: {{what}}', { label: c.labels?.join(', '), what })
    case 'change': return y('Mark as urgent: {{what}}', { what })
    case 'comment': return y('Write in the conversation of {{what}}: “{{text}}”', { what, text: c.text })
    default: return r.input.kind === 'issue' ? y('New issue: “{{title}}”', { title: c.title }) : r.input.kind === 'question' ? y('New question: “{{title}}”', { title: c.title }) : y('New task: “{{title}}”', { title: c.title })
  }
}
/** What else is true of it: who had it, its other day, and what moves with it. */
export function underLine(r: Extract<Reading, { is: 'do' }>, w: World, x: Words): string {
  const { y } = x, c = r.change ?? {}, [e] = r.things, one = r.things.length === 1
  if (r.act === 'make') return [c.who?.length && y('for {{who}}', { who: c.who.map(w.name).join(', ') }), c.start && c.start !== c.due && y('from {{day}}', { day: whichDay(c.start) }), c.due && y('for {{day}}', { day: whichDay(c.due) }), !!c.hours && y('{{n}} h', { n: c.hours }), c.every && y('it comes back'), c.high && y('urgent'), c.labels?.map((l) => `#${l}`).join(' '), c.projectId && y('in {{project}}', { project: w.projects.find((p) => p.id === c.projectId)?.name })].filter(Boolean).join(' · ')
  const now = !one ? '' : [r.act === 'give' && e.who.length > 0 && y('now {{who}} has it', { who: e.who.map(w.name).join(', ') }), c.due !== undefined && !!e.due && e.due !== c.due && y('it was for {{day}}', { day: whichDay(e.due) })].filter(Boolean).join(' · ')
  const behind = r.also.length ? y('Moves behind it: {{names}}', { names: list(r.also.map((m) => `${numbered(m.e)} (${whichDay(m.day)})`)) }) : ''
  return [one ? [kindTextOf(e, x), e.project, r.act !== 'reopen' && !isOpen(e) && stepText(x.a, e)].filter(Boolean).join(' · ') : '', now, r.act === 'finish' && r.things.some((t) => t.every) && y('it comes back'), behind].filter(Boolean).join(' · ')
}
const kindTextOf = (e: Entry, { a }: Words): string => kindText(a, e.kind)

const answer = (o: Option, w: World, x: Words): SearchItem => {
  const target = { type: 'pick' as const, id: o.id }
  if (o.is === 'who') return { ...item(o.id, o.fresh ? x.y('Somebody new: {{name}}', { name: o.who }) : w.name(o.who), target), ...(o.fresh ? {} : { face: o.who }) }
  if (o.is === 'thing') return { ...item(o.id, numbered(o.e), target, about(o.e, w, x)), sign: signOf(o.e) }
  return o.is === 'day' ? item(o.id, whichDay(o.day), target) : item(o.id, x.y('Nothing of that: “{{said}}” is part of the title', { said: o.said }), target)
}

export interface Told { /** Over the rows: what is asked, or why nothing is done. */ title: string; note?: string; items: SearchItem[]; /** Under what was found, and not over it. */ after?: true }
/** Everything but the doing, which is of ./do. Null: there is nothing to say. */
export function told(r: Reading, w: World, x: Words): Told | null {
  const { y } = x
  if (r.is === 'ask') return { title: '', note: r.about === 'who' ? y('Who is “{{said}}”?', { said: r.said }) : r.about === 'day' ? y('Which day is “{{said}}”?', { said: r.said }) : y('Which one is “{{said}}”?', { said: r.said }), items: r.options.map((o) => answer(o, w, x)), ...(r.weak ? { after: true as const } : {}) }
  if (r.is === 'open') {
    const items = r.act === 'delete' ? r.things.map((e): SearchItem => ({ ...item(`delete:${e.key}`, y('Open {{what}}, to delete it there', { what: numbered(e) }), { type: 'path', path: pathOf(e) }, about(e, w, x)), sign: signOf(e) }))
      : r.act === 'invite' ? [item('invite', y('Open the team, to invite'), { type: 'action', id: 'invite' })] : r.act === 'plan' ? [item('plan', y('Open the plan and its invoices'), { type: 'section', id: 'billing' })] : [item('send', y('Open the projects, to send from the one it is of'), { type: 'section', id: 'projects' })]
    return { title: '', note: y('This is not done from here: you do it where it is seen.'), items }
  }
  if (r.is === 'no') return refused(r, w, x)
  return null
}
function refused(r: Extract<Reading, { is: 'no' }>, w: World, x: Words): Told {
  const { y } = x, l = r.things?.length ? r.things : r.thing ? [r.thing] : [], open = l.slice(0, 3).map((e) => opens(e, w, x)), said = r.said ?? ''
  const whole = [item('list', y('Open the list'), { type: 'path', path: 'work?view=list&mine=0' })]
  switch (r.why) {
    case 'none': return { title: '', note: y('There is no task or issue with the number {{n}}.', { n: said }), items: whole }
    case 'already': return { title: '', note: y('{{what}} is like that already.', { what: numbered(r.thing!) }), items: open }
    case 'not': return { title: '', note: y('You say not to do it, so nothing is done.'), items: open }
    case 'two': return { title: '', note: y('One thing at a time: “{{said}}” is another one. Nothing is done yet.', { said }), items: open }
    case 'many': return { title: '', note: y('That is many at once. Choose them in the list, where you see each one.'), items: whole }
    case 'words': return { title: '', note: y('I do not understand “{{said}}”, so nothing is done.', { said }), items: open }
    // One is enough to say how it goes on.
    case 'who': return { title: '', note: y('To whom, or for when?'), items: [...(l.length === 1 && l[0].n ? w.people.slice(0, 6).map((p) => { const f = begin('give', { n: l[0].n!, issue: !!issueIn(l[0]) }, x.lang, p.name); return item(`give:${p.id}`, y('Give to {{who}}: {{what}}', { who: p.name, what: numbered(l[0]) }), { type: 'fill', ...f }) }) : []), ...open] }
    case 'day': return { title: '', note: said ? y('“{{said}}” is not a day that can be used here.', { said: /^\d{4}-\d{2}-\d{2}$/.test(said) ? whichDay(said) : said }) : y('That day is not clear. Say it with its number: 8 January.'), items: open }
    case 'what': return { title: '', note: y('What do you want to say? Write it after a colon.'), items: open }
    case 'one': return { title: '', note: y('An issue has one person, and you say several.'), items: open }
    default: return { title: '', note: y('A version is answered on its own page, where it is seen.'), items: open }
  }
}
/** A place of here: what the act of looking opens. */
export function goLine(r: Extract<Reading, { is: 'go' }>, w: World, { y }: Words): string {
  const i = r.input as Record<string, string>, project = w.projects.find((p) => p.id === i.project)?.name ?? ''
  switch (r.act) {
    case 'agenda': return [y('Prepare the meeting'), project].filter(Boolean).join(' · ')
    case 'minutes': return y('Open the minutes of {{project}}', { project })
    case 'message': return y('Open the message for {{who}}', { who: w.name(i.who) })
    case 'compare': return [y('Compare {{a}} with {{b}}', { a: i.from, b: i.to }), project].filter(Boolean).join(' · ')
    case 'changed_since': return [y('See what changed since {{day}}', { day: whichDay(i.day) }), project].filter(Boolean).join(' · ')
    default: return y('Open {{what}}', { what: numbered(w.by.get(i.thing)!) })
  }
}
