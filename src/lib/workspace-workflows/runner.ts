// ─── Guided workflows: running one ───────────────────────────────────────────
// Pure functions over a run: a snapshot of the template's steps plus which are
// done. Steps tick by hand or on their own when their signal is present.

import type { SignalId, WorkflowStep, WorkflowTemplate } from './templates'

export interface WorkflowRun {
  id: string
  templateId: string
  title: string
  builtIn: boolean
  steps: WorkflowStep[]
  done: string[]
  startedAt: string
  finishedAt?: string
}

export function startRun(t: WorkflowTemplate, now = new Date(), id = `run-${now.getTime().toString(36)}`): WorkflowRun {
  return { id, templateId: t.id, title: t.title, builtIn: t.builtIn, steps: t.steps.map((s) => ({ ...s })), done: [], startedAt: now.toISOString() }
}

/** Steps done by hand or by their signal. */
export function doneSteps(run: WorkflowRun, signals: ReadonlySet<SignalId>): Set<string> {
  const out = new Set(run.done)
  for (const s of run.steps) if (s.signal && signals.has(s.signal)) out.add(s.id)
  return out
}

export interface RunProgress { done: number; total: number; pct: number; next: WorkflowStep | null; complete: boolean }

export function progress(run: WorkflowRun, signals: ReadonlySet<SignalId>): RunProgress {
  const d = doneSteps(run, signals)
  const total = run.steps.length
  const done = run.steps.filter((s) => d.has(s.id)).length
  const next = run.steps.find((s) => !d.has(s.id)) ?? null
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0, next, complete: total > 0 && next === null }
}

export function toggleStep(run: WorkflowRun, stepId: string): WorkflowRun {
  if (!run.steps.some((s) => s.id === stepId)) return run
  const done = run.done.includes(stepId) ? run.done.filter((x) => x !== stepId) : [...run.done, stepId]
  return { ...run, done }
}

/** Marks a run finished when every step is done (by hand or signal). */
export function settle(run: WorkflowRun, signals: ReadonlySet<SignalId>, now = new Date()): WorkflowRun {
  const p = progress(run, signals)
  if (p.complete && !run.finishedAt) return { ...run, finishedAt: now.toISOString() }
  if (!p.complete && run.finishedAt) { const { finishedAt: _f, ...rest } = run; return rest }
  return run
}

/** Saves a run (with its steps as they are now) as the user's own template. */
export function templateFromRun(run: WorkflowRun, title: string, id = `own-${Date.now().toString(36)}`): WorkflowTemplate {
  const t = title.trim() || run.title
  return { id, title: t, summary: '', builtIn: false, steps: run.steps.map((s) => ({ ...s })) }
}

/** Where a step's button goes inside the workspace or the site. */
export function stepHref(step: WorkflowStep): string {
  return step.target.kind === 'url' ? step.target.href : `/workspace/${step.target.section}`
}
