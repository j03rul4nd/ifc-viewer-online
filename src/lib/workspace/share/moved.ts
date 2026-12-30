// ─── Out of a shared project, and not deleted ────────────────────────────────
// A task that somebody puts in "No project" goes out of the list of everybody
// else. Whoever gave it, has it or wrote in it is told who did it, can go on
// reading it here (../work/bin keeps it whole) and puts it back with one press.

import { useSyncExternalStore } from 'react'
import type { Issue } from '../issues/model'
import { changeIssues } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { loadProjects } from '../projects/store'
import { bringBack, dropGone, readGone, type Gone } from '../work/bin'
import type { WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'
import { after, homeAt, homeBy, homeOf, putIn } from './home'
import { inCompany } from './number'
import type { Gone as Out, Moved } from './parts'

const ME = 'm1', KEY = 'ifc:workspace-moved:v1', MOST = 200, RECENT = 3 * 864e5
/** Pure: of what is not in that project any more, what is here in another one. */
export function movedOut(project: string, g: Pick<Out, 'i' | 't'>, issues: readonly Issue[], work: readonly WorkItem[], by: string, now = new Date().toISOString(), theirs: (id: string) => boolean = inCompany, known: readonly MovedLine[] = movedLines()): Moved[] {
  const i = new Set(g.i), t = new Set(g.t), one = (k: string, x: Issue | WorkItem): Moved => {
    // Somebody else moved it, and where it is now came here before: it is still them who did it. The thing says it itself; before 28 December it did not.
    const to = x.projectId, who = homeBy(x), line = who ? undefined : known.find((y) => y.key === k.replace('|', '-') && y.what === 'out' && y.by && y.project === project && y.to === to)
    return { k, by: who && who !== ME ? who : line?.by ?? by, at: homeAt(x) || line?.at || now, ...(to && theirs(to) ? { to } : {}) }
  }
  return [...issues.flatMap((x) => (i.has(x.guid) && x.projectId !== project ? [one(`i|${x.guid}`, x)] : [])), ...work.flatMap((x) => (t.has(x.created) && x.projectId !== project ? [one(`t|${x.created}`, x)] : []))]
}

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()
/** Whoever has something in it: wrote it, has it, was asked or talked in it. Without this person, and each one once. */
export function peopleIn(i: Issue | null | undefined, w: WorkItem | null | undefined, me = loadPerson()): string[] {
  const l = i ? [i.author, i.assignee, ...i.comments.map((c) => c.by)] : w ? [w.author, ...w.assignees, ...w.reviewers.map((r) => r.who), ...w.events.flatMap((e) => (e.what === 'comment' ? [e.who] : []))] : []
  return [...new Set(l.filter((x) => x.trim() && x !== ME && !same(x, me)))]
}
const isMine = (i: Issue | undefined, w: WorkItem | undefined, me: string): boolean => (i ? [i.author, i.assignee, ...i.comments.map((c) => c.by)].some((x) => !!me && same(x, me)) : !!w && [w.author, ...w.assignees, ...w.reviewers.map((r) => r.who), ...w.events.flatMap((e) => (e.what === 'comment' ? [e.who] : []))].includes(ME))

/** `what`: it went out of `project` (to `to`, that the company has too), or it is there again. `mine`: this person has something in it, and is told. */
export interface MovedLine { key: string; what: 'out' | 'back'; title: string; /** '': this person did it. */ by: string; project: string; name: string; at: string; to?: string; mine?: true; read?: true }
const parsed = (): MovedLine[] => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is MovedLine => !!x && typeof (x as MovedLine).key === 'string' && typeof (x as MovedLine).title === 'string') : [] } catch { return [] } }
let list: readonly MovedLine[] | null = null
const subs = new Set<() => void>()
function write(l: readonly MovedLine[]): void { list = l.slice(-MOST); try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* no room: it is known while this page is open */ } subs.forEach((f) => f()) }
if (typeof addEventListener === 'function') addEventListener('storage', (e: StorageEvent) => { if (e.key === KEY) { list = null; subs.forEach((f) => f()) } })
export const movedLines = (): readonly MovedLine[] => (list ??= parsed())
export const useMovedLines = (): readonly MovedLine[] => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, movedLines, movedLines)
const isLine = (a: MovedLine, b: MovedLine): boolean => a.key === b.key && a.what === b.what && a.at === b.at
export const readMoved = (x: MovedLine): void => write(movedLines().map((y) => (isLine(x, y) ? { ...y, read: true as const } : y)))
/** That move was told in this browser, on this page or on one of before, or there is a later one, also of this person: its card does not come out each time the program is opened. */
const told = (x: MovedLine): boolean => movedLines().some((y) => y.key === x.key && (y.at > x.at || (y.at === x.at && !!y.by)))
/** What is true of it now: the last line of each. */
function say(l: readonly MovedLine[]): void {
  const fresh = l.filter((x) => !movedLines().some((y) => y.key === x.key && (y.at > x.at || (y.what === x.what && y.project === x.project && y.to === x.to)))); if (!fresh.length) return
  const keys = new Set(fresh.map((x) => x.key)); write([...movedLines().filter((x) => !keys.has(x.key)), ...fresh])
}
/** It is in the project again, by this browser: nothing waits. */
export const notMoved = (key: string): void => { if (movedLines().some((x) => x.key === key)) write(movedLines().filter((x) => x.key !== key)) }

