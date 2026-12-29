// An import can be undone when its window is closed too: what each issue was is
// kept in the bin, for as many days. What somebody touched after is theirs: it
// stays as it is, and is named.

import { readIssue, type Issue } from '../issues/model'
import { tagOf } from '../share/number'
import { changeIssues, storedIssues } from '../issues/store'
import type { Did } from '../issues/papers'
import { joinEvents } from '../projects/gate'
import { BIN_DAYS, binRun, dropGone, putGone, type Gone } from '../work/bin'
import type { Whole } from './kept'
import { dropRows, putRows, rowsOf, type Row } from './store'

export interface Trace {
  /** `b-…`: in the bin, beside what was deleted. */
  id: string; at: string; by: string; file: string
  fresh: number; back: number; changed: number
  was: Issue[]; now: Issue[]
  /** The pictures that others took the place of. */
  pictures: Record<string, string>
  /** Whose rows were written, and how the ones that were here were. */
  wrote: string[]; rows: Row[]; wholes: Whole[]
  /** Of the issues where nothing changed, what was known when it was in (`knownOf`): their row goes back only if no other file came or went since. */
  knew: Record<string, string>
  gone: Gone[]
  /** What came attached, and when it was all in. */
  papers: Did[]; until: string
}
export type Undone = { ok: false } | { ok: true; /** How many are as before. */ n: number; stay: Issue[] }

/** The same, in whatever order its fields were written. */
const canon = (v: unknown): string => JSON.stringify(v, (_, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x))

export const knownOf = (r: Row | undefined): string => canon(r?.known ?? [])

export async function undoImport(t: Trace): Promise<Undone> {
  const here = await storedIssues(); if (!here) return { ok: false }
  const now = new Map(t.now.map((i) => [i.guid, canon(readIssue(i))])), was = new Map(t.was.map((i) => [i.guid, i])), at = new Map(here.map((i) => [i.guid, i]))
  /** Touched or deleted after: not ours to move any more. */
  const later = new Set([...now].flatMap(([g, s]) => { const i = at.get(g); return i && canon(i) === s ? [] : [g] }))
  if (t.papers.length && !(await (await import('../issues/papers')).undoPapers(t.papers, t.until, later))) return { ok: false }
  const other = new Map(t.now.flatMap((i) => i.viewpoints.map((v) => [v.guid, i.guid] as const)))
  const ok = await changeIssues((l) => {
    for (const i of l) if (now.has(i.guid) && canon(i) !== now.get(i.guid)) later.add(i.guid)
    return { issues: l.flatMap((i) => (!now.has(i.guid) || later.has(i.guid) ? [i] : was.get(i.guid) ?? [])), pictures: Object.fromEntries(Object.entries(t.pictures).filter(([v]) => !later.has(other.get(v) ?? ''))) }
  })
  if (!ok) return { ok: false }
  const rows = (await rowsOf(Object.keys(t.knew)).catch(() => null))?.rows, mine = t.wrote.filter((g) => !later.has(g) && (now.has(g) || (!!rows && knownOf(rows.get(g)) === t.knew[g]))), had = new Map(t.rows.map((r) => [r.guid, r])), gone = t.gone.filter((g) => g.issue && !later.has(g.issue.guid))
  await dropRows(mine.filter((g) => !had.has(g))); await putRows(mine.flatMap((g) => had.get(g) ?? []), t.wholes)
  if (gone.length) { await putGone(gone); joinEvents(gone.map((g) => ({ type: 'issue_deleted', thing: `i-${g.issue!.guid}`, at: g.at, by: g.by, ...(g.projectId ? { projectId: g.projectId } : {}), ...(g.project ? { project: g.project } : {}), label: `${tagOf(g.issue!)}${g.issue!.title}` }))) }
  await dropGone([t.id])
  return { ok: true, n: [...now.keys()].filter((g) => !later.has(g)).length, stay: t.now.flatMap((i) => (later.has(i.guid) && at.get(i.guid)) || []) }
}

const MOST = 10
const isTrace = (v: unknown): v is Trace => { const t = v as Trace; return !!t && typeof t.id === 'string' && t.id.startsWith('b-') && typeof t.at === 'string' && typeof t.file === 'string' && [t.was, t.now, t.wrote, t.rows, t.wholes, t.gone, t.papers].every(Array.isArray) }
/** The last one first. */
export async function traces(now = new Date()): Promise<Trace[]> {
  const all = await binRun<unknown[]>('readonly', (s, out) => { const r = typeof IDBKeyRange === 'undefined' ? s.getAll() : s.getAll(IDBKeyRange.bound('b-', 'b-\uffff')); r.onsuccess = () => out(r.result) }), from = new Date(now.getTime() - BIN_DAYS * 864e5).toISOString()
  return Array.isArray(all) ? all.filter(isTrace).filter((t) => t.at >= from).sort((a, b) => b.at.localeCompare(a.at)) : []
}
/** False: there was no room, and "Undo" is only in the window. */
export async function keepTrace(t: Trace): Promise<boolean> {
  const l = await traces(new Date(t.at)), over = l.slice(MOST - 1).map((x) => x.id), ok = !!(await binRun('readwrite', (s) => { for (const id of over) s.delete(id); s.put(t) }))
  if (ok) await dropGone([]); return ok
}
