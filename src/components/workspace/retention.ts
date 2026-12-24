// ─── After paying: first value, then reasons to come back ────────────────────
// Pure helpers behind the paid welcome and the overview. Every number comes
// from the workspace's own data (projects, jobs, certificates, activity); the
// one estimate (hours saved) uses the same named assumptions as the gain
// calculator, so the two screens never disagree.

import { GAIN_ASSUMPTIONS, GAIN_DEFAULTS } from './gain'
import type { WorkspaceData } from './sample-data'

export type SetupStepId = 'project' | 'job' | 'certificate'

/**
 * The three steps that get a new subscriber to their first proof of value,
 * in order. "Done" is read from the data, never ticked by hand, so the list
 * cannot claim progress that did not happen.
 */
export function setupSteps(data: WorkspaceData): { id: SetupStepId; done: boolean }[] {
  return [
    { id: 'project', done: data.projects.length > 0 },
    { id: 'job', done: data.jobs.some((j) => j.status === 'done') },
    { id: 'certificate', done: data.certificates.some((c) => !c.revoked) },
  ]
}

/** The first step not done yet, or null when setup is complete. */
export function nextSetupStep(data: WorkspaceData): SetupStepId | null {
  return setupSteps(data).find((s) => !s.done)?.id ?? null
}

export interface ValueSoFar {
  /** Model versions checked (each version added to a project is checked). */
  checks: number
  /** Issues closed between consecutive versions. */
  issuesFixed: number
  /** Certificates issued and not revoked. */
  certificates: number
  /** Cloud jobs that finished. */
  jobsDone: number
  /** Estimate: manual review hours the checks replaced. */
  hoursSaved: number
}

export function valueSoFar(data: WorkspaceData): ValueSoFar {
  const versions = data.projects.flatMap((p) => p.versions)
  const checks = versions.length
  const hoursPerCheck = GAIN_DEFAULTS.reviewHours * GAIN_ASSUMPTIONS.automatedShare
  return {
    checks,
    issuesFixed: versions.reduce((n, v) => n + v.fixedIssues, 0),
    certificates: data.certificates.filter((c) => !c.revoked).length,
    jobsDone: data.jobs.filter((j) => j.status === 'done').length,
    hoursSaved: Math.round(checks * hoursPerCheck * 10) / 10,
  }
}

const DAY = 86_400_000
const toTime = (s: string) => Date.parse(s.length <= 10 ? `${s}T00:00:00Z` : `${s.replace(' ', 'T')}Z`)

/** Whole days since the last thing anyone did in the workspace; null with no activity. */
export function daysSinceActivity(data: WorkspaceData, today: string): number | null {
  const times = data.activity.map((a) => toTime(a.at)).filter(Number.isFinite)
  if (times.length === 0) return null
  return Math.max(0, Math.floor((toTime(today) - Math.max(...times)) / DAY))
}

/** After this many quiet days the overview opens with a "welcome back". */
export const DORMANT_AFTER_DAYS = 21

/** Credits left after the jobs the account usually runs: how many more of its typical job fit. */
export function runsLeft(data: WorkspaceData): number | null {
  const done = data.jobs.filter((j) => j.status === 'done' && j.credits > 0)
  if (done.length === 0) return null
  const avg = done.reduce((n, j) => n + j.credits, 0) / done.length
  return Math.floor(data.account.credits.balance / avg)
}

// The post-checkout welcome is shown once, on the next visit to the overview.
const WELCOME_KEY = 'ws.planWelcome'

export function markPlanWelcome(plan: string, store: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try { store?.setItem(WELCOME_KEY, plan) } catch { /* private mode: no welcome, nothing breaks */ }
}

export function readPlanWelcome(store: Pick<Storage, 'getItem'> | null = safeStorage()): string | null {
  try { return store?.getItem(WELCOME_KEY) ?? null } catch { return null }
}

export function clearPlanWelcome(store: Pick<Storage, 'removeItem'> | null = safeStorage()): void {
  try { store?.removeItem(WELCOME_KEY) } catch { /* ignore */ }
}

function safeStorage(): Storage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null } catch { return null }
}
