// What is drawn: the lanes of the bar, and the pins in the 3D and the plan.

import { doneOf, inStage, piecesOf, whereOf, type Moved, type Where } from '../../../../../lib/workspace/build-people/bar'
import { closedOn, onDay, openByWeek, type Told } from '../../../../../lib/workspace/build-people/history'
import { addDays, dayNumber, isOpen, ME, type Entry } from '../../../../../lib/workspace/work/work-all'
import type { All } from '../../all-work/data'
import type { Lane, Mark, Pin } from '../lanes'
import type { P } from './strings'

export interface Drawing { p: P; all: Pick<All, 'me' | 'today' | 'by' | 'name'>; thing: (key: string) => void; moved: ReadonlyMap<string, NonNullable<Moved>> }
export interface Issued { e: Entry; told: Told }
/** The Monday of its week. */
export const mondayOf = (d: string): string => addDays(d, -((dayNumber(d) + 3) % 7))
const label = (d: Drawing, e: Entry): string => [e.title, e.who.map(d.all.name).join(', ')].filter(Boolean).join('. ')
/** For how long a closed one stays on its piece after it was closed. */
const STAYS = 28

export function issueLane(d: Drawing, l: readonly Issued[], first: string, last: string, onWeek: (monday: string) => void): Lane | null {
  if (!l.length) return null
  const from = mondayOf(first), weeks = openByWeek(l.map((x) => x.told), from, last, d.all.today, addDays)
  const marks = l.flatMap(({ e, told }): Mark[] => {
    // An open one is on the day that it is for; a closed one, on the day it was closed: when nobody knows it, it is on none.
    const day = told.now === 'open' ? inBar(d, e, first, last)?.from ?? told.made : closedOn(told)
    return day && day >= first && day <= last ? [{ id: e.key, day, tone: told.now === 'open' ? 'open' : 'closed', label: label(d, e), onPress: () => d.thing(e.key) }] : []
  })
  // All of them closed on days that the bar does not have: an empty lane says nothing.
  if (!marks.length && !weeks.some((n) => n > 0)) return null
  return { id: 'issues', label: d.p.t('Issues'), kind: 'issues', marks, ...(weeks.some((n) => n > 0) ? { weeks, weeksFrom: from, onWeek } : {}) }
}
/** The ones that were open at the end of that week; of the week of today, now. */
export const openIn = (l: readonly Issued[], monday: string, today: string): string[] => { const end = addDays(monday, 6), d = end > today && monday <= today ? today : end; return l.filter((x) => onDay(x.told, d) === 'open').map((x) => x.e.key) }

export function stagesLane(d: Drawing, l: readonly Entry[], all: readonly Entry[], onMove?: (e: Entry, from: string, to: string) => void): Lane | null {
  if (!l.length) return null
  return { id: 'stages', label: d.p.t('Stages'), kind: 'notes', marks: [], bands: l.flatMap((e) => {
    const w = whereOf(e); if (!w) return []
    const n = doneOf(inStage(all, e.key)), who = e.who.map(d.all.name).join(', ')
    return [{ id: e.key, label: e.title, sub: [who, n.of > 0 && d.p.many('{{done}} of {{n}} done/{{done}} of {{n}} done', n.of, { done: n.done })].filter(Boolean).join(' · '), from: w.from, to: w.to, onPress: () => d.thing(e.key), ...(onMove ? { onMove: (a: string, b: string) => onMove(e, a, b) } : {}) }]
  }) }
}
/** Red is of the issues only: the work of others is not wrong for being open. */
const toneOf = (e: Entry): Mark['tone'] => (e.as === 'note' ? 'plain' : !isOpen(e) ? 'closed' : e.who.includes(ME) ? 'mine' : 'plain')
/** Its days; when they are out of the bar, where it was put on it. */
const inBar = (d: Drawing, e: Entry, first: string, last: string): Where | null => { const m = d.moved.get(e.key) ?? null, w = whereOf(e, m), out = w && (w.to < first || w.from > last); return out && e.on ? whereOf({ start: '', due: '', on: e.on }, m) : w }
export function notesLane(d: Drawing, l: readonly Entry[], first: string, last: string): Lane | null {
  const marks = l.flatMap((e): Mark[] => { const w = inBar(d, e, first, last); return w && w.to >= first && w.from <= last ? [{ id: e.key, day: w.from, ...(w.to > w.from ? { to: w.to } : {}), tone: toneOf(e), label: label(d, e), onPress: () => d.thing(e.key) }] : [] })
  return marks.length ? { id: 'work', label: d.p.t('Notes and tasks'), kind: 'notes', marks } : null
}

/** Each thing once, on the first of its pieces that is here. An issue, as it was that day. */
export function pinsOf(d: Drawing, issues: readonly Issued[], work: readonly Entry[], day: string, has: (m: string, g: string) => boolean): Pin[] {
  const out: Pin[] = [], seen = day > d.all.today ? d.all.today : day, put = (e: Entry, tone: Mark['tone'], kind: 'issues' | 'notes'): void => { const x = piecesOf(e).find((q) => has(q.m ?? '', q.g)); if (x) out.push({ id: e.key, at: { model: x.m ?? '', guid: x.g }, tone, label: label(d, e), onPress: () => d.thing(e.key), kind }) }
  for (const { e, told } of issues) { const how = onDay(told, day); if (how === 'open') put(e, 'open', 'issues'); else if (how === 'closed') { const on = told.turns.filter((x) => x.day <= day && x.how === 'closed').pop()!.day; if (dayNumber(seen) - dayNumber(on) <= STAYS) put(e, 'closed', 'issues') } }
  for (const e of work) if (e.as === 'note' || isOpen(e)) put(e, toneOf(e), 'notes')
  return out
}
