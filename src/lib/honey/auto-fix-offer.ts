// ─── Honey «Momento 1»: auto-fix offer in the validation result ───────────────
// Loss framing: "N problems they could send this model back for". Only blocking
// issues (severity 'error') count; the top 3 rules are ordered by score impact.

import type { ScoreContribution } from '../quality-score'
import { canShowOffer } from './offer-gate'

export interface BlockingSummary {
  /** Total blocking issues (severity 'error'). */
  total: number
  /** Up to `n` rules with blocking issues, highest score impact first. */
  top: { ruleId: string; count: number }[]
}

export function selectBlockingTop(
  issues: readonly { ruleId: string; severity: string }[],
  contributions: readonly ScoreContribution[] = [],
  n = 3,
): BlockingSummary {
  const byRule = new Map<string, number>()
  let total = 0
  for (const i of issues) {
    if (i.severity !== 'error') continue
    total++
    byRule.set(i.ruleId, (byRule.get(i.ruleId) ?? 0) + 1)
  }
  const impact = new Map(contributions.map((c) => [c.ruleId, c.penalty]))
  const top = [...byRule.entries()]
    .map(([ruleId, count]) => ({ ruleId, count }))
    .sort((a, b) =>
      (impact.get(b.ruleId) ?? 0) - (impact.get(a.ruleId) ?? 0) ||
      b.count - a.count ||
      a.ruleId.localeCompare(b.ruleId))
    .slice(0, Math.max(0, n))
  return { total, top }
}

/** Visible only on an allowed surface, with blocking issues, and not dismissed. */
export function autoFixOfferVisible(surfaceOk: boolean, blockingTotal: number): boolean {
  if (!surfaceOk || blockingTotal <= 0) return false
  return canShowOffer(
    { route: 'viewer', embedded: false, embedParam: false, clientMode: false, tourPlaying: false, studioOpen: false, quiet: false },
    'fixed_model_pack',
  )
}

/** Plain email check before calling /subscribe. */
export function looksLikeEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
}

/** Health Score at or above which the model reads as good: calm (amber) headline, not red. */
export const CALM_TONE_MIN_SCORE = 85

export type OfferTone = 'calm' | 'alarm'

/** Headline tone scales with severity, so "Excellent 88" never sits next to a red loss headline. */
export function autoFixTone(score: number | null | undefined): OfferTone {
  return typeof score === 'number' && Number.isFinite(score) && score >= CALM_TONE_MIN_SCORE ? 'calm' : 'alarm'
}
