// ─── Quality Gate: local history per model and "what got worse" ──────────────
// Every gate result is recorded under its package and model key (the ISO 19650
// name stem without revision, else the file name stem). One entry per file
// hash: re-evaluating the same bytes (new waiver, edited policy) replaces it.
// The comparison is always against the previous *different* file.

import type { CheckOutcome, GateCheck, GateOutcome, GateResult } from './gate'
import type { SubmissionReport } from '../delivery/submission'
import type { KvStore } from './policy-store'

export const MAX_HISTORY = 20

export interface GateHistoryEntry {
  sha256: string
  file: string
  evaluatedAt: string
  outcome: GateOutcome
  policyVersion: number
  fingerprint: string
  checks: { id: string; kind: GateCheck['kind']; outcome: CheckOutcome; actual: number | null }[]
}

/** Model identity across revisions: naming stem, else file name without extension and trailing revision. */
export function modelKey(report: Pick<SubmissionReport, 'file' | 'naming'>): string {
  if (report.naming?.stem) return report.naming.stem
  return report.file.name.replace(/\.[^.]+$/, '').replace(/[-_ .](?:rev|r|v|p|c)\d{1,3}$/i, '').toLowerCase() || report.file.name
}

const key = (pkg: string, model: string): string => `ifc-gate-history:${pkg}:${model}`

function kv(s?: KvStore): KvStore | null {
  if (s) return s
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}

export function loadHistory(pkg: string, model: string, s?: KvStore): GateHistoryEntry[] {
  try {
    const v = JSON.parse(kv(s)?.getItem(key(pkg, model)) ?? '[]')
    return Array.isArray(v) ? v.filter((e) => e && typeof e.sha256 === 'string' && Array.isArray(e.checks)) : []
  } catch { return [] }
}

export function toEntry(r: GateResult): GateHistoryEntry | null {
  if (!r.file || r.outcome === 'processing_error') return null
  return {
    sha256: r.file.sha256, file: r.file.name, evaluatedAt: r.evaluatedAt, outcome: r.outcome,
    policyVersion: r.policy.version, fingerprint: r.fingerprint,
    checks: r.checks.map((c) => ({ id: c.id, kind: c.kind, outcome: c.outcome, actual: c.actual })),
  }
}

/**
 * Records the result; returns the history, newest first. Same file hash
 * replaces its entry in place (keeps its first-seen order); a new file goes on top.
 */
export function recordGate(pkg: string, model: string, r: GateResult, s?: KvStore): GateHistoryEntry[] {
  const e = toEntry(r)
  const prev = loadHistory(pkg, model, s)
  if (!e) return prev
  const i = prev.findIndex((x) => x.sha256 === e.sha256)
  const next = i >= 0 ? prev.map((x, k) => (k === i ? e : x)) : [e, ...prev].slice(0, MAX_HISTORY)
  try { kv(s)?.setItem(key(pkg, model), JSON.stringify(next)) } catch { /* quota or private mode */ }
  return next
}

export function clearHistory(pkg: string, model: string, s?: KvStore): void {
  try { kv(s)?.removeItem(key(pkg, model)) } catch { /* private mode */ }
}

export type CheckChange = 'worse' | 'better' | 'new_fail' | 'fixed'

export interface GateComparison {
  previous: GateHistoryEntry
  outcomeFrom: GateOutcome
  outcomeTo: GateOutcome
  /** -1 got worse, 0 same, 1 got better. */
  direction: -1 | 0 | 1
  changes: { id: string; change: CheckChange; from: number | null; to: number | null }[]
}

const RANK: Record<GateOutcome, number> = { approved: 4, approved_with_observations: 3, pending_review: 2, rejected: 1, processing_error: 0 }
const failing = (o: CheckOutcome | undefined) => o === 'fail' || o === 'missing'

/** The score improves upward; every other measured value is a failure count and improves downward. */
export function compareGate(cur: GateHistoryEntry, history: GateHistoryEntry[]): GateComparison | null {
  const idx = history.findIndex((h) => h.sha256 === cur.sha256)
  const previous = (idx >= 0 ? history.slice(idx + 1) : history).find((h) => h.sha256 !== cur.sha256)
  if (!previous) return null
  const changes: GateComparison['changes'] = []
  for (const c of cur.checks) {
    const p = previous.checks.find((x) => x.id === c.id)
    if (!p) continue
    if (failing(c.outcome) && !failing(p.outcome)) changes.push({ id: c.id, change: 'new_fail', from: p.actual, to: c.actual })
    else if (!failing(c.outcome) && failing(p.outcome)) changes.push({ id: c.id, change: 'fixed', from: p.actual, to: c.actual })
    else if (c.actual !== null && p.actual !== null && c.actual !== p.actual) {
      const up = c.actual > p.actual
      changes.push({ id: c.id, change: up === (c.kind === 'min_score') ? 'better' : 'worse', from: p.actual, to: c.actual })
    }
  }
  const d = RANK[cur.outcome] - RANK[previous.outcome]
  return { previous, outcomeFrom: previous.outcome, outcomeTo: cur.outcome, direction: d < 0 ? -1 : d > 0 ? 1 : 0, changes }
}
