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
import type { CheckoutOrder, createCheckout } from '../cloud/account-client'
import { startCheckout } from '../billing/billing-actions'
import { rememberOrder } from '../billing/buy'
import { rememberBillingLang } from '../billing/billing-lang'
import { isBillingEnabled, isBillingOffCode } from '../cloud/pro-reserve'

export interface LiveCheckoutDeps {
  getToken: () => Promise<string | null>
  createCheckout: typeof createCheckout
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
export const OTHER_TAB = 'other_tab'
export const NOT_OPENED = 'not_opened'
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
    async start(item, buyer, quote): Promise<CheckoutOutcome> {
      const order = orderFor(item, buyer)
      if (!order) return { status: 'failed', reason: NOT_SOLD_ONLINE }
      const token = await deps.getToken()
      if (!token) return { status: 'failed', reason: SIGN_IN_REQUIRED }
      rememberOrder(order)
      rememberBillingLang(deps.lang()) // what the checkout call sends, and the way back
      // The call of /billing/buy, with its checks; a failure is said in the dialog instead of on /billing/return.
      let answer: Awaited<ReturnType<typeof createCheckout>> | null = null
      const out = await startCheckout(token, order, {
        create: async (t, o) => (answer = await deps.createCheckout(t, o)),
        nav: { redirect: deps.redirect, toReturn: () => {} },
        expectFounder: quote.discountPct > 0,
      })
      // The page is leaving for Stripe; the result comes back on /billing/return.
      if (out.kind === 'redirected') return new Promise<CheckoutOutcome>(() => {})
      if (out.kind === 'offer_ended') return { status: 'offer_ended' }
      if (out.kind === 'other_tab' || out.kind === 'busy') return { status: 'failed', reason: OTHER_TAB }
      const r = answer as Awaited<ReturnType<typeof createCheckout>> | null
      if (!r || r.ok) return { status: 'failed', reason: NOT_OPENED }
      const { code, message } = r.error
      return { status: 'failed', reason: isBillingOffCode(code) ? BILLING_OFF : OWN_WORDS.has(code) ? code : (message ?? code) }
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
