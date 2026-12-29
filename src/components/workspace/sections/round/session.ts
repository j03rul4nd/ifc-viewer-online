// The versions being taken in, one after another. Kept in the module and not in
// a screen, so moving around the workspace never stops one (it used to, without
// a word). Every file dropped has its line here until somebody closes it: none
// is left out in silence. Two engines at once is how a tab dies, so one waits
// for the other, and each is placed after the one before has been saved.

import { useSyncExternalStore } from 'react'
import type { IntakeProposal, Round } from '../../../../lib/workspace/round/types'
import type { GoesBack } from '../../../../lib/workspace/round/goes-back'
import type { CompleteResult, Opened, OtherModel, PrepareResult, Step } from '../../../../lib/workspace/round/prepare'
import { photosOut } from '../site/intake'
import type { Project, ProjectInput } from '../../../../lib/workspace/projects/model'
import type { Guess, PlanFile } from '../../../../lib/workspace/round/plan'
import { mayChange } from '../../../../lib/workspace/live/together'
import { holdCovers } from '../../../../lib/covers/queue'

export type Target = { projectId: string; stream: string; discipline?: string } | { newProject: ProjectInput; discipline?: string }
/** What a person said about a file: where it goes, and how that is called on screen. */
export interface Answer { to: Target; where: string; /** The app chose it, nobody said so: if it turns out to be another model, the app puts it right. */ auto?: boolean }
/** Of a file made from an older version: in it goes all the same, or as another solution. `own`: of one of another building, to a project of its own. */
export type OnBack = 'next' | 'option' | 'own'
/** One file of several: the ones for the same new project share its id until it exists. */
export interface Goal extends Answer { shared?: string; stream: string; discipline: string }
/** The files that came together, read and placed, waiting for one yes. */
export interface Plan { batch: number; files: PlanFile[]; projects: readonly Project[]; guess: Guess }

export type LineState = 'waiting' | 'opening' | 'asking' | 'working' | 'done' | 'failed'
export type Trouble = 'not-ifc' | 'cut' | 'twin' | 'gone' | 'no-room' | 'no-round' | 'no-file' | 'other-file' | 'closed' | /** This person only looks in that project. */ 'looks' | 'failed'

export interface Line {
  id: number
  name: string
  state: LineState
  /** Milliseconds, of the drop. */
  at: number
  /** The project it was dropped on: nothing to ask. */
  into?: string
  /** One set, and it stays one: all of them to the same project. */
  one?: true
  /** Came with others: they are all read first, and placed in one go. */
  batch?: number
  goal?: Goal
  /** The delivery whose round is being made, when no file was dropped. */
  make?: string
  opened?: Opened
  /** It looks older than this version. */
  older?: string
  /** Its elements are the ones of an older version: what would be lost, and waiting for an answer. */
  back?: GoesBack
  /** Its elements are of another building, and waiting for an answer. */
  other?: OtherModel
  where?: string
  step?: Step
  pct: number
  trouble?: Trouble
  /** Label of the delivery it is the same as. */
  label?: string
  /** `filled`: no version was added; the one there was has its file and its problems again. */
  result?: { projectId: string; deliveryId: string; kept: boolean; filled?: true }
}

