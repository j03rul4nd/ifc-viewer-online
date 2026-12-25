// ─── Which checkout the workspace uses ────────────────────────────────────────
// One switch: VITE_BILLING_ENABLED (see lib/cloud/pro-reserve isBillingEnabled
// and docs/GO_LIVE_CHECKLIST.md). Off — the default, production today — the
// workspace CheckoutDialog keeps the design-preview stub and nothing is
// charged. On — the dialog asks ifc-cloud-api for a Stripe Checkout Session
// (POST /billing/checkout) and sends the buyer to it. The backend sells Pro (a
// person) and Project (a company, one price for all its projects); anything else gets an
// honest "not sold online" instead of a fake success.

import type { Buyer, CheckoutItem, CheckoutOutcome, CheckoutProvider } from './checkout'
import { previewProvider } from './checkout'
import type { CheckoutOrder } from '../cloud/account-client'
import { rememberOrder } from '../billing/buy'
import { rememberBillingLang } from '../billing/billing-lang'
import { isBillingEnabled, isBillingOffCode } from '../cloud/pro-reserve'

export interface LiveCheckoutDeps {
  getToken: () => Promise<string | null>
  createCheckout: (token: string, order: CheckoutOrder) => Promise<{ ok: true; value: { url: string } } | { ok: false; error: { code: string; message?: string } }>
  /** The language on screen. */
  lang: () => string
  /** Leave for the payment page (window.location.assign in the browser). */
  redirect: (url: string) => void
}

export const NOT_SOLD_ONLINE = 'not_sold_online'
export const BILLING_OFF = 'billing_off'
export const SIGN_IN_REQUIRED = 'sign_in_required'
export const COMPANY_REQUIRED = 'company_required'
export const ALREADY_ON_PLAN = 'conflict'
export const OWNER_ONLY = 'forbidden'
/** API codes the dialog has its own words for. */
const OWN_WORDS = new Set([COMPANY_REQUIRED, ALREADY_ON_PLAN, OWNER_ONLY])

/** Items the backend can charge: Pro and Project (internal id 'team'), monthly or yearly. */
export function sellableOnline(item: CheckoutItem): boolean {
  return item.kind === 'plan'
}

/** What the API is asked for. Null = something it does not sell. */
export function orderFor(item: CheckoutItem, buyer: Buyer): CheckoutOrder | null {
  if (item.kind !== 'plan') return null
  const interval = item.period === 'yearly' ? 'year' : 'month'
  if (item.plan === 'pro') return { plan: 'pro', interval }
  const company = buyer.companyName?.trim()
  return { plan: 'project', interval, ...(company ? { company } : {}) }
}

export function liveCheckoutProvider(deps: LiveCheckoutDeps): CheckoutProvider {
  return {
    async start(item, buyer): Promise<CheckoutOutcome> {
      const order = orderFor(item, buyer)
      if (!order) return { status: 'failed', reason: NOT_SOLD_ONLINE }
      const token = await deps.getToken()
      if (!token) return { status: 'failed', reason: SIGN_IN_REQUIRED }
      rememberOrder(order)
      rememberBillingLang(deps.lang()) // what the checkout call sends, and the way back
      const r = await deps.createCheckout(token, order)
      if (!r.ok) return { status: 'failed', reason: isBillingOffCode(r.error.code) ? BILLING_OFF : OWN_WORDS.has(r.error.code) ? r.error.code : (r.error.message ?? r.error.code) }
      deps.redirect(r.value.url)
      // The page is leaving for Stripe; the result comes back on /billing/return.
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
