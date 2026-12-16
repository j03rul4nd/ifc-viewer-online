// ─── Honey offer gate ─────────────────────────────────────────────────────────
// Offers follow the feedback gate: top-level full viewer only — never in
// embeds/SDK/WordPress/Shopify/blog frames, client mode, tours, studios or quiet
// chrome. Never forces login: anonymous users see offers too. A dismissed
// offer stays hidden for that feature for the rest of the session.

import { feedbackAllowed, type FeedbackSurface } from '../feedback-gate'
import type { PaidIntentFeature } from './events'

export type OfferSurface = FeedbackSurface & {
  /** Another modal is open: never stack an offer on top of it. */
  modalOpen?: boolean
}

/** Billing opens January 2027. */
export const BILLING_OPENS = '2027-01'

/** Founder discount lasts the first year — never say "lifetime". */
export const FOUNDER_DISCOUNT_TERM = 'first year' as const

const DISMISSED_KEY = 'ifc.honey.dismissed'

function readDismissed(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(DISMISSED_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function noteOfferDismissed(feature: PaidIntentFeature): void {
  try {
    const set = new Set(readDismissed())
    set.add(feature)
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify([...set]))
  } catch { /* storage blocked */ }
}

export function canShowOffer(surface: OfferSurface, feature?: PaidIntentFeature): boolean {
  if (!feedbackAllowed(surface)) return false
  if (surface.modalOpen) return false
  if (feature && readDismissed().includes(feature)) return false
  return true
}
