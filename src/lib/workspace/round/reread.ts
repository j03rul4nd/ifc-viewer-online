// ─── What was read of a file, read once more ─────────────────────────────────
// A copy that was brought back had the file of a version and not what had been
// read of it: its pieces had no name, and the pages said that there were none.
// Read again from the file, one at a time, in the background; meanwhile the pages
// say that it is being read and never that it is not there.

import { useEffect, useSyncExternalStore } from 'react'
import { useRestored } from '../keep/state'
import type { Delivery, Project } from '../projects/model'
import { newest } from '../projects/lines'
import { keptFile } from '../projects/store'
import { hasSnapshot } from './store'

/** Bigger ones wait for somebody to open the version: reading them takes the whole computer. */
const SELF = 150 * 1024 * 1024
let state: { busy: ReadonlySet<string>; ended: number } = { busy: new Set(), ended: 0 }, last: Promise<unknown> = Promise.resolve()
const subs = new Set<() => void>(), tried = new Set<string>()
const set = (busy: Iterable<string>, ended: number): void => { state = { busy: new Set(busy), ended }; subs.forEach((f) => f()) }
const subscribe = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
/** `busy`: versions that are being read or wait for it. `ended` changes when one more has its pieces: look again. */
export const useRereads = (): typeof state => useSyncExternalStore(subscribe, () => state, () => state)

/** Those that have their file and not their pieces. Each one once: what cannot be read is not tried for ever. */
export async function rereadMissing(list: ReadonlyArray<Pick<Delivery, 'id' | 'fileId'> & Delivery>): Promise<void> {
  for (const d of list) {
    if (state.busy.has(d.id) || tried.has(d.id) || !d.fileId) continue
    const f = await keptFile(d.fileId).catch(() => null)
    if (!f || f.size > SELF || (await hasSnapshot(d.id)) || state.busy.has(d.id) || tried.has(d.id)) continue
    tried.add(d.id); set([...state.busy, d.id], state.ended)
    last = last.then(async () => {
      let ok = false
      try { const { modelOf } = await import('./prepare'); ok = !!(await modelOf(d, undefined)).snapshot } catch { /* it is said as before: there is none */ }
      set([...state.busy].filter((x) => x !== d.id), state.ended + Number(ok))
    })
  }
}
/** The page of a project: its last versions have their pieces, or they are read. */
export function useReread(project: Project): void { const back = useRestored(); useEffect(() => { if (back) for (const d of project.deliveries) tried.delete(d.id); void rereadMissing(newest(project)).catch(() => undefined) }, [project, back]) }
export const rereadsEnded = (): Promise<unknown> => last
