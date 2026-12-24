// For the tests only: takes a case through the app as a person would, one file
// after another, with the real engines behind it (../../round/test-kit), and
// finds in its answers the things the truth speaks of.

import { clearDbs, engines, installBrowser, storage } from '../../round/test-kit'
import type { ClashRun, RoundClash } from '../../round-clash/types'
import type { ProjectCheck, Delivery, Project } from '../../projects/model'
import type { Round } from '../../round/types'
import { filesOf, type Case, type Step, type StepClash } from './cases'
import type { Model } from './ifc'

type Mods = typeof import('../../round/prepare') & Pick<typeof import('../../projects/store'), 'loadProjects' | 'changeProjects'> & Pick<typeof import('../../projects/model'), 'createProject'> & Pick<typeof import('../../round-clash/run'), 'runRoundClash'>
let mods: Mods | null = null
/** What was in the files, as the search tells it. */
export type Seen = Parameters<NonNullable<Parameters<typeof import('../../round-clash/run')['runRoundClash']>[0]['onSeen']>>[0]
type Handler = (e: { data: unknown }) => void

/** Once per test file, before anything else. The search for clashes runs in its own worker module too. */
export async function install(): Promise<void> {
  // Node finds the engine by itself. Not with vi.mock: the names of the classes are looked up one by one, and a mock throws on the ones that are not there.
  const { IfcAPI } = await import('web-ifc')
  IfcAPI.prototype.SetWasmPath = () => undefined
  await installBrowser({ validator: () => import('../../../../workers/validator.worker'), ids: () => import('../../../../workers/ids.worker') })
  const g = globalThis as unknown as Record<string, unknown>
  // The IDS is read with the parser of the browser.
  if (!g.DOMParser) { const jsdom = 'jsdom', { JSDOM } = (await import(/* @vite-ignore */ jsdom)) as { JSDOM: new (t: string) => { window: { DOMParser: unknown } } }; g.DOMParser = new JSDOM('').window.DOMParser }
  await import('../../../../workers/round-clash.worker')
  const clash = g.onmessage as Handler, said = g.postMessage as (m: { id?: string }) => void, Other = g.Worker as new (u: URL) => object
  let hear: ((m: unknown) => void) | null = null
  const waiting = new Map<string, (m: unknown) => void>()
  g.postMessage = (m: { id?: string }) => { if (!m.id) hear?.(m); else (waiting.get(m.id) ?? said)(m) }
  class Clash {
    onmessage: Handler | null = null
    onerror: unknown = null
    private dead = false
    terminate(): void { this.dead = true }
    postMessage(data: unknown): void { queueMicrotask(() => { hear = (m) => { if (!this.dead) this.onmessage?.({ data: m }) }; clash({ data }) }) }
  }
  // This one checks once and is thrown away: every start is the module again.
  let times = 0
  const ids = new URL('../../../../workers/ids.worker.ts', import.meta.url).pathname
  class Ids {
    onmessage: Handler | null = null
    onerror: unknown = null
    private dead = false
    private ready = (async () => { await import(/* @vite-ignore */ `${ids}?time=${++times}`); return g.onmessage as Handler })()
    terminate(): void { this.dead = true }
    postMessage(data: { id: string }): void { void this.ready.then((run) => { waiting.set(data.id, (m) => { if (!this.dead) this.onmessage?.({ data: m }) }); run({ data }) }) }
  }
  g.Worker = function (url: URL) { return /round-clash/.test(String(url)) ? new Clash() : /ids\.worker/.test(String(url)) ? new Ids() : new Other(url) }
  mods = { ...await import('../../round/prepare'), ...await import('../../projects/store'), ...await import('../../projects/model'), ...await import('../../round-clash/run') }
}

/** What the app has after one version of every discipline that brought one. */
export interface Arrived {
  step: Step
  version: number
  project: Project
  /** By file, in the order they came. */
  rounds: Array<{ model: Model; delivery: Delivery; round: Round }>
  run: ClashRun | null
  seen: Seen | null
  /** The delivery the search for clashes was asked from. */
  last: Delivery
}

/** Plays a case from the first version to the last; `then` runs after each one, before the next arrives. */
export async function play(c: Case, then: (now: Arrived, before: Arrived | null) => Promise<void> | void): Promise<void> {
  const m = mods!
  clearDbs(); storage.clear(); m.changeProjects(() => []); engines.started = []; engines.fail = {}; engines.hold = null
  const check: ProjectCheck = c.ids ? { kind: 'ids', name: 'requisitos.ids', xml: c.ids } : { kind: 'profile', id: 'quality' }
  let projectId = '', before: Arrived | null = null
  m.changeProjects((l) => { const [list, p] = m.createProject(l, { name: c.name, check }); projectId = p!.id; return list })
  const project = (): Project => m.loadProjects().find((p) => p.id === projectId)!
  for (const step of c.expected.steps) {
    const rounds: Arrived['rounds'] = []
    for (const f of filesOf(c, step.to)) {
      const r = await m.prepareRound({ opened: await m.openFile(new File([Buffer.from(f.text, 'latin1')], f.name)), to: { projectId, stream: f.m.d }, by: 'Ana', droppedAt: Date.now() })
      if (!r.ok) throw new Error(`${f.name}: ${r.why}`)
      rounds.push({ model: f.m, delivery: r.delivery, round: r.round })
    }
    const last = rounds[rounds.length - 1].delivery
    let seen: Seen | null = null
    const run = c.models.some((x) => x.d === 'M') ? await m.runRoundClash({ project: project(), deliveryId: last.id, onSeen: (s) => { seen = s } }) : null
    const now: Arrived = { step, version: step.to, project: project(), rounds, run, seen, last }
    await then(now, before)
    before = now
  }
}

const pair = (a: string, b: string): string => [a, b].sort().join('~')
/** Which crossing of the search each one of the truth is, by its two GlobalIds (the ones it had in that version) and, when they are on several elements, by its depth. -1 = it is not there. */
export function indexesOf(run: ClashRun, truth: readonly StepClash[], when: 'before' | 'now'): Map<StepClash, number> {
  const out = new Map<StepClash, number>(), free = new Map<string, number[]>()
  run.clashes.forEach((x, i) => { const k = pair(x.a.g, x.b.g); free.set(k, [...(free.get(k) ?? []), i]) })
  const far = (t: StepClash, x: RoundClash): number => Math.abs((x.depth ?? 0) - (t[when] ?? 0))
  for (const t of truth) {
    const id = (e: StepClash['a']): string => (when === 'before' ? e.was ?? e.g : e.g), list = free.get(pair(id(t.a), id(t.b))) ?? []
    const best = [...list].sort((p, q) => far(t, run.clashes[p]) - far(t, run.clashes[q]))[0] ?? -1
    out.set(t, best)
    if (best >= 0) list.splice(list.indexOf(best), 1)
  }
  return out
}
/** Is it in that version? A copy has no depth, and is told by its state. */
export const wasThere = (t: StepClash): boolean => (t.kind === 'duplicate' ? t.state !== 'new' : t.before !== null)
export const isThere = (t: StepClash): boolean => (t.kind === 'duplicate' ? t.state === 'new' || t.state === 'same' : t.now !== null)
