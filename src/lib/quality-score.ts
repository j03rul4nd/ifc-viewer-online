// ─── quality-score.ts ─────────────────────────────────────────────────────────
// The Health Score: 0–100 from a run's issues. Pure, no stores — the app and the
// local MCP server compute it the same way.

import type { ValidationIssue, ValidationResult, ValidationCategoryType } from '../types'
import { RULE_METADATA } from '../types'

// ── Quality score ─────────────────────────────────────────────────────────────

/**
 * Penalty weights per category per severity.
 *
 * Keyed by `ValidationCategoryType` (not `string`) on purpose: this makes the map
 * **exhaustive** at compile time. If a new category is added to the union — or a
 * new rule introduces one — `tsc` fails here until a weight is supplied, instead
 * of the score silently falling back to DEFAULT_WEIGHTS and mis-weighting the
 * headline metric. (The inner value stays `Record<string, number>` so indexing by
 * the runtime severity string in `calculateQualityScore` doesn't trip TS7053.)
 */
const CATEGORY_WEIGHTS: Record<ValidationCategoryType, Record<string, number>> = {
  schema:         { error: 5, warning: 1.5, info: 0.3 },
  spatial:        { error: 4, warning: 1.2, info: 0.2 },
  quality:        { error: 3, warning: 1.0, info: 0.2 },
  lod:            { error: 3, warning: 1.0, info: 0.2 },
  iso19650:       { error: 3, warning: 0.8, info: 0.1 },
  classification: { error: 2, warning: 0.6, info: 0.1 },
  mep:            { error: 2, warning: 0.8, info: 0.1 },
  clash:          { error: 4, warning: 1.5, info: 0.2 },
}
const DEFAULT_WEIGHTS: Record<string, number> = { error: 3, warning: 1, info: 0.2 }

/**
 * Weight of an error about the whole file (globalId null) that leaves little to
 * judge: a model where nothing has a shape is not a 95 with one defect. 60 keeps
 * its score at 40 or less ("poor"). When only part of the file is affected
 * (`shapelessShare`), the penalty grows in a straight line from 0 at half the
 * elements to the full weight at all of them. It is charged once and replaces
 * the penalty of the rule's per-element findings; the larger of the two counts,
 * so the score does not jump when the error first appears.
 */
const FILE_ERROR_WEIGHTS: Record<string, number> = { RULE_NO_GEOMETRY: 60 }

/** How the message about a file with no shape at all begins; the partial one starts with its count. */
export const NO_SHAPE_AT_ALL = 'No element in this file has a 3D shape'

/**
 * The file-level penalty, or null when the issue is not such an error or its
 * share got lost on the way: a partial finding is never taken for an empty file,
 * it counts as an ordinary error of its category instead.
 */
function fileErrorPenalty(issue: ValidationIssue): number | null {
  const weight = FILE_ERROR_WEIGHTS[issue.ruleId]
  if (!weight || issue.severity !== 'error' || issue.globalId !== null) return null
  const share = issue.shapelessShare ?? (issue.message.startsWith(NO_SHAPE_AT_ALL) ? 1 : null)
  return share === null ? null : weight * Math.min(1, Math.max(0, 2 * share - 1))
}

// Exported for the score↔metadata contract test (quality-score.test.ts).
export const __scoreWeights = { CATEGORY_WEIGHTS, DEFAULT_WEIGHTS } as const

/**
 * One rule's contribution to the quality-score penalty.
 * `penalty` ≈ the points recovered by clearing that rule (exact away from the
 * 0/100 clamp), so the UI can rank "what to fix first" by real score impact.
 */
export interface ScoreContribution {
  ruleId: string
  category: ValidationCategoryType | 'unknown'
  count: number
  penalty: number
}

/**
 * Break the quality score down into per-rule penalty contributions, sorted by
 * impact (highest first). The rule at the top is the single biggest drag on the
 * score — the most valuable thing to fix.
 *
 * Penalties use **logarithmically diminishing returns**: the first occurrence of
 * a failing rule costs its full category/severity weight, each further one adds
 * less (`weight × (1 + ln(count))`). A single systematic defect (e.g. 5 000
 * elements missing a material) is *one* problem to fix, not 5 000 independent
 * ones; a naive `weight × count` sum would saturate any real model's score to 0.
 */
export function explainQualityScore(result: Pick<ValidationResult, 'issues'>): ScoreContribution[] {
  // Count issues per rule, split by severity.
  const counts = new Map<string, Record<string, number>>()
  const fileErrors = new Map<string, { count: number; penalty: number }>()
  for (const issue of result.issues) {
    const filePenalty = fileErrorPenalty(issue)
    if (filePenalty !== null) {
      const seen = fileErrors.get(issue.ruleId)
      fileErrors.set(issue.ruleId, { count: (seen?.count ?? 0) + 1, penalty: Math.max(seen?.penalty ?? 0, filePenalty) })
      if (!counts.has(issue.ruleId)) counts.set(issue.ruleId, {})
      continue
    }
    let bySeverity = counts.get(issue.ruleId)
    if (!bySeverity) counts.set(issue.ruleId, (bySeverity = {}))
    bySeverity[issue.severity] = (bySeverity[issue.severity] ?? 0) + 1
  }

  const contributions: ScoreContribution[] = []
  for (const [ruleId, bySeverity] of counts) {
    const meta    = RULE_METADATA[ruleId]
    const weights = (meta ? CATEGORY_WEIGHTS[meta.category] : null) ?? DEFAULT_WEIGHTS
    const fileError = fileErrors.get(ruleId)
    let count = fileError?.count ?? 0
    let penalty = 0
    for (const [severity, n] of Object.entries(bySeverity)) {
      penalty += (weights[severity] ?? 0) * (1 + Math.log(n))
      count   += n
    }
    if (fileError) penalty = Math.max(penalty, fileError.penalty)
    contributions.push({ ruleId, category: meta?.category ?? 'unknown', count, penalty })
  }
  return contributions.sort((a, b) => b.penalty - a.penalty)
}

/**
 * Compute the 0–100 quality score — every rule's penalty subtracted from 100 and
 * clamped to [0, 100]. See explainQualityScore for the penalty model.
 */
export function calculateQualityScore(result: Pick<ValidationResult, 'issues'>): number {
  let penalty = 0
  for (const c of explainQualityScore(result)) penalty += c.penalty
  return Math.max(0, Math.round(100 - penalty))
}
