// What was here and is not as it was after a copy came in. Of each thing the
// last change stays, whoever made it (lib/workspace/projects/written): that is
// said one by one, with what it was, and what was here can be put back.

import { isSiteOn } from '../../../../../lib/evidence/flag'
import { book, bookingsOf, type Booking } from '../../../../../lib/workspace/hours/book'
import { personKey } from '../../../../../lib/workspace/round-send/person'
import { localDate } from '../../../../../lib/site/local-date'
import { placesOf, type Row } from '../../../../../lib/evidence/rows'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import { loadProjects } from '../../../../../lib/workspace/projects/store'
import { storedIssues } from '../../../../../lib/workspace/issues/store'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import { noExtras, NO_PROJECT } from '../../../../../lib/workspace/work/extra'
import type { WorkItem } from '../../../../../lib/workspace/work/model'
import { loadWork, saveWork } from '../../../../../lib/workspace/work/store'
import { entriesOf, issueIn, ME, workIn, type Entry } from '../../../../../lib/workspace/work/work-all'
import type { Unkept } from '../../../../../lib/workspace/projects/unkept'
import { write, type Change } from '../../../../../lib/workspace/work/write'

export interface Before { issues: readonly Issue[]; work: readonly WorkItem[]; /** Which opinions about the solutions, by their id. */ opinions?: ReadonlySet<string>; /** What each one booked. */ hours?: readonly Booking[] }
export type What = 'col' | 'due' | 'who' | 'title' | 'text' | 'high' | 'projectId' | 'labels'
export interface Changed { was: Entry; now: Entry; what: What[] }
/** What somebody had booked in a thing one day, and what it says now. */
export interface HoursChanged { was: Booking; now: number }

const rowsNow = async (): Promise<Row[]> => (await Promise.all([NO_PROJECT, ...loadProjects().map((p) => p.id)].map((id) => placesOf(id).catch(() => null)))).flatMap((x) => x?.rows ?? [])
export const before = async (): Promise<Before> => {
  const rows = isSiteOn() ? await rowsNow() : undefined
  return { issues: (await storedIssues()) ?? [], work: loadWork() ?? [], ...(rows ? { opinions: new Set(rows.flatMap((r) => ((r.kind as string) === 'opinion' ? [r.id] : []))), hours: bookingsOf(rows) } : {}) }
}

export const textOf = (e: Entry): string => workIn(e)?.body ?? issueIn(e)?.description ?? ''
const FIELDS: ReadonlyArray<readonly [What, (e: Entry) => unknown]> = [['title', (e) => e.title], ['col', (e) => e.col], ['due', (e) => e.due], ['who', (e) => [...e.who].sort()], ['projectId', (e) => e.projectId], ['high', (e) => e.high], ['labels', (e) => [...e.labels].sort()], ['text', textOf]]

const bookedIn = (b: Booking): string => `${personKey(b.who)}|${b.day}|${b.thing || b.home}`
/** `tasks`, `opinions` and `booked` (hours): how many were not here. */
export function compare(was: Before, now: Before): { changed: Changed[]; tasks: number; opinions: number; hours: HoursChanged[]; booked: number } {
  const me = loadPerson(), projects = loadProjects(), read = (b: Before): Entry[] => entriesOf({ ...b, projects, extras: noExtras(), me }).filter((e) => !('delivery' in e.of))
  const had = new Map(read(was).map((e) => [e.key, e])), changed: Changed[] = []
  let tasks = 0
  for (const e of read(now)) {
    const w = had.get(e.key)
    if (!w) { if (workIn(e)) tasks++; continue }
    // Who has a review is worked out from who has not looked yet: it is not something that was put there.
    const what = FIELDS.filter(([k, of]) => !(k === 'who' && workIn(e)?.kind === 'review') && JSON.stringify(of(w)) !== JSON.stringify(of(e))).map(([k]) => k)
    if (what.length) changed.push({ was: w, now: e, what })
  }
  const count = (l: readonly Booking[] = []): Map<string, number> => { const m = new Map<string, number>(); for (const b of l) m.set(bookedIn(b), (m.get(bookedIn(b)) ?? 0) + b.hours); return m }, then = count(was.hours), today = count(now.hours), seen = new Set<string>()
  const hours = (was.hours ?? []).flatMap((b): HoursChanged[] => { const k = bookedIn(b), n = today.get(k) ?? 0; if (seen.has(k) || n === then.get(k)) return []; seen.add(k); return [{ was: { ...b, hours: then.get(k)! }, now: n }] })
  return { changed, tasks, hours, booked: [...today].reduce((n, [k, h]) => (then.has(k) ? n : n + h), 0), opinions: [...(now.opinions ?? [])].filter((id) => !was.opinions?.has(id)).length }
}

/** Who made the last of the changes that keep a name; '' when it is not known, or was this same person. */
export function byWhom({ was, now, what }: Changed, me: string): string {
  const w = workIn(now), i = issueIn(now), had = new Set((workIn(was)?.events ?? issueIn(was)?.events ?? []).map((e) => `${e.at}|${e.what}`))
  if (!what.some((k) => k === 'col' || k === 'due' || k === 'who')) return ''
  const l = w ? w.events.filter((e) => e.what !== 'comment').map((e) => ({ at: e.at, what: e.what, who: e.who })) : i ? i.events.map((e) => ({ at: e.at, what: e.what, who: e.by })) : []
  const who = l.filter((e) => !had.has(`${e.at}|${e.what}`)).pop()?.who ?? ''
  return who === ME || who === me ? '' : who
}

/** As it was here. It is one more change, of today: with the next copy it is the last one, and it stays. */
export async function putBack({ was, now, what }: Changed): Promise<boolean> {
  const c: Change = Object.fromEntries(what.map((k) => [k, k === 'text' ? textOf(was) : was[k]]))
  return !!(await write([[now, c]], { me: loadPerson(), work: () => loadWork() ?? [], commit: (f) => { const l = loadWork() ?? [], next = f(l); return next === l || saveWork(next) } }))
}

/** What was booked here, again: one more line, that says who put it. */
export async function putHours({ was: b }: HoursChanged): Promise<boolean> {
  return (await book(b.who, loadPerson(), [{ day: b.day, project: b.home, thing: b.thing, title: b.title, hours: b.hours }], { projects: loadProjects().map((p) => p.id), today: localDate() })).ok
}

/** The text of the copy, in the place of the one that stayed. */
export async function putText(x: Unkept): Promise<boolean> {
  const all = await before(), e = entriesOf({ ...all, projects: loadProjects(), extras: noExtras(), me: loadPerson() }).find((y) => y.key === x.key); if (!e) return false
  return !!(await write([[e, x.what === 'title' ? { title: x.text } : { text: x.text }]], { me: loadPerson(), work: () => loadWork() ?? [], commit: (f) => { const l = loadWork() ?? [], next = f(l); return next === l || saveWork(next) } }))
}
