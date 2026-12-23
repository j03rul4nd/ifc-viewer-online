// The versions being taken in, one after another. Kept in the module and not in
// a screen, so moving around the workspace never stops one (it used to, without
// a word). Every file dropped has its line here until somebody closes it: none
// is left out in silence. Two engines at once is how a tab dies, so one waits
// for the other, and each is placed after the one before has been saved.

import { useSyncExternalStore } from 'react'
import type { IntakeProposal, IntakeReason, Round } from '../../../../lib/workspace/round/types'
import type { Opened, PrepareResult, Step } from '../../../../lib/workspace/round/prepare'
import type { ProjectInput } from '../../../../lib/workspace/projects/model'

export type Target = { projectId: string; stream: string; discipline?: string } | { newProject: ProjectInput; discipline?: string }
/** What a person said about a file: where it goes, and how that is called on screen. */
export interface Answer { to: Target; where: string }

export type LineState = 'waiting' | 'opening' | 'asking' | 'working' | 'done' | 'failed'
export type Trouble = 'not-ifc' | 'cut' | 'twin' | 'gone' | 'no-room' | 'failed'

export interface Line {
  id: number
  name: string
  state: LineState
  /** Milliseconds, of the drop. */
  at: number
  /** The project it was dropped on: nothing to ask. */
  into?: string
  /** Came with others: what is clear for one is not asked again for the rest. */
  batch?: boolean
  /** The delivery whose round is being made, when no file was dropped. */
  make?: string
  opened?: Opened
  where?: string
  step?: Step
  pct: number
  trouble?: Trouble
  /** Label of the delivery it is the same as. */
  label?: string
  result?: { projectId: string; deliveryId: string; kept: boolean }
}

/** The work itself, so the queue can be tested without engines. */
export interface Engine {
  open(file: File, signal: AbortSignal): Promise<Opened>
  /** The same file, looking only at one project. */
  within(o: Opened, projectId: string): IntakeProposal
  prepare(o: { opened: Opened; to: Target; droppedAt: number; signal: AbortSignal; onStep: (s: Step, pct: number) => void }): Promise<PrepareResult>
  make(projectId: string, deliveryId: string, o: { signal: AbortSignal; onStep: (s: Step, pct: number) => void }): Promise<Round | null>
  trouble(err: unknown): Trouble
  /** What the line says of a place nobody had to choose. */
  place(projectId: string, label: string): string
}

/** Strong enough to go on without a click when several files came together. */
const SURE: readonly IntakeReason[] = ['same-elements', 'same-code', 'same-project-id']
export const isIfcName = (name: string): boolean => /\.ifc$/i.test(name)

/** How much of the wait each step is, more or less. */
const STEPS: ReadonlyArray<[Step, number]> = [['read', 2], ['rules', 40], ['ids', 5], ['model', 28], ['before', 18], ['compare', 7]]

interface Job { file?: File; make?: { projectId: string; deliveryId: string } }

