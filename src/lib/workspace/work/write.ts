// ─── Writing in the owner of each row ────────────────────────────────────────
// One way to change a thing of the list, whatever it is: the issue is written in
// the issues, the task in the tasks and what neither has in its row. Each change
// gives back how to undo it.

import { ownRow, type OwnSaid } from '../theirs/fields'
import { untellRows } from '../../evidence/rows'
import { patchIssue, type Issue, type Patch, type Status } from '../issues/model'
import { changeIssues, storedIssues } from '../issues/store'
import { handoverRow, lookAt, say, workRow, type Every, type HandoverSaid, type WorkSaid } from './extra'
import type { GivenSaid } from './given'
import { after, cleanLabel, patchWork, setAssignees, setDue, setState, type WorkItem } from './model'
import { barOf, deliveryIn, extrasProject, issueIn, ME, pushed, workIn, workKeys, type Bar, type Col, type Entry } from './work-all'
import type { Telling } from '../../evidence/rows'

export interface Change {
  col?: Col; who?: string[]; due?: string; title?: string; text?: string; high?: boolean; projectId?: string; labels?: string[]
  start?: string; hours?: number; after?: string[]; rank?: number; every?: Every | ''
  /** Their step, by its id (../theirs/steps). '' = the first of its column. */
  step?: string
  /** The text that goes away is of this person, who wrote at the same time (../issues/model, Patch). */
  over?: string
  /** The title or the text that was there when this one began to be written: with another one there now, that another window has just saved, this one is not written, and whoever writes is asked. */
  base?: string; late?: () => void
  /** What was written in the fields of the company, by field. `null` empties one. */
  own?: OwnSaid
  /** What makes it a task that can be given, and who takes it (./given). */
  given?: Partial<Omit<GivenSaid, 'before'>>
}
const flat = (s: string): string => s.replace(/\s+/g, ' ').trim()
/** Without the words that would take away others that nobody here has seen. */
function seen(c: Change, title: string, text: string): Change {
  const now = c.title !== undefined ? title : text, next = c.title ?? c.text; if (c.base === undefined || next === undefined || flat(now) === flat(c.base) || flat(now) === flat(next)) return c
  const { title: _, text: __, over: ___, ...rest } = c; c.late?.(); return rest
}
export interface Hands {
  /** The name of this person. */
  me: string
  /** Changes the tasks and saves them (components/workspace/work/useWork). False: there is no room, and nothing changed. */
  commit: (f: (l: WorkItem[]) => WorkItem[]) => boolean
  /** The tasks as they are saved. */
  work: () => readonly WorkItem[]
}
export type Undo = () => Promise<boolean>

/** The days of a bar, as they are written. */
export const daysOf = (b: Bar, had: Pick<Entry, 'start'>): Change => ({ due: b.to, ...(b.from !== b.to || had.start ? { start: b.from === b.to ? '' : b.from } : {}) })
/**
 * A day that moves takes with it what waits for it, wherever it was moved: in the
 * list, the board, the calendar, its window or the meeting. What somebody gave a
 * day in the same press stays where they put it.
 */
export function withBehind(all: readonly Entry[], list: ReadonlyArray<readonly [Entry, Change]>): Array<readonly [Entry, Change]> {
  const out = new Map<string, readonly [Entry, Change]>(list.map(([e, c]) => [e.key, [e, c]])), dated = list.filter(([, c]) => c.due !== undefined || c.start !== undefined || c.after), said = new Set(dated.map(([e]) => e.key))
  const next = (e: Entry): Entry => { const c = out.get(e.key)?.[1]; return c ? { ...e, start: c.start ?? e.start, due: c.due ?? e.due, after: c.after ?? e.after } : e }
  if (!dated.length) return [...list]
  let now = all.map(next)
  for (const [e] of dated) {
    const was = barOf(e), to = barOf(next(e)); if (!to || (was && was.from === to.from && was.to === to.to)) continue
    for (const [k, b] of pushed(now, e.key, to, said)) { const had = all.find((x) => x.key === k)!; out.set(k, [had, { ...out.get(k)?.[1], ...daysOf(b, had) }]) }
    now = all.map(next)
  }
  return [...out.values()]
}

