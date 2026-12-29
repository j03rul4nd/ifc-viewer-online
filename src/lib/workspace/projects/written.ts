// ─── What people write, in a copy ────────────────────────────────────────────
// Tasks, questions, hand-overs, their conversations, checklists, goals, the log
// of who published or accepted something, and the rows of each project
// (../../evidence/rows). It is text and weighs little: it goes in both copies,
// the small one (./backup) and the one with files (./full-backup). Restoring only
// adds: nothing that is here is lost.

import { workAside, type Aside } from './unkept'
import { rowsIn, rowsOut } from '../../evidence/rows'
import { saveText } from '../keep/keep'
import { NO_PROJECT } from '../work/extra'
import { placedLast, sameHome } from '../share/home'
import { workValues, type Agreed, type Kept } from '../share/twice'
import { WROTE, type WorkEvent, type WorkItem, type Wrote } from '../work/model'
import { cleanItem, WORK_CAME } from '../work/store'
import { joinEvents, loadLog, loadPerson, namesCame, namesIn, personNames, personThen, savePerson, type GateEvent } from './gate'
import { movedOptions, rowsInPlace } from './lines-join'
import { loadProjects } from './store'

export const WORK = 'ifc:workspace-work:v1'
/** Lists of things with an id, kept as they are. */
export const LISTS = ['ifc:workspace-file-scenes:v1', 'ifc:client-pages:v1', 'ifc-ws-workflow-runs', 'ifc-ws-workflow-templates', 'ifc-ws-checklists', 'ifc-ws-goals', 'ifc-ws-client-templates'] as const
/** The ones that are nothing without their files: they go only in the copy that has them. */
const WITH_FILES: readonly string[] = ['ifc:workspace-file-scenes:v1']
export const json = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }
export type Row = { id: string }
export const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((x): x is Row => !!x && typeof (x as Row).id === 'string') : [])

export const addMissing = (here: readonly Row[], there: readonly Row[]): Row[] => { const have = new Set(here.map((x) => x.id)); return [...here, ...there.filter((x) => !have.has(x.id))] }

/** Each field of a task that is agreed on, and where it is kept. */
const FIELDS_OF: ReadonlyArray<readonly [Kept, ReadonlyArray<keyof WorkItem>]> = [['title', ['title']], ['text', ['body']], ['due', ['due']], ['state', ['state']], ['priority', ['priority']], ['whom', ['assignees']], ['labels', ['labels']], ['project', ['projectId']], ['list', ['checklist']], ['links', ['links']], ['job', ['job']]]
function take(out: WorkItem, from: WorkItem, k: keyof WorkItem): void {
  if (from[k] === undefined) delete out[k]; else Object.assign(out, { [k]: from[k] })
  if (!(WROTE as readonly string[]).includes(k)) return
  const { [k as Wrote]: _, ...rest } = out.wrote ?? {}, at = from.wrote?.[k as Wrote], now = at ? { ...rest, [k]: at } : rest
  if (Object.keys(now).length) out.wrote = now; else delete out.wrote
}
/**
 * The same task in two copies. Its state, its day and its people are of whoever changed them last, by its history; what was
 * written or ticked in either stays. The rest says when it was written. `agreed`: what both had the last time, which says
 * who changed what without any clock.
 */