/** The work itself, so the queue can be tested without engines. */
export interface Engine {
  open(file: File, signal: AbortSignal): Promise<Opened>
  /** What it says of itself, without keeping the file in memory. */
  look(file: File, signal: AbortSignal): Promise<Omit<PlanFile, 'key'>>
  plan(files: PlanFile[], into?: string, one?: boolean): Promise<Omit<Plan, 'batch' | 'files'>>
  /** What each file does when nobody had to be asked. */
  goals(p: Plan): Map<number, Goal>
  /** The chain of a discipline, as the project is now. */
  chain(projectId: string, discipline: string, fileName: string): string
  /** The file does not say its discipline and the project has one: as the next version of it, it could go on top of another model. */
  unsaid?(projectId: string, p: IntakeProposal): boolean
  /** The version it is older than, by their names. */
  older(projectId: string, stream: string, fileName: string): string | null
  /** It is of a project where this person only looks: its id. */
  barred?(facts: PlanFile['facts']): string | null
  /** The same file, looking only at one project. */
  within(o: Opened, projectId: string): IntakeProposal
  prepare(o: { opened: Opened; to: Target; auto?: boolean; droppedAt: number; signal: AbortSignal; onStep: (s: Step, pct: number) => void; onBack?: (x: GoesBack) => Promise<'next' | 'option' | null>; onOther?: (x: OtherModel) => Promise<OnBack | null> }): Promise<PrepareResult>
  make(projectId: string, deliveryId: string, o: { signal: AbortSignal; onStep: (s: Step, pct: number) => void }): Promise<Round | null>
  /** The version that is this very file and has lost its file or its problems, if there is one. */
  hole(facts: PlanFile['facts'], into?: string): Promise<{ projectId: string; deliveryId: string; label: string } | null>
  complete(o: { opened: Opened; projectId: string; deliveryId: string; signal: AbortSignal; onStep: (s: Step, pct: number) => void }): Promise<CompleteResult>
  trouble(err: unknown): Trouble
  /** What the line says of a place nobody had to choose. */
  place(projectId: string, label: string, stream: string | null, discipline?: string): string
}

export const isIfcName = (name: string): boolean => /\.ifc$/i.test(name)

/** How much of the wait each step is, more or less. */
const STEPS: ReadonlyArray<[Step, number]> = [['read', 2], ['rules', 40], ['ids', 5], ['model', 28], ['before', 18], ['compare', 7]]

interface Job { file?: File; make?: { projectId: string; deliveryId: string }; /** The file was chosen for this version, and it goes nowhere else. */ fill?: { projectId: string; deliveryId: string } }