const COL_STATUS: Record<Col, Status> = { todo: 'open', doing: 'in_progress', review: 'in_progress', done: 'resolved' }
/** Its name in what other people read. */
const named = (id: string, me: string): string => (id === ME ? me : id)

export function issuePatch(i: Issue, c: Change, me: string): Patch {
  return {
    // Closed is also finished: saying it again does not change how.
    ...(c.col && !(c.col === 'done' && i.status === 'closed') ? { status: COL_STATUS[c.col] } : {}), ...(c.who ? { assignee: c.who[0] ? named(c.who[0], me) : '' } : {}), ...(c.due !== undefined ? { due: c.due || null } : {}),
    ...(c.title !== undefined ? { title: c.title } : {}), ...(c.text !== undefined ? { description: c.text } : {}), ...(c.high !== undefined ? { priority: c.high ? 'high' : 'normal' } : {}), ...(c.projectId !== undefined ? { projectId: c.projectId } : {}), ...(c.over ? { over: c.over } : {}),
  }
}
export function workChange(l: WorkItem[], n: number, c: Change): WorkItem[] {
  let out = l
  if (c.col) out = setState(out, n, c.col === 'todo' ? 'open' : c.col, ME)
  if (c.who) out = setAssignees(out, n, c.who, ME)
  if (c.due !== undefined) out = setDue(out, n, c.due || undefined, ME)
  if (c.title?.trim() || c.text !== undefined || c.high !== undefined || c.projectId !== undefined || c.labels) out = patchWork(out, n, { ...(c.title?.trim() ? { title: c.title.trim().slice(0, 200) } : {}), ...(c.text !== undefined ? { body: c.text } : {}), ...(c.high !== undefined ? { priority: c.high ? 'high' as const : 'normal' as const } : {}), ...(c.projectId !== undefined ? { projectId: c.projectId || undefined } : {}), ...(c.labels ? { labels: c.labels } : {}) }, undefined, ME, c.over)
  return out
}
/** One label is one label however it is written; what came with an issue from another program keeps its letters. */
const sameLabels = (had: readonly string[] | undefined, now: readonly string[]): string[] => now.map((l) => had?.find((x) => cleanLabel(x) === cleanLabel(l)) ?? l)
/** Its things beside it go to the new project with it. */
const besides = (e: Entry): Partial<WorkSaid> => ({ rank: e.rank, start: e.start, hours: e.hours, after: e.after, ...(e.every ? { every: e.every } : {}), ...(e.as ? { as: e.as } : {}), ...(e.step ? { step: e.step } : {}), ...(e.given ? { now: e.given.now, should: e.given.should, known: e.given.known, out: e.given.out, about: e.given.about, ...(e.given.sort ? { sort: e.given.sort } : {}), before: e.given.turns } : {}) })

/** What goes back when something is undone: only what was changed then, and only where nobody changed it since. */
const back = <T extends object>(now: T, was: T, left: T | undefined, keys: ReadonlyArray<keyof T>): Partial<T> => {
  const out: Partial<T> = {}, same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
  if (left) for (const k of keys) if (!same(was[k], left[k]) && same(now[k], left[k])) out[k] = was[k]
  return out
}