function joinWork(mine: WorkItem, theirs: WorkItem, agreed?: Agreed, me = ''): WorkItem {
  // In the same thousandth, both computers have to choose the same one.
  const says = (i: WorkItem): string => JSON.stringify([i.title, i.body, i.state, i.due ?? '', i.priority]), [last, other] = (theirs.updated === mine.updated ? says(theirs) > says(mine) : theirs.updated > mine.updated) ? [theirs, mine] : [mine, theirs]
  // Without who: each copy calls its own person in its own way.
  const key = (e: WorkEvent): string => [e.at, e.what, e.to ?? '', e.body ?? ''].join('|'), had = new Set(last.events.map(key)), fresh = other.events.filter((e) => !had.has(key(e)))
  const newest = (l: readonly WorkEvent[], what: ReadonlyArray<WorkEvent['what']>, to?: string): WorkEvent | undefined => l.filter((e) => what.includes(e.what) && (to === undefined || e.to === to)).pop()
  const later = (what: ReadonlyArray<WorkEvent['what']>, to?: string): WorkEvent | undefined => { const e = newest(fresh, what, to); return e && e.at > (newest(last.events, what, to)?.at ?? '') ? e : undefined }
  const out: WorkItem = { ...last, n: mine.n, events: fresh.length ? [...last.events, ...fresh].sort((a, b) => a.at.localeCompare(b.at)) : last.events }
  if (later(['state', 'changes', 'approved', 'published'])) out.state = other.state
  if (later(['due'])) { if (other.due) out.due = other.due; else delete out.due }
  for (const to of new Set(fresh.flatMap((e) => (e.what === 'assigned' || e.what === 'unassigned') && e.to ? [e.to] : []))) {
    const e = later(['assigned', 'unassigned'], to)
    if (e) out.assignees = e.what === 'assigned' ? [...new Set([...out.assignees, to])] : out.assignees.filter((x) => x !== to)
  }
  const votes = new Map(last.reviewers.map((r) => [r.who, r]))
  for (const r of other.reviewers) if (!votes.has(r.who) ? fresh.some((e) => e.what === 'requested' && e.to === r.who) : (r.at ?? '') > (votes.get(r.who)!.at ?? '')) votes.set(r.who, r)
  for (const k of WROTE) { const at = other.wrote?.[k]; if (at && at > (last.wrote?.[k] ?? '')) take(out, other, k) }
  const known = agreed?.(`t|${mine.created}`, workValues(mine, me), workValues(theirs, me)), said = new Map(FIELDS_OF.map(([f]) => [f, known?.(f) ?? null])), one = (f: Kept): boolean => said.get(f) === 'mine' || said.get(f) === 'theirs'
  for (const [f, keys] of FIELDS_OF) if (one(f)) for (const k of keys) take(out, said.get(f) === 'mine' ? mine : theirs, k)
  // Both added something: what each one put stays.
  if (said.get('labels') === 'both') out.labels = [...new Set([...mine.labels, ...theirs.labels])].sort()
  if (said.get('list') === 'both') { const had = new Set(out.checklist.map((c) => c.text)); out.checklist = [...out.checklist, ...[...mine.checklist, ...theirs.checklist].filter((c) => !had.has(c.text) && had.add(c.text))] }
  const ticked = new Set([...last.checklist, ...other.checklist].filter((c) => c.done).map((c) => c.text)), links = new Set(last.links.map((l) => `${l.type}|${l.id}`))
  const at = placedLast(mine, theirs), it = at ? sameHome(out, at) : out
  return { ...it, reviewers: [...votes.values()], checklist: one('list') ? out.checklist : out.checklist.map((c) => (!c.done && ticked.has(c.text) ? { ...c, done: true } : c)), links: one('links') ? out.links : [...last.links, ...other.links.filter((l) => !links.has(`${l.type}|${l.id}`))] }
}

/** Tasks go by number, and two computers both have a #1: one made elsewhere takes the next free number. */
export function mergeWork(here: readonly WorkItem[], there: readonly WorkItem[], agreed?: Agreed, me = ''): WorkItem[] {
  const key = (i: WorkItem): string => `${i.created}|${i.title}`, have = new Map(here.map((i, k) => [key(i), k])), used = new Set(here.map((i) => i.n)), out = [...here]
  // One that got another title since is the same: made in the same instant, and the only one of that instant in both.
  const alone = (l: readonly WorkItem[], at: string): number => { const f = l.flatMap((x, k) => (x.created === at ? [k] : [])); return f.length === 1 ? f[0] : -1 }
  for (const i of there) {
    const same = have.get(key(i)) ?? (/T\d\d:\d\d:\d\d\.\d/.test(i.created) && alone(there, i.created) >= 0 ? alone(here, i.created) : -1), k = same < 0 ? undefined : same
    if (k !== undefined) { out[k] = joinWork(out[k], i, agreed, me); continue }
    const n = used.has(i.n) ? Math.max(0, ...used, ...there.map((x) => x.n)) + 1 : i.n
    used.add(n); out.push({ ...i, n })
  }
  return out
}

