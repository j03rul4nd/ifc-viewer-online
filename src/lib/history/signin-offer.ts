// ─── Project memory: the calm sign-in offer ─────────────────────────────────
// Offer, never gate (D-372). One inline line after a validation run, only on
// the top-level full viewer (same surface rule as feedback-gate), at most once
// per session, and a 14-day pause after "Not now". Storage is local only.

export const OFFER_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000
const SESSION_KEY = 'ifcv.memory.offerShown'
const DISMISS_KEY = 'ifcv.memory.offerDismissedAt'
const LAST_VISIT_KEY = 'ifcv.lastVisit'

export interface OfferContext {
  surfaceOk: boolean
  accountEnabled: boolean
  signedIn: boolean
  now: number
  shownThisSession: boolean
  dismissedAt: number | null
}

export function offerAllowed(c: OfferContext): boolean {
  if (!c.surfaceOk || !c.accountEnabled || c.signedIn || c.shownThisSession) return false
  return c.dismissedAt === null || c.now - c.dismissedAt >= OFFER_COOLDOWN_MS
}

export function readOfferState(): { shownThisSession: boolean; dismissedAt: number | null } {
  let shownThisSession = false
  let dismissedAt: number | null = null
  try { shownThisSession = sessionStorage.getItem(SESSION_KEY) === '1' } catch { /* blocked */ }
  try {
    const v = Number(localStorage.getItem(DISMISS_KEY))
    dismissedAt = Number.isFinite(v) && v > 0 ? v : null
  } catch { /* blocked */ }
  return { shownThisSession, dismissedAt }
}

export function markOfferShown(): void {
  try { sessionStorage.setItem(SESSION_KEY, '1') } catch { /* blocked */ }
}

export function markOfferDismissed(now = Date.now()): void {
  try { localStorage.setItem(DISMISS_KEY, String(now)) } catch { /* blocked */ }
}

/**
 * Days since the previous visit, or null on a first visit / same session.
 * Updates the stored last visit. Pure core in `daysBetween`.
 */
export function daysBetween(prev: number, now: number): number {
  return Math.max(0, Math.floor((now - prev) / 86_400_000))
}

export function takeReturnSession(now = Date.now()): number | null {
  try {
    if (sessionStorage.getItem('ifcv.returnCounted') === '1') return null
    sessionStorage.setItem('ifcv.returnCounted', '1')
    const prev = Number(localStorage.getItem(LAST_VISIT_KEY))
    localStorage.setItem(LAST_VISIT_KEY, String(now))
    return Number.isFinite(prev) && prev > 0 ? daysBetween(prev, now) : null
  } catch {
    return null
  }
}
