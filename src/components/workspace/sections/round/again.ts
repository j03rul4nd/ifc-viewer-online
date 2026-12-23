// A round is made again by itself when the version before it is another one: it
// was deleted, or it went to another project. Apart from the queue of ./session,
// which opens what it finishes: nobody asked to go anywhere. One at a time, and
// never while a file is being taken in.

import { useSyncExternalStore } from 'react'
import { latestIn, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../../lib/workspace/projects/store'
import { following, withCounts } from '../../../../lib/workspace/round/stale'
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
  const next = following(before, d.id)
  if (next) {
    // Until it is compared nothing is said of what is new or fixed in it.
    changeProjects((l) => l.map((p) => (p.id === before.id && p.deliveries.some((x) => x.id === next.id) ? withCounts([before], p) : p)))
    remake(before.id, next.id)
    return
  }
  const newest = latestIn(loadProjects().find((p) => p.id === before.id) ?? before, streamOf(d))
  if (newest && newest.id !== d.id) await (await import('../../../../lib/workspace/round/store')).keepKnownIds(newest.id)
}