export function createSession(engine: () => Promise<Engine>, onDone: (l: Line, idle: boolean) => void = () => undefined, /** Whether this person can add a version to a project. */ may: (projectId: string) => boolean = () => true) {
  let lines: readonly Line[] = []
  let seq = 0, batches = 0, busy = false, plan: Plan | null = null, planned: ((g: ReadonlyMap<number, Goal> | null) => void) | null = null
  /** The new projects of a plan that exist already, and the plans where one could not be made as said. */
  const homes = new Map<string, string>(), changed = new Set<number>()
  const jobs = new Map<number, Job>(), stops = new Map<number, AbortController>(), answers = new Map<number, (a: Answer | null) => void>()
  const backs = new Map<number, (a: OnBack | null) => void>(), subs = new Set<() => void>()
  const set = (next: readonly Line[]): void => { lines = next; subs.forEach((s) => s()) }
  const find = (id: number): Line | undefined => lines.find((l) => l.id === id)
  const change = (id: number, p: Partial<Line>): void => set(lines.map((l) => (l.id === id ? { ...l, ...p } : l)))
  const forget = (id: number): void => { jobs.delete(id); stops.delete(id); answers.delete(id); backs.delete(id) }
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
      const hole = job.fill ? null : await e.hole(opened.facts, line.into), fill = job.fill ?? hole
      if (signal.aborted) return
      if (fill) {
        const { projectId, deliveryId } = fill
        change(id, { state: 'working', opened: undefined, step: 'rules', pct: 0, where: line.where ?? e.place(projectId, hole?.label ?? '', null) })
        const r = await e.complete({ opened, projectId, deliveryId, signal, onStep })
        if (signal.aborted) return
        if (r.ok) finish(id, { projectId, deliveryId, kept: r.kept, filled: true }); else if (r.why === 'stopped') remove(id); else fail(id, r.why)
        return
      }
      // Somebody was told that nothing of it is in there, and said yes.
      let known = false
      const bar = !line.goal && !line.into && e.barred?.(opened.facts); if (bar) { fail(id, 'looks', { into: bar }); return }
      const goal = line.goal, answer = goal ? { ...goal, to: resolve(e, line.batch!, goal, line.name) } : await place(e, line, opened)
      if (signal.aborted) return
      if (!answer) { remove(id); return }
      if ('projectId' in answer.to && !may(answer.to.projectId)) { fail(id, 'looks', { into: answer.to.projectId }); return }
      const seen = find(id)?.opened?.proposal; known = seen?.kind === 'ask' && seen.candidates[0].reasons.includes('nothing-shared')
      change(id, { state: 'working', where: answer.where, opened: undefined, step: 'rules', pct: 0 })
      // Its name said it already, and somebody answered: it is not asked twice.
      const told = 'projectId' in answer.to && !!e.older(answer.to.projectId, answer.to.stream, line.name)
      const ask = (p: Pick<Line, 'back' | 'other'>): Promise<OnBack | null> => new Promise((res) => { backs.set(id, (a) => { if (find(id)) change(id, { state: 'working', back: undefined, other: undefined }); res(a) }); change(id, { state: 'asking', ...p }) })
      const onBack = async (back: GoesBack): Promise<'next' | 'option' | null> => { const a = await ask({ back }); return a === 'own' ? null : a }
      const r = await e.prepare({ opened, to: answer.to, auto: answer.auto, droppedAt: line.at, signal, onStep, ...(told ? {} : { onBack }), ...(known ? {} : { onOther: (other: OtherModel) => ask({ other }) }) })
      if (r.ok && goal?.shared) homes.set(`${line.batch}|${goal.shared}`, r.projectId)
      else if (!r.ok && goal?.shared) changed.add(line.batch!)
      if (signal.aborted) return
      if (r.ok && r.unsaved) fail(id, 'no-round', { result: { projectId: r.projectId, deliveryId: r.delivery.id, kept: r.kept } })
      else if (r.ok) finish(id, { projectId: r.projectId, deliveryId: r.delivery.id, kept: r.kept })
      else if (r.why === 'stopped') remove(id)
      else fail(id, r.why, { label: r.label, ...(r.projectId && r.deliveryId ? { result: { projectId: r.projectId, deliveryId: r.deliveryId, kept: true } } : {}) })
    } catch (err) {
      if (signal.aborted) return
      const e = await engine().catch(() => null)
      fail(id, e?.trouble(err) ?? 'failed')
    }
  }

  /** A new project is made by the first of its files that gets there. */
  function resolve(e: Engine, batch: number, g: Goal, fileName: string): Target {
    const id = g.shared && homes.get(`${batch}|${g.shared}`)
    if (!id) return g.to
    // When one of them was stopped or failed, the chains are not the ones of the plan.
    return { projectId: id, stream: changed.has(batch) ? e.chain(id, g.discipline, fileName) : g.stream, discipline: g.discipline }
  }

  /** Reads all the files that came together, places them, and asks once if there is something to ask. */
  async function together(batch: number): Promise<void> {
    const files: PlanFile[] = [], mine = (): Line[] => lines.filter((l) => l.batch === batch)
    const e = await engine()
    for (const { id } of mine().filter((l) => l.state === 'waiting')) {
      const job = jobs.get(id)
      if (!job) continue
      const ctl = new AbortController()
      stops.set(id, ctl); change(id, { state: 'opening' })
      try {
        const seen = await e.look(job.file!, ctl.signal), hole = await e.hole(seen.facts, find(id)?.into)
        const bar = !hole && !find(id)?.into && e.barred?.(seen.facts); if (bar) { fail(id, 'looks', { into: bar }); continue }
        // It completes a version there is: nothing to place, and it is done in its turn.
        if (hole && find(id)) change(id, { state: 'waiting', batch: undefined })
        else if (find(id)) { files.push({ key: id, ...seen }); change(id, { state: 'waiting' }) }
      } catch (err) { if (!ctl.signal.aborted) fail(id, e.trouble(err)) }
    }
    const left = files.filter((f) => find(f.key))
    if (!left.length) return
    const p: Plan = { batch, files: left, ...(await e.plan(left, find(left[0].key)?.into, find(left[0].key)?.one)) }
    let goals: ReadonlyMap<number, Goal> | null = null
    if (p.guess.clear) goals = e.goals(p)
    else {
      plan = p
      set(lines.map((l) => (l.batch === batch && l.state === 'waiting' ? { ...l, state: 'asking' } : l)))
      goals = await new Promise((res) => { planned = res })
      plan = null; planned = null
      // Everything else was said on that screen, the ones that could not be read too.
      for (const l of mine()) if (!goals?.has(l.id)) remove(l.id)
    }
    for (const a of p.guess.aside) if (!goals?.has(a.key) && find(a.key)) fail(a.key, 'twin', { label: a.of, ...(a.projectId && a.deliveryId ? { result: { projectId: a.projectId, deliveryId: a.deliveryId, kept: true } } : {}) })
    if (!goals) return
    const go = [...goals].flatMap(([id, goal]) => { const l = find(id); return l ? [{ ...l, state: 'waiting' as const, goal, where: goal.where }] : [] }), ids = new Set(go.map((l) => l.id)), at = lines.findIndex((l) => ids.has(l.id)), rest = lines.filter((l) => !ids.has(l.id))
    set([...rest.slice(0, Math.max(0, at)), ...go, ...rest.slice(Math.max(0, at))])
  }

  /** Where it goes: said by the drop, clear by itself, or asked. */
  function place(e: Engine, l: Line, opened: Opened): Promise<Answer | null> {
    const seen = l.into ? e.within(opened, l.into) : opened.proposal, unsaid = !!l.into && !!e.unsaid?.(l.into, seen)
    const p: IntakeProposal = unsaid && seen.kind === 'ask' ? { kind: 'new', discipline: seen.discipline, newName: seen.newName } : seen
    if (p.kind !== 'twin') {
      const doubt = p.kind === 'ask' && (!!p.candidates[0].as || p.candidates[0].reasons.some((x) => x === 'nothing-shared' || x === 'copied')), c = p.kind === 'sure' ? p.pick : l.into && p.kind === 'ask' && !doubt ? p.candidates[0] : null, near = c ?? (p.kind === 'ask' ? p.candidates.find((x) => x.as === 'next') : undefined), older = near && e.older(near.projectId, near.stream, l.name)
      if (c && !older) return Promise.resolve({ to: { projectId: c.projectId, stream: c.stream, discipline: p.discipline }, where: e.place(c.projectId, c.label, c.stream, p.discipline), auto: !l.into })
      if (older) change(l.id, { older })
      // Dropped on a project whose files carry another code, or saying it is another option: worth the one question.
      if (l.into && !older && !doubt && !unsaid && !(p.kind === 'new' && p.foreign)) {
        const stream = e.chain(l.into, p.discipline, l.name)
        return Promise.resolve({ to: { projectId: l.into, stream, discipline: p.discipline }, where: e.place(l.into, '', stream, p.discipline) })
      }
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
    if (!next) return
    busy = true
    void (next.batch !== undefined && !next.goal ? together(next.batch).catch(() => { for (const l of lines) if (l.batch === next.batch && !l.goal && l.state !== 'failed') fail(l.id, 'failed') }) : run(next.id)).finally(() => { busy = false; pump() })
  }

  return {
    get: (): readonly Line[] => lines,
    /** The question about several files, while there is one. */
    plan: (): Plan | null => plan,
    /** Which files go where, in the order they will be done; null takes none. */
    agree(goals: ReadonlyMap<number, Goal> | null): void { planned?.(goals) },
    subscribe: (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb) } },
    /** Names in order (P01 before P02), whatever order the browser gives them in. */
    take(all: readonly File[], o: { into?: string; one?: true } = {}): void {
      // Said at once and before anything is read, in one line however many they are.
      if (o.into && !may(o.into)) { if (all.length) set([...lines.filter((l) => l.trouble !== 'looks' || l.into !== o.into), { id: ++seq, name: all.length > 1 ? `${all[0].name} +${all.length - 1}` : all[0].name, at: Date.now(), pct: 0, into: o.into, state: 'failed', trouble: 'looks' }]); return }
      const files = o.into ? photosOut(all, o.into) : all
      if (!files.length) return
      const at = Date.now(), batch = files.filter((f) => isIfcName(f.name)).length > 1 ? ++batches : undefined
      const add = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).map((file): Line => {
        const id = ++seq, ok = isIfcName(file.name)
        if (ok) jobs.set(id, { file })
        return { id, name: file.name, at, pct: 0, ...(o.into ? { into: o.into } : {}), ...(o.one ? { one: o.one } : {}), ...(batch !== undefined ? { batch } : {}), ...(ok ? { state: 'waiting' as const } : { state: 'failed' as const, trouble: 'not-ifc' as const }) }
      })
      const names = new Set(files.map((f) => f.name))
      set([...lines.filter((l) => l.trouble !== 'closed' || !names.has(l.name)), ...add]); pump()
    },
    /** The round of a delivery that has none, or again. */
    make(projectId: string, deliveryId: string, name: string, where: string): void {
      if ([...jobs.values()].some((j) => j.make?.deliveryId === deliveryId)) return
      const id = ++seq
      jobs.set(id, { make: { projectId, deliveryId } })
      set([...lines.filter((l) => l.result?.deliveryId !== deliveryId), { id, name, where, make: deliveryId, at: Date.now(), pct: 0, state: 'waiting' }]); pump()
    },
    /** The file of a version that lost it, chosen by the person. */
    fill(projectId: string, deliveryId: string, file: File, where: string): void {
      const id = ++seq
      jobs.set(id, { file, fill: { projectId, deliveryId } })
      set([...lines.filter((l) => l.result?.deliveryId !== deliveryId || l.state !== 'failed'), { id, name: file.name, where, make: deliveryId, at: Date.now(), pct: 0, state: 'waiting' }]); pump()
    },
    /** Files of which nothing was saved, because the browser closed: said until somebody closes the line. */
    lost(all: ReadonlyArray<{ name: string; at: number }>): void {
      // Already here again: it was dropped while this was being found out.
      const files = all.filter((f) => !lines.some((l) => l.name === f.name))
      if (files.length) set([...lines, ...files.map((f): Line => ({ id: ++seq, name: f.name, at: f.at, pct: 0, state: 'failed', trouble: 'closed' }))])
    },
    answer(id: number, a: Answer | null): void { const f = answers.get(id); answers.delete(id); f?.(a) },
    answerBack(id: number, a: OnBack | null): void { const f = backs.get(id); backs.delete(id); f?.(a) },
    /** Stops it, or takes its line away once it has ended. Nothing is half saved: prepare says so. */
    close(id: number): void {
      stops.get(id)?.abort()
      const f = answers.get(id), back = backs.get(id)
      remove(id); f?.(null); back?.(null)
    },
  }
}
export type Session = ReturnType<typeof createSession>

// ── The one of the workspace ──────────────────────────────────────────────────

let listener: (l: Line, idle: boolean) => void = () => undefined
/** The shell decides where to go when one ends. */
export const onLineDone = (f: typeof listener): (() => void) => { listener = f; return () => { if (listener === f) listener = () => undefined } }
export const session = createSession(() => import('./engine').then((m) => m.engine), (l, idle) => listener(l, idle), mayChange)
holdCovers(() => session.get().some((l) => l.state === 'opening' || l.state === 'working'))
export const useLines = (): readonly Line[] => useSyncExternalStore(session.subscribe, session.get, session.get)
