// ─── billing/buy.ts ───────────────────────────────────────────────────────────
// The /billing/buy?plan=… page: which order the URL asks for, what it costs and
// whether the founder offer applies. Pure (no React, no DOM except the one
// navigation helper at the bottom), so it is unit-tested.
//
// Every figure comes from PRICES (src/lib/pricing/plans.ts). The server picks
// the Stripe price and applies the founder coupon itself (T-491): what this
// file computes is only what the buyer reads before leaving for Stripe.

import { PRICES } from '../pricing/plans'
import { founderOfferOpen } from '../pricing/founder-offer'
import type { CheckoutOrder, FounderStatus } from '../cloud/account-client'
import { BILLING_BUY_PATH, isBuyPlan, type BuyPlan } from './billing-paths'

export { BILLING_BUY_PATH, BUY_PLANS, isBillingBuyPath, isBuyPlan, type BuyPlan } from './billing-paths'

/**
 * The order a /billing/buy URL asks for. Unknown or missing values fall back
 * to the plain choice (Pro, yearly — the one with the founder offer). A report
 * without a pack is one report: the price every page announces.
 */
export function parseBuyParams(search: string): CheckoutOrder {
  const p = new URLSearchParams(search)
  const plan = isBuyPlan(p.get('plan')) ? (p.get('plan') as BuyPlan) : 'pro'
  const interval = p.get('interval') === 'month' ? 'month' : 'year'
  if (plan === 'report') return { plan, pack: p.get('pack') === 'pack5' ? 'pack5' : 'single' }
  if (plan === 'api') return { plan, interval: 'month' }
  return { plan, interval }
}

/**
 * The URL of the buy page for an order (company names never go in a URL).
 * `go`: payment opens by itself (Pro only; the other plans need an account).
 * `lang`: the language of the page with the link; inside the app the screen keeps its own.
 */
export function billingBuyUrl(order: CheckoutOrder, opts: { go?: boolean; lang?: string } = {}): string {
  const p = new URLSearchParams({ plan: order.plan })
  if (order.plan === 'pro' || order.plan === 'project') p.set('interval', order.interval)
  if (order.plan === 'report') p.set('pack', order.pack)
  if (opts.go && order.plan === 'pro') p.set('go', '1')
  if (opts.lang) p.set('lang', opts.lang.slice(0, 2))
  return `${BILLING_BUY_PATH}?${p.toString()}`
}

const LAST_ORDER_KEY = 'ifc.billing.order'

/** What this tab is about to pay for, so that coming back without paying opens the same choice. No company name. */
export function rememberOrder(order: CheckoutOrder): void {
  try { sessionStorage.setItem(LAST_ORDER_KEY, billingBuyUrl(order)) } catch { /* private mode */ }
}

/** The buy page to go back to: the remembered choice when it is for that plan, or the plan's plain one. */
export function buyUrlAgain(plan: BuyPlan | null): string {
  let last: string | null = null
  try { last = sessionStorage.getItem(LAST_ORDER_KEY) } catch { /* private mode */ }
  const order = parseBuyParams(last?.split('?')[1] ?? '')
  return billingBuyUrl(last && (!plan || order.plan === plan) ? order : parseBuyParams(plan ? `plan=${plan}` : ''))
}

/** The URL asks for payment to open by itself: `go=1`, and only for Pro. */
export function wantsAutoStart(search: string): boolean {
  return new URLSearchParams(search).get('go') === '1' && parseBuyParams(search).plan === 'pro'
}

const round2 = (n: number) => Math.round(n * 100) / 100

export interface OrderPrice {
  /** What Stripe charges each time, VAT included (first charge before any founder discount). */
  amountEur: number
  /** 'once' for reports. */
  every: 'month' | 'year' | 'once'
  /** Yearly plans: what twelve monthly payments would cost. */
  twelveMonthlyEur: number | null
}

export function orderPrice(order: CheckoutOrder): OrderPrice {
  switch (order.plan) {
    case 'report':
      return { amountEur: order.pack === 'single' ? PRICES.report.single : PRICES.report.pack5, every: 'once', twelveMonthlyEur: null }
    case 'api':
      return { amountEur: PRICES.api.monthly, every: 'month', twelveMonthlyEur: null }
    case 'pro':
      return order.interval === 'year'
        ? { amountEur: PRICES.pro.yearly, every: 'year', twelveMonthlyEur: PRICES.pro.monthly * 12 }
        : { amountEur: PRICES.pro.monthly, every: 'month', twelveMonthlyEur: null }
    case 'project': // one price per company, whatever the number of projects
      return order.interval === 'year'
        ? { amountEur: PRICES.project.yearly, every: 'year', twelveMonthlyEur: PRICES.project.monthly * 12 }
        : { amountEur: PRICES.project.monthly, every: 'month', twelveMonthlyEur: null }
  }
}

export interface FounderOffer {
  discountPct: number
  /** The yearly price, struck through. */
  listEur: number
  /** What the first year costs with the offer. */
  firstYearEur: number
  remaining: number
  total: number
  /** ISO date (YYYY-MM-DD), last day the offer can be taken. */
  closesOn: string
}

/**
 * The founder offer for this order, or null when it must not be shown:
 * monthly billing, Report/API, the server says closed or full, the closing
 * day is past, or the server could not be asked (never shown on a guess).
 */
export function founderOffer(order: CheckoutOrder, status: FounderStatus | null, now = new Date()): FounderOffer | null {
  const f = PRICES.founder
  if (!status || !status.open || status.remaining <= 0) return null
  if (order.plan !== 'pro' && order.plan !== 'project') return null
  if (f.yearlyOnly && order.interval !== 'year') return null
  const closesOn = status.closesOn || f.closesOn
  if (!founderOfferOpen(now, closesOn)) return null
  const listEur = orderPrice(order).amountEur
  return {
    discountPct: f.discountPct,
    listEur,
    firstYearEur: round2(listEur * (1 - f.discountPct / 100)),
    remaining: Math.min(status.remaining, f.customers),
    total: f.customers,
    closesOn,
  }
}

/** A closing day as the language writes it ("31 Jan 2027"), never shifted by the time zone. */
export function formatClosesOn(iso: string, lang: string): string {
  try {
    return new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  } catch {
    return iso.slice(0, 10)
  }
}

// ── navigation (SPA: pushState + popstate, like goToBillingReturn) ───────────

export function goToBillingBuy(order: CheckoutOrder, opts: { go?: boolean } = {}): void {
  history.pushState(null, '', billingBuyUrl(order, opts))
  window.dispatchEvent(new PopStateEvent('popstate'))
}
