// ─── billing/billing-actions.ts ───────────────────────────────────────────────
// The two ways out to Stripe, shared by the account modal and the dashboard.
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

export async function startCheckout(
  token: string,
  order: CheckoutOrder,
  deps: { create?: typeof createCheckout; nav?: BillingNav } = {},
): Promise<BillingCallOutcome> {
  const nav = deps.nav ?? browserNav
  const r = await (deps.create ?? createCheckout)(token, order)
  if (r.ok) { nav.redirect(r.value.url); return 'redirected' }
  const status = failureStatus(r.error.code)
  nav.toReturn(status, { from: 'checkout' })
  return status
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
  nav.redirect(r.value.url)
  return 'redirected'
}
