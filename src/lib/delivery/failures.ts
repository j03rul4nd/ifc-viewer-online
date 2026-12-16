// ─── Why a submission fails, one line per failed requirement ──────────────────
// Pure: the view turns each line into "what · value vs required · what to fix".

import type { NamingIssue } from '../requirements/iso-naming'
import type { Decision, FixHint, SubmissionReport } from './submission'

export type FailureLine =
  | { kind: 'score'; value: number | null; min: number; topFix?: FixHint }
  | { kind: 'idsError' }
  | { kind: 'ids'; spec: string; failed: number; applicable: number }
  | { kind: 'naming'; issue: NamingIssue }

/** Every failed requirement of a report, in the order the package lists them. */
export function failureLines(rep: SubmissionReport, maxIds = 6, maxNaming = 4): FailureLine[] {
  const out: FailureLine[] = []
  if (rep.score && rep.score.state !== 'pass') {
    const topFix = rep.fixes.find((f) => f.severity === 'error') ?? rep.fixes[0]
    out.push({ kind: 'score', value: rep.score.value, min: rep.score.min, ...(topFix ? { topFix } : {}) })
  }
  if (rep.ids && rep.ids.state !== 'pass') {
    if (rep.ids.error) out.push({ kind: 'idsError' })
    else for (const f of rep.ids.failing.slice(0, maxIds)) out.push({ kind: 'ids', spec: f.name, failed: f.failed, applicable: f.applicable })
  }
  if (rep.naming && rep.naming.state !== 'pass') {
    for (const issue of rep.naming.issues.slice(0, maxNaming)) out.push({ kind: 'naming', issue })
  }
  return out
}

export interface DecisionTally { accepted: number; rejected: number; open: number; total: number }

export function tallyDecisions(decisions: Decision[]): DecisionTally {
  const t: DecisionTally = { accepted: 0, rejected: 0, open: 0, total: decisions.length }
  for (const d of decisions) t[d]++
  return t
}