/** Before it is taken out of here, to who has something in it. The rest keep it to know what somebody has out of the projects. */
export function sayMoved(project: string, name: string, m: readonly Moved[], issues: readonly Issue[], work: readonly WorkItem[]): void {
  const me = loadPerson(), since = new Date(Date.now() - RECENT).toISOString(), l = m.flatMap((x): MovedLine[] => {
    const id = x.k.slice(2), i = x.k[0] === 'i' ? issues.find((y) => y.guid === id) : undefined, w = x.k[0] === 't' ? work.find((y) => y.created === id) : undefined, one = i ?? w
    // Where it went can have come here first: it is told all the same, but not again in a new computer.
    if (!one || (one.projectId !== project && (one.projectId !== x.to || x.at < since)) || same(x.by, me)) return []
    return [{ key: x.k.replace('|', '-'), what: 'out' as const, title: one.title, by: x.by, project, name, at: x.at, ...(x.to ? { to: x.to } : {}), ...(isMine(i, w, me) ? { mine: true as const } : {}) }]
  })
  for (const x of l) if (x.to && !told(x)) tellWent(x)
  say(l)
}
/** It went to another project, from wherever it was heard first: the thing may be open here (./taken). */
let tellWent: (x: MovedLine) => void = () => undefined
export const onWent = (f: (x: MovedLine) => void): void => { tellWent = f }
/** Of what this person took out: the thing itself says that nobody else has it. */
export const sayMine = (project: string, name: string, m: readonly Moved[], issues: readonly Issue[], work: readonly WorkItem[]): void => say(m.flatMap((x) => { const id = x.k.slice(2), one = x.k[0] === 'i' ? issues.find((y) => y.guid === id) : work.find((y) => y.created === id); return one && same(x.by, loadPerson()) ? [{ key: x.k.replace('|', '-'), what: 'out' as const, title: one.title, by: '', project, name, at: x.at, ...(x.to ? { to: x.to } : {}) }] : [] }))

