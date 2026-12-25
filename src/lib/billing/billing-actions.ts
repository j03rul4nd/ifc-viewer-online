// ─── billing/billing-actions.ts ───────────────────────────────────────────────
// The two ways out to Stripe, shared by the buy page, the account modal and
// the dashboard.
// A failed call never ends in a mute toast: it opens /billing/return with
// status=error (network, 500) or status=disabled (payments switched off).

import {
  createCheckout, createGuestCheckout, createPortal, getSubscription,
  type CheckoutOrder,
} from '../cloud/account-client'
import { takeTabLock } from './tab-lock'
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

/** Leaves for Stripe the same way, but a failure stays on the page that asked (it says so itself). */
export const inPlaceNav: BillingNav = { redirect: browserNav.redirect, toReturn: () => {} }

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
 *   claim_available   — already paid as a guest and not claimed: claim it, never charge again
 *   payment_pending   — an earlier payment is half done: finish that one (`payUrl`, null when it is not a Stripe address)
 *   payment_processing — an earlier payment is being confirmed: ask again later
 *   contact_support   — it cannot be completed here: write to us
 *   guest_limit       — no more payments without an account today from here: sign in to pay
 *   other_tab         — another tab of this browser is opening a payment
 *   offer_ended       — the founder price was announced and the server did not apply it: say the full price first
 *   busy              — a checkout is already being opened (double click)
 *   abandoned         — the caller stopped waiting (`signal`); a late answer goes nowhere
 */
export type CheckoutOutcome =
  | { kind: 'redirected'; founderApplied: boolean }
  | { kind: 'disabled' | 'error' }
  | { kind: 'conflict' | 'company_required' | 'orgs_unavailable' | 'forbidden' | 'claim_available' | 'guest_limit' | 'busy' | 'abandoned' | 'payment_processing' | 'contact_support' | 'other_tab' | 'offer_ended' }
  | { kind: 'payment_pending'; payUrl: string | null }
  | { kind: 'rate_limited'; retryAfterSeconds: number | null }

// One checkout at a time per tab: a second click while the first is on its
// way would open a second Stripe session. After a redirect the lock holds a
// little longer (the page is leaving) and is released if the buyer comes back
// with the browser's back button (bfcache).
let inFlight: symbol | null = null
let tabRelease: (() => void) | null = null
let releaseTimer: ReturnType<typeof setTimeout> | null = null
const HOLD_AFTER_REDIRECT_MS = 8_000

/** Tests only. */
export function resetCheckoutLock(): void {
  inFlight = null
  tabRelease?.()
  tabRelease = null
  if (releaseTimer) clearTimeout(releaseTimer)
  releaseTimer = null
}

if (typeof window !== 'undefined') {
  window.addEventListener('pageshow', (e) => { if ((e as PageTransitionEvent).persisted) resetCheckoutLock() })
}

/** Signed in: the subscription goes to this account. */
export const startCheckout = (
  token: string,
  order: CheckoutOrder,
  deps: { create?: typeof createCheckout; nav?: BillingNav; signal?: AbortSignal; gone?: () => boolean; expectFounder?: boolean } = {},
): Promise<CheckoutOutcome> => openCheckout(order.plan, () => (deps.create ?? createCheckout)(token, order), deps)

/** No account: pay for Pro first, claim it on /billing/return. */
export const startGuestCheckout = (
  interval: 'month' | 'year',
  deps: { create?: typeof createGuestCheckout; nav?: BillingNav; signal?: AbortSignal; gone?: () => boolean; expectFounder?: boolean } = {},
): Promise<CheckoutOutcome> => openCheckout('pro', () => (deps.create ?? createGuestCheckout)(interval), deps).then((out) =>
  (out.kind === 'rate_limited' && (out.retryAfterSeconds ?? 0) > DAY_LIMIT_FROM_S ? { kind: 'guest_limit' } : out))

/** A longer wait than this is the day's limit, not a burst: a countdown would say nothing useful. */
const DAY_LIMIT_FROM_S = 600

