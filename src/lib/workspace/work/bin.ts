// ─── What was deleted, for thirty days ───────────────────────────────────────
// The notice with "Undo" goes away, and the page can be closed. A task or an
// issue that was deleted waits here, whole, and comes back with one press. Of
// this browser: it is in no copy, and "Delete everything" takes it too.

import { putRows, type Row } from '../bcf/store'
import type { Whole } from '../bcf/kept'
import type { Issue } from '../issues/model'
import { changeIssues, storedIssues } from '../issues/store'
import { issueBack, loadPerson, taskBack } from '../projects/gate'
import { backAgain } from '../share/home'
import { loadProjects } from '../projects/store'
import type { WorkItem } from './model'
import { loadWork } from './store'

export const BIN_DB = 'ifc-workspace-bin', BIN_DAYS = 30, BIN_EVENT = 'ifc:workspace-bin'
export interface Gone {
  id: string; at: string; /** Since when it is over its days. */ over?: string; /** Who deleted it, by name, or ''. */ by: string; title: string; projectId: string; /** Its name then. */ project: string; /** It was not deleted: somebody took it out of the shared project, and they have it. */ moved?: true; /** And it is in this other project of the company, that was not in this browser. */ to?: string
  task?: WorkItem
  issue?: Issue; pictures?: Record<string, string>; bcf?: { rows: Row[]; wholes: Whole[] }
}

/** Its other lodger is the undo of an import (../bcf/undo): no entry of `Gone`, and only it reads them. */
export async function binRun<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore, out: (v: T) => void) => void): Promise<T | true | null> {
  if (typeof indexedDB === 'undefined') return null
  const d = await new Promise<IDBDatabase | null>((res) => {
    try { const r = indexedDB.open(BIN_DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('gone', { keyPath: 'id' }) }; r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null) } catch { res(null) }
  })
  if (!d) return null
  return new Promise((res) => {
    let value: T | true = true
    try { const t = d.transaction('gone', mode); t.oncomplete = () => { d.close(); res(value) }; t.onerror = t.onabort = () => { d.close(); res(null) }; f(t.objectStore('gone'), (v) => { value = v }) } catch { d.close(); res(null) }
  })
}
const tell = (): void => { if (typeof dispatchEvent === 'function') dispatchEvent(new Event(BIN_EVENT)) }
const isGone = (v: unknown): v is Gone => { const g = v as Gone; return !!g && typeof g.id === 'string' && typeof g.at === 'string' && typeof g.title === 'string' && !!(g.task || g.issue) }

