// A round is made again by itself when the version before it is another one: it
// was deleted, or it went to another project. Apart from the queue of ./session,
// which opens what it finishes: nobody asked to go anywhere. One at a time, and
// never while a file is being taken in. The same queue checks again the versions
// that were checked with other rules, when somebody asks for it.

import { useSyncExternalStore } from 'react'
import { latestIn, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../../lib/workspace/projects/store'
import { following, withCounts } from '../../../../lib/workspace/round/stale'
import { dropSiteModels } from '../../../../lib/evidence/store'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { session } from './session'

export type Again = 'working' | 'failed'
let state: Readonly<Record<string, Again | undefined>> = {}, ended = 0, last: Promise<unknown> = Promise.resolve()
const subs = new Set<() => void>(), tried = new Set<string>()
const set = (id: string, s: Again | undefined): void => { state = { ...state, [id]: s }; subs.forEach((f) => f()) }
const subscribe = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useAgain = (deliveryId: string): Again | undefined => useSyncExternalStore(subscribe, () => state[deliveryId], () => undefined)
/** How many were made again: a list that shows rounds reads them once more. */
export const useAgainEnded = (): number => useSyncExternalStore(subscribe, () => ended, () => 0)

const HEAVY = new Set(['opening', 'working', 'waiting'])
const quiet = (): Promise<void> => new Promise((resolve) => {
  const busy = (): boolean => session.get().some((l) => HEAVY.has(l.state))
  if (!busy()) { resolve(); return }
  const off = session.subscribe(() => { if (!busy()) { off(); resolve() } })
})

/** One thing at a time in this queue, and never while a file is being taken in: two at once would each compare with a version that the other is changing. */
export function inTurn<T>(f: () => Promise<T>): Promise<T> { const r = last.then(quiet).then(f); last = r.catch(() => undefined); return r }

/** `once`: not again by itself for the same versions, so what cannot be done is not tried for ever. */
export function compareAgain(project: Project, deliveryId: string, once = false, /** The version before is checked with the rules of now, however big it is. */ causes = false): void {
  const key = `${deliveryId}|${project.deliveries.map((x) => x.id).join()}`
  if (state[deliveryId] === 'working' || (once && tried.has(key))) return
  tried.add(key); set(deliveryId, 'working')
  last = last.then(async () => {
    await quiet()
    const { makeRound } = await import('../../../../lib/workspace/round/prepare'), made = await makeRound(project.id, deliveryId, { causes })
    const here = loadProjects().some((p) => p.id === project.id && p.deliveries.some((d) => d.id === deliveryId))
    ended++; set(deliveryId, made || !here ? undefined : 'failed')
  }).catch(() => set(deliveryId, 'failed'))
}
/** For separate(): the versions that have another one before them now. */
export const remake = (projectId: string, deliveryId: string): void => { const p = loadProjects().find((x) => x.id === projectId); if (p) compareAgain(p, deliveryId) }

// ── The rules of the project changed, and its versions are checked with them ──

export type NotChecked = 'gone' | 'no-file' | 'no-room' | 'failed'
/** `left`: the ones still to do. `done`: they can go back in one press. `bad`: they keep what they said. */
export interface Checking { left: number; back?: true; done: string[]; bad: Array<{ id: string; why: NotChecked }>; /** Going back did not work for some. */ stuck?: true }
let checks: Readonly<Record<string, Checking | undefined>> = {}
const tell = (projectId: string, c: Checking | undefined): void => { checks = { ...checks, [projectId]: c }; subs.forEach((f) => f()) }
export const useChecking = (projectId: string): Checking | undefined => useSyncExternalStore(subscribe, () => checks[projectId], () => undefined)
/** Said and seen. Each version keeps its earlier result in its own page. */
export const checkingSeen = (projectId: string): void => { if (checks[projectId]?.left === 0) tell(projectId, undefined) }

/** The round of a version speaks of its check: with another one it is made again, and the ones compared with it too. */
async function roundsOf(projectId: string, id: string): Promise<void> {
  const { makeRound } = await import('../../../../lib/workspace/round/prepare'), p = loadProjects().find((x) => x.id === projectId)
  for (const x of p ? [id, ...following(p, id).map((d) => d.id)] : []) await makeRound(projectId, x).catch(() => null)
}
/** One after another: what `one` says of each goes in the state, whatever happens. */
function queue(projectId: string, ids: readonly string[], back: boolean, one: (id: string) => Promise<NotChecked | 'done'>): void {
  if (checks[projectId]?.left || !ids.length) return
  tell(projectId, { left: ids.length, done: [], bad: [], ...(back ? { back: true } : {}) }); ids.forEach((id) => set(id, 'working'))
  for (const id of ids) last = last.then(async () => {
    await quiet()
    const is = await one(id).catch(() => 'failed' as const)
    if (is === 'done') await roundsOf(projectId, id).catch(() => undefined)
    const c = checks[projectId]!, left = c.left - 1
    ended++; set(id, undefined)
    if (!back) tell(projectId, is === 'done' ? { ...c, left, done: [...c.done, id] } : { ...c, left, bad: [...c.bad, { id, why: is }] })
    else { const stuck = c.stuck || is !== 'done'; tell(projectId, left || stuck ? { ...c, left, ...(stuck ? { stuck: true } : {}) } : undefined) }
  })
}
export const checkNow = (projectId: string, ids: readonly string[]): void => queue(projectId, ids, false, async (id) => (await import('../../../../lib/workspace/round/recheck')).recheck(projectId, id))
export const checkBack = (projectId: string, ids: readonly string[]): void => queue(projectId, ids, true, async (id) => ((await (await import('../../../../lib/workspace/round/recheck')).backToBefore(projectId, id)) ? 'done' : 'gone'))

/** After deleting a version. `before`: the project with it. `search`: false when no search for clashes ever saw it. */
export async function versionGone(before: Project, d: Delivery, search = true): Promise<void> {
  if (isSiteOn()) await import('../../../../lib/evidence/seats').then((m) => m.keepWord(before, d)).catch(() => undefined)
  await dropSiteModels([d.id])
  const next = following(before, d.id)
  if (next.length) {
    // Until they are compared nothing is said of what is new or fixed in them.
    changeProjects((l) => l.map((p) => (p.id === before.id ? withCounts([before], p) : p)))
    for (const x of next) remake(before.id, x.id)
  }
  const newest = latestIn(loadProjects().find((p) => p.id === before.id) ?? before, streamOf(d))
  if (!newest || newest.id === d.id) return
  await (await import('../../../../lib/workspace/round/store')).keepKnownIds(newest.id)
  const [{ changeIssues }, { withoutVersion }] = await Promise.all([import('../../../../lib/workspace/issues/store'), import('../../../../lib/workspace/round/issues')])
  await changeIssues((l) => ({ issues: withoutVersion(l, before, d, newest.label) }))
  // It was the current one: what is known of its clashes, in every discipline, was against it.
  if (!search || latestIn(before, streamOf(d))?.id !== d.id) return
  await last
  ;(await import('./clash/alone')).searchArrived([{ projectId: before.id, deliveryId: newest.id, kept: true }])
}
