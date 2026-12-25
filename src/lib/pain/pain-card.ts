// ─── Pain-point card ──────────────────────────────────────────────────────────
// A model just failed a check (Health Score under the bar, or IDS failures):
// the moment the person feels the cost of a bad delivery. One inline card
// offers delivery control, prefilled with what they just checked. Where and
// how often: lib/honey/offer-gate.ts.

export type PainKind = 'ids_fail' | 'score_low'

/** Under this Health Score the model "fails"; also the delivery minimum we prefill. */
export const PAIN_SCORE_THRESHOLD = 70

export function scoreFails(score: number | null | undefined): boolean {
  return typeof score === 'number' && score < PAIN_SCORE_THRESHOLD
}

export function idsFails(failedSpecs: number | null | undefined): boolean {
  return typeof failedSpecs === 'number' && failedSpecs > 0
}
