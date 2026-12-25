// ─── Checkout model (provider-agnostic) ───────────────────────────────────────
// Everything the checkout screen needs to show the buyer the exact total before
// they leave for the payment page. Pure and isomorphic — no provider SDK in here.
//
// Every price includes VAT and Stripe adds or takes off nothing (no Stripe Tax:
// ifc-cloud-api docs/GO_LIVE.md): the list price, less the founder discount, is
// what is paid. The billing address and the tax ID are asked on Stripe's page,
// which puts them on the invoice. This screen makes no other tax statement.

import { PLANS, CREDIT_PACKS, type PlanId, type BillingPeriod } from './catalog'
import { formatEur } from './plans'

export type CheckoutItem =
  | { kind: 'plan'; plan: Exclude<PlanId, 'free' | 'business'>; period: BillingPeriod }
  | { kind: 'pack'; pack: string }

export interface Buyer {
  /** Project only: the name of the company it is for. */
  companyName?: string
}

export interface CheckoutQuote {
  label: string
  detail: string
  /** The catalogue price, VAT included. */
  listEur: number
  /** The founder discount and its percentage; 0 without it. */
  discountEur: number
  discountPct: number
  /** What Stripe charges: list − discount, to the cent. */
  totalEur: number
  recurring: BillingPeriod | null
  /** Yearly plans: what twelve monthly payments would have cost. */
  savingEur: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function itemPrice(item: CheckoutItem): { label: string; detail: string; listEur: number; recurring: BillingPeriod | null; savingEur: number } {
  if (item.kind === 'pack') {
    const p = CREDIT_PACKS.find((x) => x.id === item.pack)
    if (!p) throw new Error(`Unknown pack ${item.pack}`)
    return { label: `${p.name} pack`, detail: `${p.credits} credits · valid 12 months`, listEur: p.priceEur, recurring: null, savingEur: 0 }
  }
  const plan = PLANS.find((x) => x.id === item.plan)
  if (!plan || plan.monthlyEur === null || plan.yearlyEur === null) throw new Error(`Plan ${item.plan} is not sold online`)
  const yearly = item.period === 'yearly'
  return {
    label: `${plan.name} — ${yearly ? 'yearly' : 'monthly'}`,
    detail: plan.features[0] ?? plan.audience,
    listEur: yearly ? plan.yearlyEur : plan.monthlyEur,
    recurring: item.period,
    savingEur: yearly ? round2(plan.monthlyEur * 12 - plan.yearlyEur) : 0,
  }
}

/** The exact amount the buyer pays: the same for everybody, as /billing/buy says. */
export function quote(item: CheckoutItem, discountPct = 0): CheckoutQuote {
  const base = itemPrice(item)
  const total = round2(base.listEur * (1 - discountPct / 100))
  return {
    label: base.label, detail: base.detail, listEur: base.listEur,
    discountEur: round2(base.listEur - total), discountPct, totalEur: total,
    recurring: base.recurring, savingEur: base.savingEur,
  }
}

export const fmtEur = (n: number, locale?: string) =>
  formatEur(round2(n), locale ?? currentLocale())

/** The page language (html lang), so prices read the way the rest of the screen does. */
function currentLocale(): string | undefined {
  return typeof document !== 'undefined' ? document.documentElement.lang || undefined : undefined
}

// ── Provider seam ─────────────────────────────────────────────────────────────

export type CheckoutOutcome =
  | { status: 'paid'; reference: string }
  | { status: 'canceled' }
  | { status: 'failed'; reason: string }
  /** The quote had the founder discount and the server did not apply it: nothing opened, the full price has to be said first. */
  | { status: 'offer_ended' }

export interface CheckoutProvider {
  /** Hands the buyer to the payment page and resolves when they come back. */
  start(item: CheckoutItem, buyer: Buyer, quote: CheckoutQuote): Promise<CheckoutOutcome>
}

/** Design preview: nothing is charged; the outcome is chosen by the reviewer. */
export function previewProvider(outcome: CheckoutOutcome['status'], delayMs = 900): CheckoutProvider {
  return {
    start: () => new Promise((resolve) => setTimeout(() => resolve(
      outcome === 'paid' ? { status: 'paid', reference: 'PREVIEW-0001' }
        : outcome === 'canceled' ? { status: 'canceled' }
          : { status: 'failed', reason: 'Your bank declined the payment (card_declined).' },
    ), delayMs)),
  }
}
