// ─── Quality Gate: policy → outcome for one model revision ───────────────────
// Pure. Takes the evidence a check already produced (the delivery
// SubmissionReport: Health Score, IDS, naming, failing validator rules, plus
// optional clash counts) and a versioned policy, and returns one of five
// outcomes with the reason for every check. No React, no stores, no network:
// it runs the same in the browser, in the MCP engine and in the server runner.
//
// The result binds three things with a fingerprint: the exact IFC bytes
// (file sha256), the exact policy (policy fingerprint) and the time. It is
// evidence that a check ran — never a certification of compliance.
// See docs/product/QUALITY_GATE.md and DECISIONS.md D-38.

import { canonicalJson, sha256Hex } from '../certify/canonical'
import type { SubmissionReport } from '../delivery/submission'

export const GATE_POLICY_KIND = 'ifc-quality-gate-policy'
export const GATE_RESULT_KIND = 'ifc-quality-gate-result'
export const GATE_RESULT_VERSION = 1

/** Approved / approved with observations / rejected / human review / could not run. */
export type GateOutcome = 'approved' | 'approved_with_observations' | 'rejected' | 'pending_review' | 'processing_error'

/** blocking: a failure rejects. observation: a failure is listed but does not reject. review: a failure needs a person. */
export type GateSeverity = 'blocking' | 'observation' | 'review'

export type GateCheck =
  | { id: string; kind: 'min_score'; min: number; severity: GateSeverity }
  | { id: string; kind: 'ids_pass'; severity: GateSeverity }
  | { id: string; kind: 'naming'; severity: GateSeverity }
  /** A validator rule (e.g. RULE_DUPLICATE_GUID) must not fail more than `max` times. */
  | { id: string; kind: 'rule_max'; ruleId: string; max: number; severity: GateSeverity }
  /** Open clashes (after exclusions) must not exceed `max`. */
  | { id: string; kind: 'clash_max'; max: number; severity: GateSeverity }

export interface GatePolicy {
  kind: typeof GATE_POLICY_KIND
  id: string
  /** Bumped by the owner on every edit; results record it. */
  version: number
  name: string
  checks: GateCheck[]
}

/** A justified exception: the check still runs, its failure no longer counts. */
export interface GateWaiver {
  checkId: string
  reason: string
  by: string
  at: string
  /** ISO date; an expired waiver is ignored. */
  expires?: string
}

export interface GateEvidence {
  report: SubmissionReport | null
  /** Open clash count after exclusions, when a clash run is part of the evidence. */
  clashes?: { open: number } | null
  /** Validator rules that were switched off in the run: no failures there proves nothing. */
  notRun?: readonly string[]
  /** Set when the check itself crashed (unreadable file, worker died). */
  processingError?: string
}

export type CheckOutcome = 'pass' | 'fail' | 'waived' | 'missing'

export interface GateCheckResult {
  id: string
  kind: GateCheck['kind']
  severity: GateSeverity
  outcome: CheckOutcome
  /** Measured value, when there is one (score, failures, clashes). */
  actual: number | null
  /** Threshold the policy asked for. */
  expected: number | null
  waiver?: GateWaiver
}

export interface GateResult {
  kind: typeof GATE_RESULT_KIND
  version: number
  outcome: GateOutcome
  policy: { id: string; version: number; fingerprint: string }
  file: { name: string; sha256: string } | null
  evaluatedAt: string
  checks: GateCheckResult[]
  error?: string
  fingerprint: string
}

const SEVERITIES: readonly GateSeverity[] = ['blocking', 'observation', 'review']

/** Returns the reasons a policy is unusable; empty when it is fine. */
export function validatePolicy(p: GatePolicy): string[] {
  const errs: string[] = []
  if (p.kind !== GATE_POLICY_KIND) errs.push('kind')
  if (!p.id) errs.push('id')
  if (!Number.isInteger(p.version) || p.version < 1) errs.push('version')
  if (!Array.isArray(p.checks) || p.checks.length === 0) errs.push('checks')
  const seen = new Set<string>()
  for (const c of p.checks ?? []) {
    if (!c.id || seen.has(c.id)) errs.push(`check id ${c.id || '(empty)'}`)
    seen.add(c.id)
    if (!SEVERITIES.includes(c.severity)) errs.push(`severity ${c.id}`)
    if (c.kind === 'min_score' && !(c.min >= 0 && c.min <= 100)) errs.push(`min ${c.id}`)
    if ((c.kind === 'rule_max' || c.kind === 'clash_max') && !(Number.isInteger(c.max) && c.max >= 0)) errs.push(`max ${c.id}`)
    if (c.kind === 'rule_max' && !c.ruleId) errs.push(`ruleId ${c.id}`)
  }
  return errs
}

export async function policyFingerprint(p: GatePolicy): Promise<string> {
  return sha256Hex(canonicalJson(p))
}

