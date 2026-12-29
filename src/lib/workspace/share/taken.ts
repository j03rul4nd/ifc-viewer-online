// ─── Deleted by a colleague while it was in use here ─────────────────────────
// A task or an issue goes away in every computer. Here it waits in the bin like
// one's own (../work/bin), and if it was open, or something was half written in
// it, that is said: whose hand it was, the words, and the way back.

import { useSyncExternalStore } from 'react'
import { rowsOf } from '../bcf/store'
import type { Issue } from '../issues/model'
import { getPictures } from '../issues/store'
import { draft, draftsOf, keepDraft } from '../keep/draft'
import { inHand, openHere } from '../keep/place'
import { loadLog } from '../projects/gate'
import { notMoved } from './moved'
import type { Moved } from './parts'
import { bringBack, putGone, readGone, type Gone } from '../work/bin'
import type { WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'

export interface Taken { key: string; title: string; by: string; project: string; /** What was half written in it. */ text: string; /** Changed here and not sent yet. */ mine?: true; /** Not deleted: `by` has it out of the project. */ moved?: true; gone: Gone }
let list: readonly Taken[] = []
const subs = new Set<() => void>(), set = (l: readonly Taken[]): void => { list = l; subs.forEach((f) => f()) }
export const takenNow = (): readonly Taken[] => list
export const useTaken = (): readonly Taken[] => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => list, () => list)

/** The boxes of one thing: its title, its text and its conversation. */
const boxes = (key: string): string[] => [`title:${key}`, `text:${key}`, ...draftsOf(`${key}:`).map((x) => `${key}:${x}`)]
const wordsIn = (key: string): string => boxes(key).flatMap((k) => { const d = draft<string | { text?: unknown }>(k), t = typeof d === 'string' ? d : typeof d?.text === 'string' ? d.text : ''; return t.trim() || [] }).join('\n')
/** By the history that came with it. */
const whoDid = (project: string, type: 'issue_deleted' | 'task_deleted', title: string): string => loadLog().find((e) => e.type === type && e.projectId === project && (e.label === title || (type === 'issue_deleted' && e.label?.replace(/^#\d+ /, '') === title)))?.by ?? ''

/** Before they are taken out. What cannot be kept does not stop it: they are deleted. */
export async function keepTaken(project: string, name: string, issues: readonly Issue[], tasks: readonly WorkItem[], touched?: ReadonlySet<string>, moved: readonly Moved[] = []): Promise<void> {
  const at = new Date().toISOString(), one = openHere(), l: Taken[] = [], out = new Map(moved.map((m) => [m.k, m]))
  for (const i of issues) {
    const went = out.get(`i|${i.guid}`), by = went?.by ?? whoDid(project, 'issue_deleted', i.title), pictures = await getPictures(i.viewpoints.map((v) => v.guid)).catch(() => undefined), bcf = await rowsOf([i.guid]).catch(() => null), key = `i-${i.guid}`
    l.push({ key, title: i.title, by, project, text: wordsIn(key), ...(touched?.has(`i|${i.guid}`) ? { mine: true as const } : {}), ...(went ? { moved: true as const } : {}), gone: { id: key, ...(went ? { moved: true as const } : {}), at, by, title: i.title, projectId: project, project: name, issue: i, ...(pictures ? { pictures } : {}), ...(bcf?.rows.size ? { bcf: { rows: [...bcf.rows.values()], wholes: bcf.wholes } } : {}) } })
  }
  for (const w of tasks) { const went = out.get(`t|${w.created}`), by = went?.by ?? whoDid(project, 'task_deleted', w.title), key = `t-${w.created}`; l.push({ key, title: w.title, by, project, text: wordsIn(key), ...(touched?.has(`t|${w.created}`) ? { mine: true as const } : {}), ...(went ? { moved: true as const } : {}), gone: { id: `${key}-${w.n}`, ...(went ? { moved: true as const } : {}), at, by, title: w.title, projectId: project, project: name, task: w } }) }
  if (l.length) await putGone(l.map((x) => x.gone))
  const seen = l.filter((x) => x.text || x.mine || inHand(x.key) || (one && (x.key === one || x.key === `i-${one}`)))
  if (seen.length) set([...list.filter((x) => !seen.some((y) => y.key === x.key)), ...seen].slice(-3))
}
/** Somebody pressed something in one that is not there any more: it is said, with the way back. False: it is not known where it went. */
export async function sayTaken(key: string): Promise<boolean> {
  if (list.some((x) => x.key === key)) return true
  const g = (await readGone())?.find((x) => (x.issue ? `i-${x.issue.guid}` : x.task ? `t-${x.task.created}` : '') === key); if (!g) return false
  set([...list, { key, title: g.title, by: g.by, project: g.projectId ?? '', text: wordsIn(key), ...(g.moved ? { moved: true as const } : {}), gone: g }].slice(-3)); return true
}
/** Back for everybody, with its half sentence in its box. False: it could not be saved. */
export async function untake(x: Taken): Promise<boolean> {
  const ok = await bringBack(x.gone, (f) => saveWork(f(loadWork() ?? []))).catch(() => false)
  if (ok) { set(list.filter((y) => y !== x)); notMoved(x.key) }
  return ok
}
/** It stays deleted, and in the bin for thirty days. Its words have been seen. */
export function leaveTaken(x: Taken): void { for (const k of boxes(x.key)) keepDraft(k, null); set(list.filter((y) => y !== x)) }
