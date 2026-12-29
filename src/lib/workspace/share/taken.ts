// ─── Deleted by a colleague while it was in use here ─────────────────────────
// A task or an issue goes away in every computer. Here it waits in the bin like
// one's own (../work/bin), and if it was open, or something was half written in
// it, that is said: whose hand it was, the words, and the way back.

import { useSyncExternalStore } from 'react'
import { rowsOf } from '../bcf/store'
import type { Issue } from '../issues/model'
import { getPictures, storedIssues } from '../issues/store'
import { draft, draftsOf } from '../keep/draft'
import { inHand, openHere } from '../keep/place'
import { loadLog, loadPerson } from '../projects/gate'
import { putIn } from './home'
import { goneKey, notMoved, onWent, sayBack } from './moved'
import type { Moved } from './parts'
import { bringBack, isAlive, putGone, readGone, type Gone } from '../work/bin'
import type { WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'

export interface Taken { key: string; title: string; by: string; project: string; /** What was half written in it. */ text: string; /** Changed here and not sent yet. */ mine?: true; /** Not deleted: `by` has it out of the project. */ moved?: true; /** Not deleted and not out: it is in this other project of the company. */ to?: string; /** Absent of one that is only in another place. */ gone?: Gone }
let list: readonly Taken[] = []
const subs = new Set<() => void>(), set = (l: readonly Taken[]): void => { list = l; subs.forEach((f) => f()) }
export const takenNow = (): readonly Taken[] => list
export const useTaken = (): readonly Taken[] => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => list, () => list)