/** The number of a task is not the same in every computer. Two written in one instant, as in a list that is pasted, are two; and one with another title now has the one of before in its history. */
const isIt = (a: WorkItem, b: WorkItem): boolean => a.created === b.created && (a.title === b.title || [[a, b], [b, a]].some(([x, y]) => x.events.some((e) => e.what === 'title' && e.was === y.title)))
/** The same one that went away twice is in the bin once. */
const isSame = (a: Gone, b: Gone): boolean => (a.issue ? a.issue.guid === b.issue?.guid : !!a.task && !!b.task && isIt(a.task, b.task))
const kept = async (): Promise<Gone[]> => { const l = await binRun<unknown[]>('readonly', (s, out) => { const r = s.getAll(); r.onsuccess = () => out(r.result) }); return Array.isArray(l) ? l.filter(isGone) : [] }
/** What is here again is not deleted: somebody brought it back, or moved it while this person was deleting it. `keys`: `i|guid` or `t|created`, that have just come. */
export async function notGone(keys: ReadonlySet<string>): Promise<void> {
  const l = keys.size ? (await kept()).filter((g) => keys.has(g.issue ? `i|${g.issue.guid}` : `t|${g.task!.created}`)) : []; if (!l.length) return
  const issues = await storedIssues() ?? [], work = loadWork() ?? [], back = l.filter((g) => isAlive(g, issues, work)); if (back.length) await dropGone(back.map((g) => g.id))
}
export const isAlive = (g: Gone, issues: readonly Issue[], work: readonly WorkItem[]): boolean => (g.issue ? issues.some((i) => i.guid === g.issue!.guid) : work.some((w) => isIt(w, g.task!)))
/** Of the ones that are kept, what is not alive in any place of this browser. */
export const onlyGone = (l: readonly Gone[], issues: readonly Issue[], work: readonly WorkItem[]): Gone[] => l.filter((g) => !g.to && !isAlive(g, issues, work))
/** False: there is no room for it. What was deleted stays deleted, and "Undo" is the only way back. */
export async function putGone(l: readonly Gone[]): Promise<boolean> { const ok = !!(await binRun('readwrite', (s) => { for (const g of l) s.put(g) })); if (ok) await dropGone((await kept()).filter((x) => l.some((g) => g.id !== x.id && isSame(g, x))).map((x) => x.id)); else tell(); return ok }
export async function dropGone(ids: readonly string[]): Promise<void> { await binRun('readwrite', (s) => { for (const id of ids) s.delete(id) }); tell() }
/** The last one first. Null: this browser did not let us read it. */
export async function readGone(now = new Date()): Promise<Gone[] | null> {
  const all = await binRun<unknown[]>('readonly', (s, out) => { const r = s.getAll(); r.onsuccess = () => out(r.result) })
  if (!all) return null
  const l = all === true ? [] : all.filter(isGone), from = new Date(now.getTime() - BIN_DAYS * 864e5).toISOString(), old = l.filter((g) => g.at < from)
  // A clock that is wrong for a while does not throw anything away: it goes for good when a day later it still is over its days.
  const gone = old.filter((g) => g.over && g.over < new Date(now.getTime() - 864e5).toISOString()), first = old.filter((g) => !g.over || g.over > now.toISOString()), back = l.filter((g) => g.at >= from && g.over)
  if (gone.length || first.length || back.length) await binRun('readwrite', (s) => { for (const g of gone) s.delete(g.id); for (const g of first) s.put({ ...g, over: now.toISOString() }); for (const { over: _, ...g } of back) s.put(g) })
  return l.filter((g) => g.at >= from).sort((a, b) => b.at.localeCompare(a.at))
}

/** Tasks go back in front, with their number; another one if it was taken since. */
export const withTasks = (l: WorkItem[], back: readonly WorkItem[]): WorkItem[] => back.reduceRight<WorkItem[]>((all, i) => (all.some((x) => x.created === i.created && x.title === i.title) ? all : [all.some((x) => x.n === i.n) ? { ...i, n: Math.max(...all.map((x) => x.n)) + 1 } : i, ...all]), l)

/** False: it could not be saved, and it stays here. */
export async function bringBack(g: Gone, commit: (f: (l: WorkItem[]) => WorkItem[]) => boolean): Promise<boolean> {
  // Of a project that is not here any more, it comes back without one: in one that is gone nobody would see it.
  const alone = !!g.projectId && !loadProjects().some((p) => p.id === g.projectId), out = <T extends { projectId?: string }>(x: T): T => { if (!alone) return x; const { projectId: _, ...rest } = x; return rest as T }
  if (g.task) { const t = backAgain(out(g.task), 'm1'); if (!commit((l) => withTasks(l, [t]))) return false; taskBack(g.task, g.project) }
  if (g.issue) {
    const i = backAgain(out(g.issue), loadPerson())
    if (!(await changeIssues((l, next) => ({ issues: l.some((x) => x.guid === i.guid) ? l : [...l, l.some((x) => x.n === i.n) ? { ...i, n: next() } : i], pictures: g.pictures })))) return false
    if (g.bcf?.rows.length) await putRows(g.bcf.rows, g.bcf.wholes)
    issueBack(g.issue, g.project)
  }
  await dropGone([g.id, ...(await kept()).filter((x) => isSame(g, x)).map((x) => x.id)]); return true
}
