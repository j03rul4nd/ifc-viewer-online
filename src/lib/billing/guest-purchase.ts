// ─── billing/guest-purchase.ts ────────────────────────────────────────────────
// What this device remembers of Pro bought without an account, so nobody pays
// twice: that payment was opened or done, when, and in which language. No email, no token, no id.

import { readBillingLang } from './billing-lang'

export const GUEST_PURCHASE_KEY = 'ifc.billing.guest'
export const GUEST_PURCHASE_TTL_MS = 30 * 24 * 60 * 60 * 1000

/**
 * How long an opened payment may already be paid without this device knowing:
 * a Stripe Checkout page can be paid for 24 h, and then it expires. Later than
 * that a new payment cannot repeat it, and whoever paid has our mail.
 */
export const GUEST_STARTED_RECENT_MS = 24 * 60 * 60 * 1000

export type GuestPurchase = 'started' | 'paid'

export function readGuestPurchase(now = Date.now()): GuestPurchase | null {
  try {
    const v = JSON.parse(localStorage.getItem(GUEST_PURCHASE_KEY) ?? 'null') as { state?: unknown; at?: unknown } | null
    if (!v || (v.state !== 'started' && v.state !== 'paid') || typeof v.at !== 'number') return null
    return now - v.at < GUEST_PURCHASE_TTL_MS ? v.state : null
  } catch { return null }
}

/** A payment opened a short while ago, and not known to be paid or canceled. */
export function guestPurchaseIsOpen(now = Date.now()): boolean {
  // Still remembered with the end of the 30 days brought forward to 24 h.
  return readGuestPurchase(now + GUEST_PURCHASE_TTL_MS - GUEST_STARTED_RECENT_MS) === 'started'
}

/** `started` never replaces `paid`. */
export function noteGuestPurchase(state: GuestPurchase, now = Date.now()): void {
  if (state === 'started' && readGuestPurchase(now) === 'paid') return
  const lang = readBillingLang()
  try { localStorage.setItem(GUEST_PURCHASE_KEY, JSON.stringify({ state, at: now, ...(lang ? { lang } : {}) })) } catch { /* private mode */ }
}

/** Claimed, or (only what was `started`) canceled. */
export function forgetGuestPurchase(only?: GuestPurchase): void {
  if (only && readGuestPurchase() !== only) return
  try { localStorage.removeItem(GUEST_PURCHASE_KEY) } catch { /* private mode */ }
}