/** The user of a browser in its tasks and files, and in its checklists. */
const ME = 'm1'
export const LIST_ME = 'me'
const SIGNS = new Set(['who', 'to', 'by', 'author', 'addedBy'])
const WHO_KEYS = new Set(['who', 'to', 'by', 'author', 'addedBy', 'assignee', 'assignees'])

/**
 * Each browser calls its own user "me". In a copy made by somebody else that is
 * them, by name, and what they gave to this user by name is this user's.
 * `then`: how they were called at that moment, which signs what was done; who
 * has to do something is who is there now.
 */
export function asSeenHere<T>(v: T, theirs: string, mine: string, me = ME, then: (at: string) => string = () => theirs): T {
  const name = (x: string, by = theirs): string => (x === me && by.toLowerCase() !== mine.toLowerCase() ? by : mine && x.trim().toLowerCase() === mine.toLowerCase() ? me : x)
  const walk = (x: unknown, who: boolean, by?: string): unknown => {
    if (typeof x === 'string') return who ? name(x, by) : x
    if (Array.isArray(x)) return x.map((y) => walk(y, who, by))
    if (!x || typeof x !== 'object') return x
    const { at, created } = x as { at?: unknown; created?: unknown }, day = typeof at === 'string' ? at : created, signed = typeof day === 'string' ? then(day) : undefined
    return Object.fromEntries(Object.entries(x).map(([k, y]) => [k, walk(y, WHO_KEYS.has(k), SIGNS.has(k) ? signed : undefined)]))
  }
  return walk(v, false) as T
}

// ── The log and the house rules ───────────────────────────────────────────────

/** Who published, withdrew or accepted what, and why. Of one project, only its own. */
export const logOut = (one?: string): { events: GateEvent[] } => ({ events: loadLog().filter((e) => !one || e.projectId === one) })
const eventsOf = (v: unknown): GateEvent[] => { const l = (v as { events?: unknown } | null)?.events; return Array.isArray(l) ? l as GateEvent[] : [] }
export const joinLog = (v: unknown): boolean => joinEvents(eventsOf(v))
/** The house rules, and what was accepted with a reason: by the hash of its file. */
const POLICY = 'ifc-gate-policy:', WAIVER = 'ifc-gate-waivers:'
export const policyOut = (files?: ReadonlySet<string>): Record<string, string> => Object.fromEntries(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '').filter((k) => (files ? k.startsWith(WAIVER) && files.has(k.slice(k.lastIndexOf(':') + 1)) : k.startsWith(WAIVER) || k.startsWith(POLICY))).map((k) => [k, localStorage.getItem(k)!]))
/** Where there is nothing: a copy does not change the rules of who has some. */
export function policyIn(v: unknown): void {
  for (const [k, x] of Object.entries(v && typeof v === 'object' ? v : {})) if ((k.startsWith(POLICY) || k.startsWith(WAIVER)) && typeof x === 'string' && x.length < 200_000 && localStorage.getItem(k) === null) try { JSON.parse(x); localStorage.setItem(k, x) } catch { /* damaged, or no room: the ones of the app stay */ }
}

// ── In the small copy ─────────────────────────────────────────────────────────

