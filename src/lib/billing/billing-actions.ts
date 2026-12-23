// ─── billing/billing-actions.ts ───────────────────────────────────────────────
// The two ways out to Stripe, shared by the buy page, the account modal and
// the dashboard.
// A failed call never ends in a mute toast: it opens /billing/return with
// status=error (network, 500) or status=disabled (payments switched off).

import {
  createCheckout, createPortal, getSubscription,
  type CheckoutOrder,
} from '../cloud/account-client'
import {
  PORTAL_SNAPSHOT_KEY, failureStatus, goToBillingReturn, snapshotOf,
} from './billing-return'

export interface BillingNav {
  /** Leave for Stripe (full-page redirect — never embedded). */
  redirect: (url: string) => void
  /** Open the return page in-app. */
  toReturn: typeof goToBillingReturn
}

const browserNav: BillingNav = {
  redirect: (url) => { window.location.href = url },
  toReturn: goToBillingReturn,
}

export type BillingCallOutcome = 'redirected' | 'disabled' | 'error'

/**
 * What a checkout attempt ended in. Only `redirected` leaves the page; error
 * and disabled have already opened /billing/return; the rest are for the
 * caller to say in its own words:
 *   conflict          — the buyer already has this plan (offer the portal)
 *   rate_limited      — too many tries; `retryAfterSeconds` when the server said
 *   company_required  — Project needs a company name
 *   orgs_unavailable  — companies cannot be created yet (Project not on sale)
 *   forbidden         — only the company owner buys Project
 *   busy              — a checkout is already being opened (double click)
 */
export type CheckoutOutcome =
  | { kind: 'redirected'; founderApplied: boolean }
  | { kind: 'disabled' | 'error' }
  | { kind: 'conflict' | 'company_required' | 'orgs_unavailable' | 'forbidden' | 'busy' }
  | { kind: 'rate_limited'; retryAfterSeconds: number | null }

// One checkout at a time per tab: a second click while the first is on its
// way would open a second Stripe session. After a redirect the lock holds a
// little longer (the page is leaving) and is released if the buyer comes back
// with the browser's back button (bfcache).
let inFlight = false
let releaseTimer: ReturnType<typeof setTimeout> | null = null
const HOLD_AFTER_REDIRECT_MS = 8_000

/** Tests only. */
export function resetCheckoutLock(): void {
  inFlight = false
  if (releaseTimer) clearTimeout(releaseTimer)
  releaseTimer = null
}

if (typeof window !== 'undefined') {
  window.addEventListener('pageshow', (e) => { if ((e as PageTransitionEvent).persisted) resetCheckoutLock() })
}

export async function startCheckout(
  token: string,
  order: CheckoutOrder,
  deps: { create?: typeof createCheckout; nav?: BillingNav } = {},
): Promise<CheckoutOutcome> {
  if (inFlight) return { kind: 'busy' }
  inFlight = true
  const nav = deps.nav ?? browserNav
  let redirected = false
  try {
    const r = await (deps.create ?? createCheckout)(token, order)
    if (r.ok) {
      const url = r.value?.url
      // Only ever leave for Stripe's own checkout page.
      if (typeof url !== 'string' || !isStripeCheckoutUrl(url)) {
        nav.toReturn('error', { from: 'checkout', kind: order.plan })
        return { kind: 'error' }
      }
      redirected = true
      nav.redirect(url)
      return { kind: 'redirected', founderApplied: r.value.founderApplied === true }
    }
    const code = r.error.code as string
    if (code === 'conflict' || code === 'company_required' || code === 'orgs_unavailable' || code === 'forbidden') return { kind: code }
    if (code === 'rate_limited') return { kind: 'rate_limited', retryAfterSeconds: r.error.retryAfterSeconds ?? null }
    const status = failureStatus(code)
    nav.toReturn(status, { from: 'checkout', kind: order.plan })
    return { kind: status }
  } catch {
    nav.toReturn('error', { from: 'checkout', kind: order.plan })
    return { kind: 'error' }
  } finally {
    if (!redirected) inFlight = false
    else releaseTimer = setTimeout(() => { inFlight = false; releaseTimer = null }, HOLD_AFTER_REDIRECT_MS)
  }
}

/** Stripe's hosted pages we send a buyer to: Checkout and the Customer Portal, nothing else on stripe.com. */
const STRIPE_HOSTS = new Set(['checkout.stripe.com', 'billing.stripe.com'])

/**
 * Stripe Checkout or the Customer Portal over https. A page on this same site
 * counts only in development (local Stripe stand-ins), never in production.
 */
export function isStripeCheckoutUrl(url: string, dev: boolean = Boolean(import.meta.env?.DEV)): boolean {
  try {
    const u = new URL(url, typeof location !== 'undefined' ? location.origin : 'https://ifcvieweronline.eu')
    if (u.protocol === 'https:' && STRIPE_HOSTS.has(u.hostname)) return true
    return dev && typeof location !== 'undefined' && u.origin === location.origin
  } catch {
    return false
  }
}

export async function openPortal(
  token: string,
  deps: {
    create?: typeof createPortal
    subscription?: typeof getSubscription
    storage?: Pick<Storage, 'setItem'> | null
    nav?: BillingNav
  } = {},
): Promise<BillingCallOutcome> {
  const nav = deps.nav ?? browserNav
  // Remember the plan as it is now, so the way back can say what changed.
  // Best effort and in parallel: a missing snapshot only loses the "changed"
  // wording, never the redirect.
  const [r, sub] = await Promise.all([
    (deps.create ?? createPortal)(token),
    (deps.subscription ?? getSubscription)(token).catch(() => null),
  ])
  if (!r.ok) {
    const status = failureStatus(r.error.code)
    nav.toReturn(status, { from: 'portal' })
    return status
  }
  if (sub?.ok) {
    try {
      const storage = deps.storage === undefined ? sessionStorage : deps.storage
      storage?.setItem(PORTAL_SNAPSHOT_KEY, JSON.stringify(snapshotOf(sub.value.subscription)))
    } catch { /* private mode: no snapshot */ }
  }
  if (!isStripeCheckoutUrl(r.value.url)) {
    nav.toReturn('error', { from: 'portal' })
    return 'error'
  }
  nav.redirect(r.value.url)
  return 'redirected'
}
