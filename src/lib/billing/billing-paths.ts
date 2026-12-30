// ─── billing/billing-paths.ts ─────────────────────────────────────────────────
// The few names the app shell needs to route /billing/buy (kept apart from
// buy.ts so the main bundle does not pull prices or the checkout model).

export const BILLING_BUY_PATH = '/billing/buy'

export function isBillingBuyPath(rel: string): boolean {
  return rel === BILLING_BUY_PATH || rel === `${BILLING_BUY_PATH}/`
}

export const BUY_PLANS = ['pro', 'project', 'report', 'api'] as const
export type BuyPlan = (typeof BUY_PLANS)[number]

export function isBuyPlan(v: unknown): v is BuyPlan {
  return typeof v === 'string' && (BUY_PLANS as readonly string[]).includes(v)
}

/**
 * One click to pay for Pro: the buy page opens Stripe by itself (go=1), in `lang`, the
 * language of the page with the link. `from`: the notice that led there.
 */
export const proGoUrl = (interval: 'month' | 'year', lang: string, from?: string): string =>
  `${BILLING_BUY_PATH}?plan=pro&interval=${interval}&go=1&lang=${lang.slice(0, 2)}${from ? `&from=${from}` : ''}`
