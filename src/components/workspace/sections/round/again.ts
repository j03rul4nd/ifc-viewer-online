// A round is made again by itself when the version before it is another one: it
// was deleted, or it went to another project. Apart from the queue of ./session,
// which opens what it finishes: nobody asked to go anywhere. One at a time, and
// never while a file is being taken in.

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

/** `once`: not again by itself for the same versions, so what cannot be done is not tried for ever. */
export function compareAgain(project: Project, deliveryId: string, once = false): void {
  const key = `${deliveryId}|${project.deliveries.map((x) => x.id).join()}`
  if (state[deliveryId] === 'working' || (once && tried.has(key))) return
  tried.add(key); set(deliveryId, 'working')
  last = last.then(async () => {
    await quiet()
    const { makeRound } = await import('../../../../lib/workspace/round/prepare'), made = await makeRound(project.id, deliveryId)
    const here = loadProjects().some((p) => p.id === project.id && p.deliveries.some((d) => d.id === deliveryId))
    ended++; set(deliveryId, made || !here ? undefined : 'failed')
  }).catch(() => set(deliveryId, 'failed'))
}
/** For separate(): the versions that have another one before them now. */
export const remake = (projectId: string, deliveryId: string): void => { const p = loadProjects().find((x) => x.id === projectId); if (p) compareAgain(p, deliveryId) }

/** After deleting a version. `before`: the project with it. */
export async function versionGone(before: Project, d: Delivery): Promise<void> {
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
  if (latestIn(before, streamOf(d))?.id !== d.id) return
  await last
  ;(await import('./clash/alone')).searchArrived([{ projectId: before.id, deliveryId: newest.id, kept: true }])
}