export function createSession(engine: () => Promise<Engine>, onDone: (l: Line, idle: boolean) => void = () => undefined) {
  let lines: readonly Line[] = []
  let seq = 0, busy = false, agreed = false
  const jobs = new Map<number, Job>(), stops = new Map<number, AbortController>(), answers = new Map<number, (a: Answer | null) => void>()
  const subs = new Set<() => void>()
  const set = (next: readonly Line[]): void => { lines = next; subs.forEach((s) => s()) }
  const find = (id: number): Line | undefined => lines.find((l) => l.id === id)
  const change = (id: number, p: Partial<Line>): void => set(lines.map((l) => (l.id === id ? { ...l, ...p } : l)))
  const forget = (id: number): void => { jobs.delete(id); stops.delete(id); answers.delete(id) }
  const remove = (id: number): void => { forget(id); set(lines.filter((l) => l.id !== id)) }
  const fail = (id: number, trouble: Trouble, more: Partial<Line> = {}): void => { forget(id); change(id, { state: 'failed', trouble, opened: undefined, ...more }) }

  async function run(id: number): Promise<void> {
    const job = jobs.get(id)!, ctl = new AbortController(), { signal } = ctl
    stops.set(id, ctl)
    // Two steps can run at once: what is said is the furthest one, and the bar never goes back.
    const at: Partial<Record<Step, number>> = {}
    const onStep = (step: Step, pct: number): void => {
      const l = find(id)
      if (signal.aborted || !l) return
      at[step] = Math.max(at[step] ?? 0, Math.min(100, pct))
      const all = STEPS.reduce((n, [s, w]) => n + (w * (at[s] ?? 0)) / 100, 0), furthest = [...STEPS].reverse().find(([s]) => s in at)![0]
      const next = { step: furthest, pct: Math.max(l.pct, Math.round(all)) }
      if (next.step !== l.step || next.pct !== l.pct) change(id, next)
    }
    try {
      const e = await engine()
      if (signal.aborted) return
      if (job.make) {
        change(id, { state: 'working', pct: 0 })
        const { projectId, deliveryId } = job.make, r = await e.make(projectId, deliveryId, { signal, onStep })
        if (signal.aborted) return
        if (r) finish(id, { projectId, deliveryId, kept: true }); else fail(id, 'failed')
        return
      }
      change(id, { state: 'opening' })
      const opened = await e.open(job.file!, signal), line = find(id)
      if (signal.aborted || !line) return
      const answer = await place(e, line, opened)
      if (signal.aborted) return
      if (!answer) { remove(id); return }
      agreed = true
      change(id, { state: 'working', where: answer.where, opened: undefined, step: 'rules', pct: 0 })
      const r = await e.prepare({ opened, to: answer.to, droppedAt: line.at, signal, onStep })
      if (signal.aborted) return
      if (r.ok) finish(id, { projectId: r.projectId, deliveryId: r.delivery.id, kept: r.kept })
      else if (r.why === 'stopped') remove(id)
      else fail(id, r.why, { label: r.label, ...(r.projectId && r.deliveryId ? { result: { projectId: r.projectId, deliveryId: r.deliveryId, kept: true } } : {}) })
    } catch (err) {
      if (signal.aborted) return
      const e = await engine().catch(() => null)
      fail(id, e?.trouble(err) ?? 'failed')
    }
  }

  /** Where it goes: said by the drop, clear after the first of several, or asked. */
  function place(e: Engine, l: Line, opened: Opened): Promise<Answer | null> {
    const p = l.into ? e.within(opened, l.into) : opened.proposal
    if (p.kind !== 'twin') {
      const c = l.into ? (p.kind === 'sure' ? p.pick : p.kind === 'ask' ? p.candidates[0] : null) : p.kind === 'sure' && l.batch && agreed && p.pick.reasons.some((r) => SURE.includes(r)) ? p.pick : null
      if (c) return Promise.resolve({ to: { projectId: c.projectId, stream: c.stream, discipline: p.discipline }, where: e.place(c.projectId, c.label) })
      // Dropped on a project whose files carry another code: worth the one question.
      if (l.into && !(p.kind === 'new' && p.foreign)) return Promise.resolve({ to: { projectId: l.into, stream: '', discipline: p.discipline }, where: e.place(l.into, '') })
    }
    return new Promise((res) => { answers.set(l.id, res); change(l.id, { state: 'asking', opened: { ...opened, proposal: p } }) })
  }

  function finish(id: number, result: NonNullable<Line['result']>): void {
    forget(id); change(id, { state: 'done', result, pct: 100, opened: undefined })
    onDone(find(id)!, !lines.some((l) => l.state === 'waiting'))
  }

  function pump(): void {
    if (busy) return
    const next = lines.find((l) => l.state === 'waiting')
    if (!next) { agreed = false; return }
    busy = true
    void run(next.id).finally(() => { busy = false; pump() })
  }

  return {
    get: (): readonly Line[] => lines,
    subscribe: (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb) } },
    /** Names in order (P01 before P02), whatever order the browser gives them in. */
    take(files: readonly File[], o: { into?: string } = {}): void {
      const at = Date.now(), batch = files.filter((f) => isIfcName(f.name)).length > 1
      const add = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).map((file): Line => {
        const id = ++seq, ok = isIfcName(file.name)
        if (ok) jobs.set(id, { file })
        return { id, name: file.name, at, pct: 0, ...(o.into ? { into: o.into } : {}), ...(batch ? { batch } : {}), ...(ok ? { state: 'waiting' as const } : { state: 'failed' as const, trouble: 'not-ifc' as const }) }
      })
      set([...lines, ...add]); pump()
    },
    /** The round of a delivery that has none, or again. */
    make(projectId: string, deliveryId: string, name: string, where: string): void {
      if ([...jobs.values()].some((j) => j.make?.deliveryId === deliveryId)) return
      const id = ++seq
      jobs.set(id, { make: { projectId, deliveryId } })
      set([...lines.filter((l) => l.result?.deliveryId !== deliveryId), { id, name, where, make: deliveryId, at: Date.now(), pct: 0, state: 'waiting' }]); pump()
    },
    answer(id: number, a: Answer | null): void { const f = answers.get(id); answers.delete(id); f?.(a) },
    /** Stops it, or takes its line away once it has ended. Nothing is half saved: prepare says so. */
    close(id: number): void {
      stops.get(id)?.abort()
      const f = answers.get(id)
      remove(id); f?.(null)
    },
  }
}
export type Session = ReturnType<typeof createSession>

// ── The one of the workspace ──────────────────────────────────────────────────

let listener: (l: Line, idle: boolean) => void = () => undefined
/** The shell decides where to go when one ends. */
export const onLineDone = (f: typeof listener): (() => void) => { listener = f; return () => { if (listener === f) listener = () => undefined } }
export const session = createSession(() => import('./engine').then((m) => m.engine), (l, idle) => listener(l, idle))
export const useLines = (): readonly Line[] => useSyncExternalStore(session.subscribe, session.get, session.get)