/** In the project again, by somebody: what this browser had moved is where it was, and what it kept is not needed. `then`: where each thing was here before they were joined. */
export async function putBackHere(project: string, name: string, keys: readonly string[], by: string, then: { issues: readonly Issue[]; work: readonly WorkItem[] } | null): Promise<void> {
  if (!keys.length) return
  const k = new Set(keys), i = new Set(then?.issues.flatMap((x) => (k.has(`i|${x.guid}`) && x.projectId !== project ? [x.guid] : []))), w = new Set(then?.work.flatMap((x) => (k.has(`t|${x.created}`) && x.projectId !== project ? [x.created] : []))), now = new Date().toISOString(), found: MovedLine[] = [], me = loadPerson()
  /** From another one that the company has too, it was moved and not put back. Who did it is said by the thing, and before it did, by who saved it. */
  const line = (key: string, x: Issue | WorkItem, was: string | undefined, mine: boolean): void => {
    const who = homeBy(x), one = !who ? by : who === ME || same(who, me) ? '' : who, at = homeAt(x) || now; if (!one) return
    const l: MovedLine = { key, title: x.title, by: one, at, ...(mine ? { mine: true as const } : {}), ...(was && inCompany(was) ? { what: 'out', project: was, name: loadProjects().find((p) => p.id === was)?.name ?? '', to: project } : { what: 'back', project, name, mine: true as const }) }
    // Also when this person had just taken it out, at the same time: it is open here, and it does not change place without a word.
    if (!told(l)) tellWent({ ...l, to: project }); found.push(l)
  }
  // One that says since when it is where it is has its place already (./home). Of the ones of before, the project that has it is the one that counts.
  const here = <T extends Issue | WorkItem>(x: T): T => (x.projectId === project || homeAt(x) ? x : { ...putIn(x, project, homeOf(x, now, by)), updated: after(now, x.updated) })
  if (i.size) await changeIssues((all) => ({ issues: all.map((x) => { if (!i.has(x.guid)) return x; const y = here(x); if (y.projectId === project) line(`i-${x.guid}`, y, then?.issues.find((z) => z.guid === x.guid)?.projectId, isMine(x, undefined, me)); return y }) }))
  if (w.size) { const l = loadWork() ?? [], next = l.map((x) => { if (!w.has(x.created)) return x; const y = here(x); if (y.projectId === project) line(`t-${x.created}`, y, then?.work.find((z) => z.created === x.created)?.projectId, isMine(undefined, x, me)); return y }); if (next.some((x, n) => x !== l[n])) saveWork(next) }
  const had = new Set(keys.map((x) => x.replace('|', '-')).filter((x) => movedLines().some((y) => y.key === x)))
  if (had.size) { /* Where it was moved to: it has arrived, and that is still told. */ for (const x of had) if (!movedLines().some((y) => y.key === x && y.to === project)) notMoved(x); await dropGone(((await readGone()) ?? []).filter((g) => g.moved && had.has(goneKey(g))).map((g) => g.id)) }
  if (found.length) say(found)
}
/** What this person deleted and somebody brought back is told to them: it is in the lists again, and it was not them. */
export function sayBack(project: string, name: string, l: readonly Gone[], issues: readonly Issue[], work: readonly WorkItem[]): void {
  const me = loadPerson(); say(l.filter((g) => same(g.by, me)).flatMap((g): MovedLine[] => {
    const x = g.issue ? issues.find((i) => i.guid === g.issue!.guid) : work.find((w) => w.created === g.task!.created), who = x ? homeBy(x) : ''
    return x && who && who !== ME && !same(who, me) && homeAt(x) > g.at ? [{ key: goneKey(g), what: 'back', title: x.title, by: who, project, name, at: homeAt(x), mine: true }] : []
  }))
}
export const goneKey = (g: Gone): string => (g.issue ? `i-${g.issue.guid}` : g.task ? `t-${g.task.created}` : '')
/** What is kept here of one that somebody took out. */
export const goneOne = async (key: string): Promise<Gone | null> => (await readGone())?.find((g) => goneKey(g) === key) ?? null
/** For everybody again. False: it could not be saved. */
export async function backInProject(g: Gone): Promise<boolean> { const ok = await bringBack(g, (f) => saveWork(f(loadWork() ?? []))).catch(() => false); if (ok) notMoved(goneKey(g)); return ok }
