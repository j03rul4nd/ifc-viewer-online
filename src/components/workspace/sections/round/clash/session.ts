// The searches for clashes. Kept in the module, as ../session: changing tab or
// section never stops one. One at a time, and never while a version is being
// taken in: two engines at once is how a tab dies.

import { useEffect, useSyncExternalStore } from 'react'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import type { Project } from '../../../../../lib/workspace/projects/model'

export interface Job { state: 'waiting' | 'working' | 'failed'; step: 'read' | 'cross' | 'group'; pct: number; /** The file being read. */ name?: string }
type Progress = Pick<Job, 'step' | 'pct' | 'name'>
export interface ClashEngine {
  run(i: { project: Project; deliveryId: string; signal: AbortSignal; onProgress: (p: Progress) => void }): Promise<ClashRun>
  load(deliveryId: string): Promise<ClashRun | null>
  drop(deliveryIds: readonly string[]): Promise<void>
  /** Resolves when nothing else heavy is going on. */
  quiet(signal: AbortSignal): Promise<void>
  /** The delivery may be deleted while its clashes are looked for. */
  exists(projectId: string, deliveryId: string): boolean
}

export function createClashes(engine: () => Promise<ClashEngine>) {
  let jobs: Readonly<Record<string, Job | undefined>> = {}, runs: Readonly<Record<string, ClashRun | null | undefined>> = {}
  let last: Promise<unknown> = Promise.resolve()
  const stops = new Map<string, AbortController>(), asked = new Set<string>(), subs = new Set<() => void>()
  const tell = (): void => subs.forEach((s) => s())
  const setJob = (id: string, j: Job | undefined): void => { jobs = { ...jobs, [id]: j }; tell() }
  const setRun = (id: string, r: ClashRun | null): void => { runs = { ...runs, [id]: r }; tell() }

  async function work(project: Project, id: string, ctl: AbortController): Promise<void> {
    const { signal } = ctl
    try {
      const e = await engine()
      await e.quiet(signal)
      if (signal.aborted) return
      setJob(id, { state: 'working', step: 'read', pct: 0 })
      const run = await e.run({ project, deliveryId: id, signal, onProgress: (p) => { if (!signal.aborted && stops.get(id) === ctl) setJob(id, { state: 'working', ...p }) } })
      if (!e.exists(project.id, id)) { await e.drop([id]); return }
      if (!signal.aborted) setRun(id, run)
    } catch {
      if (!signal.aborted) { stops.delete(id); setJob(id, { state: 'failed', step: 'read', pct: 0 }) }
    } finally {
      if (stops.get(id) === ctl) { stops.delete(id); setJob(id, undefined) }
    }
  }
  return {
    subscribe: (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } },
    job: (id: string): Job | undefined => jobs[id],
    /** undefined while it is looked for in this browser. */
    run: (id: string): ClashRun | null | undefined => runs[id],
    /** What was found the last time, if it is still kept. */
    read(id: string): void {
      if (asked.has(id)) return
      asked.add(id)
      void engine().then((e) => e.load(id)).catch(() => null).then((r) => { if (runs[id] === undefined) setRun(id, r) })
    },
    /** They changed under it: read again the ones that were on show. */
    again(ids: readonly string[]): void {
      for (const id of ids) if (asked.has(id) && !stops.has(id)) void engine().then((e) => e.load(id)).catch(() => null).then((r) => { if (!stops.has(id)) setRun(id, r) })
    },
    start(project: Project, id: string): void {
      if (stops.has(id)) return
      const ctl = new AbortController()
      stops.set(id, ctl); setJob(id, { state: 'waiting', step: 'read', pct: 0 })
      last = last.then(() => (ctl.signal.aborted ? undefined : work(project, id, ctl)))
    },
    stop(id: string): void {
      const ctl = stops.get(id)
      stops.delete(id); ctl?.abort(); setJob(id, undefined)
    },
  }
}

export const clashes = createClashes(() => import('./engine').then((m) => m.engine))

export function useClashRun(deliveryId: string): { run: ClashRun | null | undefined; job: Job | undefined } {
  useEffect(() => clashes.read(deliveryId), [deliveryId])
  const run = useSyncExternalStore(clashes.subscribe, () => clashes.run(deliveryId), () => null)
  const job = useSyncExternalStore(clashes.subscribe, () => clashes.job(deliveryId), () => undefined)
  return { run, job }
}