export interface Written { person: string; /** What they were called before, with its day (./gate). Absent in the copies made before 27 December 2026. */ names?: unknown[]; work: unknown[]; lists: Record<string, Row[]>; log: { events: GateEvent[] }; policy?: Record<string, string>; /** By project; the ones of none under NO_PROJECT. */ rows: Record<string, unknown[]> }
/** Null: this browser did not let us read all of it, which is not the same as none. */
export async function writtenOut(projectIds: readonly string[]): Promise<Written | null> {
  const out: Written = { person: loadPerson(), names: personNames(), work: [], lists: Object.fromEntries(LISTS.filter((k) => !WITH_FILES.includes(k)).map((k) => [k, rows(json(k))])), log: logOut(), policy: policyOut(), rows: {} }, work = json(WORK)
  if (Array.isArray(work)) out.work = work
  for (const id of [...projectIds, NO_PROJECT]) { const l = await rowsOut(id).catch(() => null); if (!l) return null; if (l.length) out.rows[id] = l }
  return out
}
/** Of one project, for somebody else: nothing of the company or of the other ones. */
export const writtenOf = (w: Written, id: string, files: ReadonlySet<string>): Written => {
  const work = w.work.filter((x) => (x as WorkItem | null)?.projectId === id)
  return { person: w.person, ...(w.names ? { names: namesIn(w.names, w.person, work) } : {}), work, lists: {}, log: { events: w.log.events.filter((e) => e.projectId === id) }, policy: Object.fromEntries(Object.entries(w.policy ?? {}).filter(([k]) => k.startsWith(WAIVER) && files.has(k.slice(k.lastIndexOf(':') + 1)))), rows: w.rows[id] ? { [id]: w.rows[id] } : {} }
}
export function readWritten(v: unknown): Written | null {
  const w = v as Partial<Written> | null
  if (!w || typeof w !== 'object' || !Array.isArray(w.work)) return null
  const byKey = (x: unknown): Array<[string, unknown[]]> => Object.entries(x && typeof x === 'object' ? x : {}).filter((e): e is [string, unknown[]] => Array.isArray(e[1]))
  return { person: typeof w.person === 'string' ? w.person.trim().slice(0, 120) : '', ...(Array.isArray(w.names) ? { names: w.names } : {}), work: w.work, lists: Object.fromEntries(byKey(w.lists).filter(([k]) => (LISTS as readonly string[]).includes(k)).map(([k, l]) => [k, rows(l)])), log: { events: eventsOf(w.log) }, ...(w.policy ? { policy: w.policy } : {}), rows: Object.fromEntries(byKey(w.rows)) }
}
const tasksIn = (v: unknown): WorkItem[] => (Array.isArray(v) ? v.flatMap((x) => cleanItem(x) ?? []) : [])
/**
 * After the projects. `ours`: the projects that are here now. `empty`: there was
 * nothing here, so it is the same person in another computer. How many tasks came,
 * or null when there was no room.
 */
export async function writtenIn(w: Written, ours: readonly string[], empty: boolean, one: boolean): Promise<{ tasks: number; signs?: string; aside: Aside } | null> {
  const me = loadPerson(), other = w.person, moved = !!other && !one && !me && empty && !tasksIn(json(WORK)).length, theirs = other && !moved && other.toLowerCase() !== me.toLowerCase()
  const work = tasksIn(theirs ? asSeenHere(w.work, other, me, ME, personThen(w.names, other)) : w.work), here = tasksIn(json(WORK)), all = work.length ? mergeWork(here, work) : here
  try {
    if (work.length) saveText(WORK, JSON.stringify(all))
    for (const [k, l] of Object.entries(w.lists)) if (l.length) saveText(k, JSON.stringify(addMissing(rows(json(k)), theirs && k === 'ifc-ws-checklists' ? asSeenHere(l, other, me, LIST_ME, personThen(w.names, other)) : l)))
  } catch { return null }
  if (!joinLog(w.log)) return null
  policyIn(w.policy)
  const known = new Set([...ours, NO_PROJECT]), moves = movedOptions(loadProjects())
  for (const [id, l] of Object.entries(w.rows)) if (known.has(id) && !(await rowsIn(id, rowsInPlace(l, moves)))) return null
  if (moved) { savePerson(other); namesCame(w.names) }
  if (work.length && typeof dispatchEvent === 'function') dispatchEvent(new Event(WORK_CAME))
  return { tasks: all.length - here.length, aside: workAside(here, work, all), ...(moved ? { signs: other } : {}) }
}