function activeWaiver(waivers: GateWaiver[], checkId: string, at: string): GateWaiver | undefined {
  return waivers.find((w) => w.checkId === checkId && w.reason.trim() !== '' && (!w.expires || w.expires > at))
}

function measure(c: GateCheck, ev: GateEvidence): { pass: boolean | null; actual: number | null; expected: number | null } {
  const r = ev.report
  switch (c.kind) {
    case 'min_score': {
      const v = r?.score?.value ?? null
      return { pass: v === null ? null : v >= c.min, actual: v, expected: c.min }
    }
    case 'ids_pass': {
      if (!r?.ids || r.ids.error) return { pass: null, actual: null, expected: 0 }
      return { pass: r.ids.failed === 0, actual: r.ids.failed, expected: 0 }
    }
    case 'naming': {
      if (!r?.naming) return { pass: null, actual: null, expected: 0 }
      return { pass: r.naming.state === 'pass', actual: r.naming.issues.length, expected: 0 }
    }
    case 'rule_max': {
      if (!r || ev.notRun?.includes(c.ruleId)) return { pass: null, actual: null, expected: c.max }
      const n = r.fixes.find((f) => f.ruleId === c.ruleId)?.count ?? 0
      return { pass: n <= c.max, actual: n, expected: c.max }
    }
    case 'clash_max': {
      const open = ev.clashes?.open
      if (open === undefined || open === null) return { pass: null, actual: null, expected: c.max }
      return { pass: open <= c.max, actual: open, expected: c.max }
    }
  }
}

/**
 * Evaluate a policy. Order of precedence:
 * processing error → rejected (any blocking fail) → pending review (a review
 * check failed or any check had no evidence) → approved with observations →
 * approved. Missing evidence never approves silently.
 */
export async function evaluateGate(policy: GatePolicy, evidence: GateEvidence, waivers: GateWaiver[] = [], evaluatedAt = new Date().toISOString()): Promise<GateResult> {
  const fp = await policyFingerprint(policy)
  const file = evidence.report ? { name: evidence.report.file.name, sha256: evidence.report.file.sha256 } : null
  const checks: GateCheckResult[] = policy.checks.map((c) => {
    const m = measure(c, evidence)
    let outcome: CheckOutcome = m.pass === null ? 'missing' : m.pass ? 'pass' : 'fail'
    const w = outcome === 'fail' ? activeWaiver(waivers, c.id, evaluatedAt) : undefined
    if (w) outcome = 'waived'
    return { id: c.id, kind: c.kind, severity: c.severity, outcome, actual: m.actual, expected: m.expected, ...(w ? { waiver: w } : {}) }
  })

  let outcome: GateOutcome
  const policyErrors = validatePolicy(policy)
  if (evidence.processingError || !evidence.report || policyErrors.length > 0) outcome = 'processing_error'
  else if (checks.some((c) => c.outcome === 'fail' && c.severity === 'blocking')) outcome = 'rejected'
  else if (checks.some((c) => (c.outcome === 'fail' && c.severity === 'review') || c.outcome === 'missing')) outcome = 'pending_review'
  else if (checks.some((c) => c.outcome === 'fail' || c.outcome === 'waived')) outcome = 'approved_with_observations'
  else outcome = 'approved'

  const error = evidence.processingError ?? (!evidence.report ? 'no evidence' : policyErrors.length ? `invalid policy: ${policyErrors.join(', ')}` : undefined)
  const body = {
    kind: GATE_RESULT_KIND as typeof GATE_RESULT_KIND,
    version: GATE_RESULT_VERSION,
    outcome,
    policy: { id: policy.id, version: policy.version, fingerprint: fp },
    file,
    evaluatedAt,
    checks,
    ...(error ? { error } : {}),
  }
  return { ...body, fingerprint: await sha256Hex(canonicalJson(body)) }
}

/** Recompute the fingerprint; false means the result was edited after evaluation. */
export async function verifyGateResult(r: GateResult): Promise<boolean> {
  const { fingerprint, ...body } = r
  return fingerprint === (await sha256Hex(canonicalJson(body)))
}

/** A sensible starting policy: Health Score ≥ 70 and IDS block; naming and clashes are observations. */
export function defaultPolicy(id = 'default'): GatePolicy {
  return {
    kind: GATE_POLICY_KIND,
    id,
    version: 1,
    name: 'Default delivery gate',
    checks: [
      { id: 'score', kind: 'min_score', min: 70, severity: 'blocking' },
      { id: 'ids', kind: 'ids_pass', severity: 'blocking' },
      { id: 'guids', kind: 'rule_max', ruleId: 'RULE_DUPLICATE_GUID', max: 0, severity: 'blocking' },
      { id: 'naming', kind: 'naming', severity: 'observation' },
    ],
  }
}