/** The boxes of one thing: its title, its text and its conversation. */
const boxes = (key: string): string[] => [`title:${key}`, `text:${key}`, /* The page of an issue, before 28 December. */ ...(key[0] === 'i' ? [`text:issue:${key.slice(2)}`, `note:${key.slice(2)}`] : []), ...draftsOf(`${key}:`).map((x) => `${key}:${x}`)]
export const wordsIn = (key: string): string => boxes(key).flatMap((k) => { const d = draft<string | { text?: unknown }>(k), t = typeof d === 'string' ? d : typeof d?.text === 'string' ? d.text : ''; return t.trim() || [] }).join('\n')
/** By the history that came with it. Its title may have changed here after it was deleted there; before 28 December only the title was written. */
const whoDid = (project: string, type: 'issue_deleted' | 'task_deleted', title: string, key: string): string => loadLog().find((e) => e.type === type && e.projectId === project && (e.thing ? e.thing === key : e.label === title || (type === 'issue_deleted' && e.label?.replace(/^#\d+ /, '') === title)))?.by ?? ''

/** It is open here, or somebody is about to change it. */
export const isOpen = (key: string): boolean => { const one = openHere(); return !!one && (key === one || key === `i-${one}`) }
const inUse = (key: string): boolean => inHand(key) || isOpen(key)
/** Of longer ago, whoever comes back reads it in the bell: a card for each move of a morning would cover the page. */
const JUST_NOW = 36e5
const wentAt = new Map<string, string>()
// Said once for each move: the old project and the new one both tell of it.
onWent((x) => {
  if ((wentAt.get(x.key) ?? '') >= x.at) return
  wentAt.set(x.key, x.at); const text = wordsIn(x.key), left = list.filter((y) => y.key !== x.key), old = !!x.mine && Date.now() - Date.parse(x.at) > JUST_NOW; if (!inUse(x.key) && (!text || old)) { if (left.length < list.length) set(left); return }
  set([...left, { key: x.key, title: x.title, by: x.by, project: x.to!, to: x.to!, text }].slice(-3))
})

/** What a sheet says at its top, where nothing that is being written is under it: it needs no card. */
const sheets = new Map<string, number>()
export const saidInSheet = (key: string): boolean => sheets.has(key)
export function sayInSheet(key: string): () => void { sheets.set(key, (sheets.get(key) ?? 0) + 1); set([...list]); return () => { const n = (sheets.get(key) ?? 1) - 1; if (n) sheets.set(key, n); else sheets.delete(key); set(list.filter((x) => x.key !== key || !x.to)) } }

/** `keys`, `i|guid` or `t|created`, have just come from the company: of what is here again it is not said any more that it is out or deleted. Whoever deleted it is told who brought it back. Before the bin forgets them (../work/bin, `notGone`). */
export async function hereAgain(project: string, name: string, keys: ReadonlySet<string>): Promise<void> {
  const is = (x: { key: string }): boolean => keys.has(x.key.replace('-', '|')), bin = keys.size ? (await readGone() ?? []).filter((g) => is({ key: goneKey(g) })) : []
  if (!bin.length && !list.some((x) => x.gone && is(x))) return
  const issues = await storedIssues() ?? [], work = loadWork() ?? [], back = list.filter((x) => x.gone && is(x) && isAlive(x.gone, issues, work))
  if (back.length) set(list.filter((x) => !back.includes(x)))
  sayBack(project, name, bin.filter((g) => !g.moved && isAlive(g, issues, work)), issues, work)
}

/** Before they are taken out. What cannot be kept does not stop it: they are deleted. */
export async function keepTaken(project: string, name: string, issues: readonly Issue[], tasks: readonly WorkItem[], touched?: ReadonlySet<string>, moved: readonly Moved[] = []): Promise<void> {
  const at = new Date().toISOString(), l: Array<Taken & { gone: Gone }> = [], out = new Map(moved.map((m) => [m.k, m]))
  for (const i of issues) {
    const went = out.get(`i|${i.guid}`), by = went?.by ?? whoDid(project, 'issue_deleted', i.title, `i-${i.guid}`), pictures = await getPictures(i.viewpoints.map((v) => v.guid)).catch(() => undefined), bcf = await rowsOf([i.guid]).catch(() => null), key = `i-${i.guid}`
    l.push({ key, title: i.title, by, project, text: wordsIn(key), ...(touched?.has(`i|${i.guid}`) ? { mine: true as const } : {}), ...(went ? { moved: true as const } : {}), gone: { id: key, ...(went ? { moved: true as const, ...(went.to ? { to: went.to } : {}) } : {}), at, by, title: i.title, projectId: project, project: name, issue: went ? putIn(i, project, { at: went.at, by: went.by }) : i, ...(pictures ? { pictures } : {}), ...(bcf?.rows.size ? { bcf: { rows: [...bcf.rows.values()], wholes: bcf.wholes } } : {}) } })
  }
  for (const w of tasks) { const went = out.get(`t|${w.created}`), by = went?.by ?? whoDid(project, 'task_deleted', w.title, `t-${w.created}`), key = `t-${w.created}`; l.push({ key, title: w.title, by, project, text: wordsIn(key), ...(touched?.has(`t|${w.created}`) ? { mine: true as const } : {}), ...(went ? { moved: true as const } : {}), gone: { id: `${key}-${w.n}`, ...(went ? { moved: true as const, ...(went.to ? { to: went.to } : {}) } : {}), at, by, title: w.title, projectId: project, project: name, task: went ? putIn(w, project, { at: went.at, by: went.by }) : w } }) }
  if (l.length) await putGone(l.map((x) => x.gone))
  // Whoever does it knows it. Of what goes to another project of the company, ./moved says it, whichever of the two is heard first.
  const seen = l.filter((x) => x.by.trim().toLowerCase() !== loadPerson().trim().toLowerCase() && !out.get(x.key.replace('-', '|'))?.to).filter((x) => x.text || x.mine || inUse(x.key))
  if (seen.length) set([...list.filter((x) => !seen.some((y) => y.key === x.key)), ...seen].slice(-3))
}
/** Somebody pressed something in one that is not there any more: it is said, with the way back. False: it is not known where it went. */
export async function sayTaken(key: string): Promise<boolean> {
  if (list.some((x) => x.key === key)) return true
  const g = (await readGone())?.find((x) => goneKey(x) === key); if (!g) return false
  set([...list, { key, title: g.title, by: g.by, project: g.projectId ?? '', text: wordsIn(key), ...(g.moved ? { moved: true as const } : {}), gone: g }].slice(-3)); return true
}
/** Back for everybody, with its half sentence in its box. False: it could not be saved. */
export async function untake(x: Taken): Promise<boolean> {
  const ok = !!x.gone && await bringBack(x.gone, (f) => saveWork(f(loadWork() ?? []))).catch(() => false)
  if (ok) { set(list.filter((y) => y !== x)); notMoved(x.key) }
  return ok
}
/** It stays as it is, and what was half written is not thrown away: it waits in its box, in the thing where it is now or if it comes back. */
export const leaveTaken = (x: Taken): void => set(list.filter((y) => y !== x))
