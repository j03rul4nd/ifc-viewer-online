// ─── billing/guest-purchase.ts ────────────────────────────────────────────────
// What this device remembers of Pro bought without an account, so nobody pays
// twice: that payment was opened or done, and when. No email, no token, no id.

export const GUEST_PURCHASE_KEY = 'ifc.billing.guest'
export const GUEST_PURCHASE_TTL_MS = 30 * 24 * 60 * 60 * 1000

export type GuestPurchase = 'started' | 'paid'

export function readGuestPurchase(now = Date.now()): GuestPurchase | null {
  try {
    const v = JSON.parse(localStorage.getItem(GUEST_PURCHASE_KEY) ?? 'null') as { state?: unknown; at?: unknown } | null
    if (!v || (v.state !== 'started' && v.state !== 'paid') || typeof v.at !== 'number') return null
    return now - v.at < GUEST_PURCHASE_TTL_MS ? v.state : null
  } catch { return null }
}

/** `started` never replaces `paid`. */
export function noteGuestPurchase(state: GuestPurchase, now = Date.now()): void {
  if (state === 'started' && readGuestPurchase(now) === 'paid') return
  try { localStorage.setItem(GUEST_PURCHASE_KEY, JSON.stringify({ state, at: now })) } catch { /* private mode */ }
}

/** Claimed, or (only what was `started`) canceled. */
export function forgetGuestPurchase(only?: GuestPurchase): void {
  if (only && readGuestPurchase() !== only) return
  try { localStorage.removeItem(GUEST_PURCHASE_KEY) } catch { /* private mode */ }
}