async function openCheckout(
  plan: CheckoutOrder['plan'],
  call: () => ReturnType<typeof createCheckout>,
  deps: { nav?: BillingNav; signal?: AbortSignal; gone?: () => boolean; expectFounder?: boolean },
): Promise<CheckoutOutcome> {
  const { signal } = deps
  if (signal?.aborted) return { kind: 'abandoned' }
  if (inFlight) return { kind: 'busy' }
  const mine = Symbol('checkout')
  inFlight = mine
  // Abandoned: the next click may start at once.
  const release = () => {
    if (inFlight !== mine) return
    inFlight = null
    tabRelease?.()
    tabRelease = null
  }
  signal?.addEventListener('abort', release, { once: true })
  const nav = deps.nav ?? browserNav
  let redirected = false
  try {
    const asked = takeTabLock()
    const lock = asked instanceof Promise ? await asked : asked
    if (signal?.aborted) { lock?.(); return { kind: 'abandoned' } }
    if (!lock) return { kind: 'other_tab' }
    tabRelease = lock
    const r = await call()
    // `gone`: the buyer is on another page, even if the one that asked is still fading out.
    if (signal?.aborted || deps.gone?.()) return { kind: 'abandoned' }
    if (r.ok) {
      const url = r.value?.url
      // Only ever leave for Stripe's own checkout page.
      if (typeof url !== 'string' || !isStripeCheckoutUrl(url)) {
        nav.toReturn('error', { from: 'checkout', kind: plan })
        return { kind: 'error' }
      }
      // Its places can run out between the page and the payment: never a higher price than the one announced without a word.
      if (deps.expectFounder && r.value.founderApplied !== true) return { kind: 'offer_ended' }
      redirected = true
      nav.redirect(url)
      return { kind: 'redirected', founderApplied: r.value.founderApplied === true }
    }
    const code = r.error.code as string
    if (code === 'conflict' || code === 'company_required' || code === 'orgs_unavailable' || code === 'forbidden' || code === 'claim_available'
      || code === 'payment_processing' || code === 'contact_support') return { kind: code }
    if (code === 'payment_pending') {
      const payUrl = (r.error as { payUrl?: string }).payUrl
      return { kind: 'payment_pending', payUrl: payUrl && isStripeUrl(payUrl) ? payUrl : null }
    }
    if (code === 'daily_cap') return { kind: 'guest_limit' }
    if (code === 'rate_limited') return { kind: 'rate_limited', retryAfterSeconds: r.error.retryAfterSeconds ?? null }
    const status = failureStatus(code)
    nav.toReturn(status, { from: 'checkout', kind: plan })
    return { kind: status }
  } catch {
    if (signal?.aborted || deps.gone?.()) return { kind: 'abandoned' }
    nav.toReturn('error', { from: 'checkout', kind: plan })
    return { kind: 'error' }
  } finally {
    signal?.removeEventListener('abort', release)
    if (!redirected) release()
    else releaseTimer = setTimeout(() => { release(); releaseTimer = null }, HOLD_AFTER_REDIRECT_MS)
  }
}

/** An unfinished payment may live on any of Stripe's own hosts (an invoice, a checkout): https and stripe.com only. */
export function isStripeUrl(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && !u.username && !u.password && !u.port
      && (u.hostname === 'stripe.com' || u.hostname.endsWith('.stripe.com'))
  } catch {
    return false
  }
}

/**
 * Finish a payment that was already started, in a new tab: Stripe's invoice page
 * does not come back to us, so ours stays open. 'blocked' when the browser did
 * not open the tab. (With `noopener` the browser never says, so the tab loses
 * its way back to this page right after opening.)
 */
export function finishPayment(payUrl: string, open: (url: string) => Window | null = (u) => window.open(u, '_blank')): 'opened' | 'blocked' {
  if (!isStripeUrl(payUrl)) return 'blocked'
  const tab = open(payUrl)
  if (!tab) return 'blocked'
  try { tab.opener = null } catch { /* already on another site */ }
  return 'opened'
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
