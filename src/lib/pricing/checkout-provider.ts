// ─── Which checkout the workspace uses ────────────────────────────────────────
// One switch: VITE_BILLING_ENABLED (see lib/cloud/pro-reserve isBillingEnabled
// and docs/GO_LIVE_CHECKLIST.md). Off — the default, production today — the
// workspace CheckoutDialog keeps the design-preview stub and nothing is
// charged. On — the dialog asks ifc-cloud-api for a Stripe Checkout Session
// (POST /billing/checkout) and sends the buyer to it. The backend only sells
// Pro today (monthly/yearly); anything else gets an honest "not sold online"
// instead of a fake success.

import type { CheckoutItem, CheckoutOutcome, CheckoutProvider } from './checkout'
import { previewProvider } from './checkout'
import { isBillingEnabled, isBillingOffCode } from '../cloud/pro-reserve'

export interface LiveCheckoutDeps {
  getToken: () => Promise<string | null>
  createCheckout: (token: string, interval: 'month' | 'year') => Promise<{ ok: true; value: { url: string } } | { ok: false; error: { code: string; message?: string } }>
  /** Leave for the payment page (window.location.assign in the browser). */
  redirect: (url: string) => void
}

export const NOT_SOLD_ONLINE = 'not_sold_online'
export const BILLING_OFF = 'billing_off'
export const SIGN_IN_REQUIRED = 'sign_in_required'

/** Items the backend can charge today: Pro, monthly or yearly. */
export function sellableOnline(item: CheckoutItem): boolean {
  return item.kind === 'plan' && item.plan === 'pro'
}

export function liveCheckoutProvider(deps: LiveCheckoutDeps): CheckoutProvider {
  return {
    async start(item): Promise<CheckoutOutcome> {
      if (item.kind !== 'plan' || !sellableOnline(item)) return { status: 'failed', reason: NOT_SOLD_ONLINE }
      const token = await deps.getToken()
      if (!token) return { status: 'failed', reason: SIGN_IN_REQUIRED }
      const r = await deps.createCheckout(token, item.period === 'yearly' ? 'year' : 'month')
      if (!r.ok) return { status: 'failed', reason: isBillingOffCode(r.error.code) ? BILLING_OFF : (r.error.message ?? r.error.code) }
      deps.redirect(r.value.url)
      // The page is leaving for Stripe; the result comes back on ?billing=success|cancel.
      return new Promise<CheckoutOutcome>(() => {})
    },
  }
}

/** The provider for the workspace: preview stub unless billing is switched on. */
export function workspaceCheckoutProvider(
  previewOutcome: CheckoutOutcome['status'],
  live: LiveCheckoutDeps,
  env: Record<string, unknown> = import.meta.env,
): CheckoutProvider {
  return isBillingEnabled(env) ? liveCheckoutProvider(live) : previewProvider(previewOutcome)
}