/** Several at once, undone together. Null: something could not be saved, and it has to be said. */
export async function write(list: ReadonlyArray<readonly [Entry, Change]>, h: Hands): Promise<Undo | null> {
  const now = new Date().toISOString(), undos: Undo[] = [], undo: Undo = async () => { let ok = true; for (const f of [...undos].reverse()) ok = (await f()) && ok; return ok }, rows = new Map<string, Telling[]>(), issues = new Map<string, Change>(), tasks = new Map<string, Change>()
  const tell = (project: string, t: Telling): void => { rows.set(project, [...(rows.get(project) ?? []), t]) }
  for (const [e, c] of list) {
    const d = deliveryIn(e), i = issueIn(e), extra: Partial<WorkSaid> = {}
    for (const k of ['start', 'hours', 'after', 'rank', 'every', 'step'] as const) if (c[k] !== undefined) (extra as Record<string, unknown>)[k] = c[k]
    if (c.given) Object.assign(extra, c.given)
    if (i && c.col) extra.look = lookAt(c.col === 'review', after(now, i.updated))
    const project = c.projectId !== undefined ? extrasProject({ projectId: c.projectId }) : extrasProject(e)
    if (Object.keys(extra).length || (c.projectId !== undefined && c.projectId !== e.projectId)) tell(project, { id: workRow(e.key), kind: 'work', set: c.projectId !== undefined ? { ...besides(e), ...extra } : extra })
    const own = c.projectId !== undefined && c.projectId !== e.projectId ? { ...e.own, ...c.own } : c.own
    if (own && Object.keys(own).length) tell(project, { id: ownRow(e.key), kind: 'own', set: own })
    if (d) { const set: Partial<HandoverSaid> = { ...(c.due !== undefined ? { due: c.due } : {}), ...(c.who && d.handover ? { who: c.who.map((w) => named(w, h.me)) } : {}) }; if (Object.keys(set).length) tell(extrasProject(e), { id: handoverRow(d.delivery.id), kind: 'handover', set }) }
    else if (i) issues.set(i.guid, c)
    else tasks.set(e.key, c)
  }
  if (issues.size) {
    const was = new Map<string, Issue>(), left = new Map<string, Issue>()
    const ok = await changeIssues((l) => ({ issues: l.map((i) => { const said = issues.get(i.guid); if (!said) return i; const c = seen(said, i.title, i.description), at = after(now, i.updated), p = patchIssue(i, issuePatch(i, c, h.me), h.me, at), next = c.labels ? { ...p, labels: sameLabels(i.labels, c.labels), updated: at, wrote: { ...p.wrote, labels: at } } : p; if (next !== i) { was.set(i.guid, i); left.set(i.guid, next) } return next }) }))
    if (!ok) return null
    undos.push(() => changeIssues((l) => ({ issues: l.map((i) => {
      const w = was.get(i.guid); if (!w) return i
      const { labels, projectId, ...rest } = back(i, w, left.get(i.guid), ['status', 'assignee', 'due', 'title', 'description', 'priority', 'projectId', 'labels']), b = back(i, w, left.get(i.guid), ['projectId', 'labels'])
      const p = patchIssue(i, { ...rest, ...('projectId' in b ? { projectId: projectId ?? '' } : {}) }, h.me); const now = new Date().toISOString(); return 'labels' in b ? { ...p, labels: labels ?? [], updated: now, wrote: { ...p.wrote, labels: now } } : p
    }) })))
  }
  if (tasks.size) {
    const was = new Map<string, WorkItem>(), left = new Map<string, WorkItem>(), of = (l: readonly WorkItem[], f: (k: string, n: number) => void): void => { for (const [n, k] of workKeys(l)) f(k, n) }
    const before = h.work(); of(before, (k, n) => { if (tasks.has(k)) was.set(k, before.find((x) => x.n === n)!) })
    const ok = h.commit((l) => { let out = l; of(l, (k, n) => { const said = tasks.get(k), w = l.find((x) => x.n === n), c = said && w && seen(said, w.title, w.body); if (c) { out = workChange(out, n, c); left.set(k, out.find((x) => x.n === n)!) } }); return out })
    // All or nothing: what was written before it goes back.
    if (!ok) { await undo(); return null }
    undos.push(async () => h.commit((l) => {
        let out = l
        of(l, (k, n) => {
          const w = was.get(k), i = l.find((x) => x.n === n); if (!w || !i) return
          const { state, assignees, due, ...rest } = back(i, w, left.get(k), ['state', 'assignees', 'due', 'title', 'body', 'priority', 'projectId', 'labels']), b = back(i, w, left.get(k), ['due'])
          if (state) out = setState(out, n, state, ME)
          if (assignees) out = setAssignees(out, n, assignees, ME)
          if ('due' in b) out = setDue(out, n, due, ME)
          if (Object.keys(rest).length) out = patchWork(out, n, rest)
        })
        return out
      }))
  }
  for (const [project, t] of rows) {
    const id = await say(project, h.me, t)
    if (id === null) { await undo(); return null }
    if (id) undos.push(() => untellRows(project, id))
  }
  return undo
}
/** Read again, because another tab may have changed it. */
export const issueNow = async (guid: string): Promise<Issue | null> => (await storedIssues())?.find((i) => i.guid === guid) ?? null
