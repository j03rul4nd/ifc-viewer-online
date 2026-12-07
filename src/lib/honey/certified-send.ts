// ─── Momento 3: "Are you going to send it?" (50-honey-funnel) ────────────────
// When the user shares a report link, exports the validation report or exports
// an IFC, a small inline offer suggests sending it certified. It never blocks
// or delays the action itself: it renders after the action has started.
// At most once per session per surface; a dismiss hides it for the session.

import { canShowOffer, type OfferSurface } from './offer-gate'
import type { PaidIntentFeature, SendSurface } from './events'

export type { SendSurface }

/** Paid-intent feature this offer maps to (corrected IFC pack + report). */
export const CERTIFIED_SEND_FEATURE: PaidIntentFeature = 'fixed_model_pack'
/** `/subscribe` source tag. */
export const CERTIFIED_SEND_SOURCE = 'honey:certified_send'

const SHOWN_KEY = 'ifc.honey.certifiedSend.shown'
const DISMISSED_KEY = 'ifc.honey.certifiedSend.dismissed'

function readShown(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(SHOWN_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function isDismissed(): boolean {
  try { return sessionStorage.getItem(DISMISSED_KEY) === '1' } catch { return false }
}

export function noteCertifiedSendShown(where: SendSurface): void {
  try {
    const set = new Set(readShown())
    set.add(where)
    sessionStorage.setItem(SHOWN_KEY, JSON.stringify([...set]))
  } catch { /* storage blocked */ }
}

export function noteCertifiedSendDismissed(): void {
  try { sessionStorage.setItem(DISMISSED_KEY, '1') } catch { /* storage blocked */ }
}

/**
 * Whether the offer may appear for this surface now. The offer sits inline
 * inside the action's own UI, so the export dialog that hosts it does not
 * count as stacking on another modal.
 */
export function canShowCertifiedSend(where: SendSurface, surface: OfferSurface | null): boolean {
  if (!surface) return false
  if (!canShowOffer({ ...surface, modalOpen: false })) return false
  if (isDismissed()) return false
  return !readShown().includes(where)
}
