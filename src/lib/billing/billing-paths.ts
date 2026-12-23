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
