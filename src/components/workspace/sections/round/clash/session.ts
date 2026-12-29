// The searches for clashes. Kept in the module, as ../session: changing tab or
// section never stops one. One at a time, and never while a version is being
// taken in: two engines at once is how a tab dies.

import { CLASH_CAME } from '../../../../../lib/workspace/round-clash/store'
import { ofPresent } from '../../../../../lib/workspace/round-affected/present'
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import type { Signs } from '../../../../../lib/evidence/seats'
import { useSigns } from '../../../../../lib/evidence/useSigns'
import { movedSince, reseat } from '../../../../../lib/workspace/round-clash/place'
import { crossed, isOfNow, sidesOf, type Step } from '../../../../../lib/workspace/round-clash/run'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { holdCovers } from '../../../../../lib/covers/queue'

const NO_SIGNS: Signs = new Map()

export interface Job { state: 'waiting' | 'working' | 'failed'; step: Step; pct: number; /** The file being read. */ name?: string }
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
  let found = 0, last: Promise<unknown> = Promise.resolve()
  const stops = new Map<string, AbortController>(), whose = new Map<string, string>(), asked = new Set<string>(), subs = new Set<() => void>()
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
      if (!signal.aborted) { found++; setRun(id, run) }
    } catch {
      if (!signal.aborted) { stops.delete(id); setJob(id, { state: 'failed', step: 'read', pct: 0 }) }
    } finally {
      if (stops.get(id) === ctl) { stops.delete(id); setJob(id, undefined) }
    }
  }
  return {
    subscribe: (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } },
    job: (id: string): Job | undefined => jobs[id],
    /** How many searches have ended with an answer: who counts clashes reads again. */
    found: (): number => found,
    /** Projects, joined: the same text while nothing changes. */
    looking: (): string => [...new Set([...stops.keys()].map((id) => whose.get(id)!))].join('|'),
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
      stops.set(id, ctl); whose.set(id, project.id); setJob(id, { state: 'waiting', step: 'read', pct: 0 })
      last = last.then(() => (ctl.signal.aborted ? undefined : work(project, id, ctl)))
    },
    stop(id: string): void {
      const ctl = stops.get(id)
      stops.delete(id); ctl?.abort(); setJob(id, undefined)
    },
  }
}

export const clashes = createClashes(() => import('./engine').then((m) => m.engine))
holdCovers(() => !!clashes.looking())
if (typeof addEventListener === 'function') addEventListener(CLASH_CAME, (e) => clashes.again([(e as CustomEvent<string>).detail]))

export const useClashesFound = (): number => useSyncExternalStore(clashes.subscribe, clashes.found, () => 0)
/** The projects whose clashes are being looked for now. */
export function useLooking(): ReadonlySet<string> {
  const said = useSyncExternalStore(clashes.subscribe, clashes.looking, () => '')
  return useMemo(() => new Set(said.split('|').filter(Boolean)), [said])
}

/**
 * The clashes of a version as it is now: its own search or, when it is of these
 * very versions, the one that another discipline of the project asked for.
 * `jobId`: the search going on, to stop it.
 */
export function useClashRun(project: Project | undefined, deliveryId: string): { run: ClashRun | null | undefined; job: Job | undefined; jobId: string; /** Where the models are moved to today. */ signs: ReadonlyMap<string, string>; /** One of them is not where it was in `run`: its measures are of before. */ placed: boolean } {
  const all = useMemo(() => { const l = project ? sidesOf(project, deliveryId).map((d) => d.id) : []; return [deliveryId, ...l.filter((id) => id !== deliveryId)] }, [project, deliveryId])
  useEffect(() => all.forEach((id) => clashes.read(id)), [all])
  const signs = useSigns(project, useMemo(() => (project ? sidesOf(project, deliveryId) : []), [project, deliveryId]))
  const found = useSyncExternalStore(clashes.subscribe, () => signs && runOfNow(all, clashes.run, signs), () => null), run = useMemo(() => ofPresent(found, project), [found, project])
  const jobId = useSyncExternalStore(clashes.subscribe, () => jobOfNow(all, clashes.job), () => deliveryId)
  const job = useSyncExternalStore(clashes.subscribe, () => clashes.job(jobId), () => undefined)
  return { run, job, jobId, signs: signs ?? NO_SIGNS, placed: !!run && movedSince(run, all, signs ?? NO_SIGNS) }
}
/** `all`: the version, and the others it is crossed with. Undefined while one that could have it is still being read. */
export function runOfNow(all: readonly string[], get: (id: string) => ClashRun | null | undefined, signs: Signs = NO_SIGNS): ClashRun | null | undefined {
  const own = get(all[0])
  if (own && isOfNow(own, all, signs)) return reseat(own, signs)
  const got = all.slice(1).map(get), one = got.find((r) => r && isOfNow(r, all, signs))
  if (one) return reseat(one, signs)
  // The same versions with a model in another place: it is of before, and it is said. It is not that nobody has looked.
  return got.includes(undefined) ? undefined : own && crossed(own, all) ? own : got.find((r) => r && crossed(r, all)) ?? own
}
/** One that goes on counts more than one that failed. */
export const jobOfNow = (all: readonly string[], get: (id: string) => Job | undefined): string => all.find((id) => { const j = get(id); return j && j.state !== 'failed' }) ?? all[0]
