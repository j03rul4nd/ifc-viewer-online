// ─── billing/billing-return.ts ────────────────────────────────────────────────
// Every way back from Stripe lands on ONE page, /billing/return?status=…:
//
//   success  — Checkout paid; the webhook may not have landed yet → poll
//   canceled — the buyer left Checkout; nothing was charged
//   portal   — back from the Customer Portal (card, plan, cancellation)
//   error    — our call to /billing/checkout|portal failed (network, 500)
//   disabled — payments are switched off (503 service_disabled)
//
// Pure helpers only (no React, no Clerk, no DOM except the two navigation
// helpers at the bottom), so the logic is unit-tested.

import type { CreditBalances, EntitlementResponse, SubscriptionSummary } from '../cloud/account-client'
import { isBuyPlan, type BuyPlan } from './billing-paths'
import type { Result } from '../result'
import type { ApiError } from '../cloud/api-client'

export const RETURN_STATUSES = ['success', 'canceled', 'portal', 'error', 'disabled'] as const
export type ReturnStatus = (typeof RETURN_STATUSES)[number]

/** Where the failed call came from — the page words its retry for it. */
export type BillingAction = 'checkout' | 'portal'

export interface ReturnParams {
  status: ReturnStatus
  /** Stripe's {CHECKOUT_SESSION_ID}; informative only, never trusted. */
  sessionId: string | null
  /** Company bought for (Project); the poll waits for that company's plan. */
  org: string | null
  from: BillingAction | null
  /** What was bought (T-491 return URLs carry it); null on older returns. */
  kind: BuyPlan | null
  /** Pro bought without an account: still to be put on one (T-499). */
  guest: boolean
}

export const BILLING_RETURN_PATH = '/billing/return'

/** Put a purchase made without an account on the signed-in one, by its email. */
export const GUEST_CLAIM_URL = '/billing/return?status=success&guest=1'

export function isBillingReturnPath(rel: string): boolean {
  return rel === BILLING_RETURN_PATH || rel === `${BILLING_RETURN_PATH}/`
}

export function parseReturnParams(search: string): ReturnParams {
  const p = new URLSearchParams(search)
  const raw = p.get('status') ?? ''
  // The old ?billing=cancel spelling and anything unknown read as "canceled"
  // only when it says so; an unknown status is an error page, never success.
  const status: ReturnStatus =
    raw === 'cancel' ? 'canceled'
      : (RETURN_STATUSES as readonly string[]).includes(raw) ? (raw as ReturnStatus)
        // The link mailed to a guest buyer: ?guest=1&claim=… and no status.
        : !raw && p.get('guest') === '1' ? 'success' : 'error'
  const sessionId = /^cs_(test|live)_[A-Za-z0-9]+$/.test(p.get('session_id') ?? '') ? p.get('session_id') : null
  const orgRaw = p.get('org')
  const org = orgRaw && /^org_\w+$/.test(orgRaw) ? orgRaw : null
  const fromRaw = p.get('from')
  const from = fromRaw === 'checkout' || fromRaw === 'portal' ? fromRaw : null
  const kindRaw = p.get('kind')
  const kind = isBuyPlan(kindRaw) ? kindRaw : null
  return { status, sessionId, org, from, kind, guest: p.get('guest') === '1' }
}

export interface ReturnExtra { from?: BillingAction; kind?: BuyPlan }

export function billingReturnUrl(status: ReturnStatus, extra: ReturnExtra = {}): string {
  const p = new URLSearchParams({ status })
  if (extra.from) p.set('from', extra.from)
  if (extra.kind) p.set('kind', extra.kind)
  return `${BILLING_RETURN_PATH}?${p.toString()}`
}

/**
 * Stripe sessions made before T-490 return to /?billing=success|cancel|
 * portal_return(&org=…). Where that should go now, or null.
 */
export function legacyBillingReturn(search: string): string | null {
  const p = new URLSearchParams(search)
  const billing = p.get('billing')
  const status: ReturnStatus | null =
    billing === 'success' ? 'success' : billing === 'cancel' ? 'canceled' : billing === 'portal_return' ? 'portal' : null
  if (!status) return null
  const next = new URLSearchParams({ status })
  const org = p.get('org')
  if (status === 'success' && org && /^org_\w+$/.test(org)) next.set('org', org)
  return `${BILLING_RETURN_PATH}?${next.toString()}`
}

/** Which return page a failed /billing/* call should show. */
export function failureStatus(code: string): 'disabled' | 'error' {
  return code === 'service_disabled' || code === 'cloud_disabled' ? 'disabled' : 'error'
}

// ── success: poll the truth until the webhook lands ───────────────────────────

export const POLL_TIMEOUT_MS = 30_000
export const POLL_INTERVAL_MS = 2_000

export interface PollDeps {
  getToken: () => Promise<string | null>
  getEntitlement: (token: string) => Promise<Result<EntitlementResponse, ApiError>>
  sleep?: (ms: number) => Promise<void>
  now?: () => number
  /** Stop early (component unmounted). */
  cancelled?: () => boolean
}

export type PollOutcome =
  | { kind: 'active'; entitlement: EntitlementResponse }
  | { kind: 'timeout' }
  | { kind: 'signed_out' }
  | { kind: 'cancelled' }

/**
 * Poll GET /entitlement every 2 s for up to 30 s until the plan is paid.
 * Someone already on Pro who buys Project waits for the company, not for
 * their own plan (org).
 */
export async function waitForPaidPlan(
  deps: PollDeps,
  opts: {
    org?: string | null; timeoutMs?: number; intervalMs?: number
    /** Which plan counts as "bought" (default: any paid plan, for that org when given). */
    accept?: (e: EntitlementResponse) => boolean
    /** Project: the COMPANY's plan counts (`e.org`), not the person's. */
    project?: boolean
  } = {},
): Promise<PollOutcome> {
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const now = deps.now ?? Date.now
  const deadline = now() + (opts.timeoutMs ?? POLL_TIMEOUT_MS)
  const org = opts.org ?? null
  const paid = (e: EntitlementResponse) => opts.project
    ? companyOnProject(e, org)
    : e.plan !== 'free' && e.planStatus !== 'canceled' && (!org || e.orgId === org) && (opts.accept?.(e) ?? true)
  // Check, then sleep, until the deadline: the check after the last sleep
  // still counts, so a webhook landing in the final seconds is not missed.
  for (;;) {
    if (deps.cancelled?.()) return { kind: 'cancelled' }
    const token = await deps.getToken()
    if (!token) return { kind: 'signed_out' }
    const r = await deps.getEntitlement(token)
    if (r.ok && paid(r.value)) return { kind: 'active', entitlement: r.value }
    if (now() >= deadline) return { kind: 'timeout' }
    await sleep(opts.intervalMs ?? POLL_INTERVAL_MS)
  }
}

/** The API plan as the Worker stores it ('developer' today; 'api' accepted too). */
export const isApiPlan = (e: Pick<EntitlementResponse, 'plan'>): boolean =>
  (e.plan as string) === 'api' || e.plan === 'developer'

/** Project as the Worker stores it ('reception'; 'org' and 'team' are older names). */
export const isProjectPlan = (e: Pick<EntitlementResponse, 'plan'>): boolean =>
  e.plan === 'reception' || e.plan === 'org' || e.plan === 'team' || e.plan === 'enterprise'

/** The session's company is on Project (the one just paid for, when `org` is given). */
export const companyOnProject = (e: EntitlementResponse, org: string | null = null): boolean =>
  Boolean(e.org && (!org || e.org.id === org) && isProjectPlan({ plan: e.org.plan }) && e.org.status !== 'canceled')

// ── success for one-off and metered buys: poll the credits ─────────────────

/** Report credits as the Worker names them (T-491 may use either key). */
export function reportCreditsOf(c: CreditBalances | null | undefined): number {
  const b = c?.balances ?? {}
  const n = Number(b.report ?? b.reports ?? 0)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

export function apiChecksOf(c: CreditBalances | null | undefined): number {
  const n = Number(c?.balances?.api ?? 0)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
}

export interface CreditPollDeps {
  getToken: () => Promise<string | null>
  getCredits: (token: string) => Promise<Result<CreditBalances, ApiError>>
  sleep?: (ms: number) => Promise<void>
  now?: () => number
  cancelled?: () => boolean
}

export type CreditPollOutcome =
  | { kind: 'active'; amount: number }
  | { kind: 'timeout' }
  | { kind: 'signed_out' }
  | { kind: 'cancelled' }

/**
 * Poll GET /credits until `amountOf` reads more than zero (the webhook has
 * credited the purchase), every 2 s for up to 30 s. Same loop as
 * waitForPaidPlan: the check after the last sleep still counts.
 */
export async function waitForCredits(
  deps: CreditPollDeps,
  amountOf: (c: CreditBalances) => number,
  opts: { timeoutMs?: number; intervalMs?: number } = {},
): Promise<CreditPollOutcome> {
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const now = deps.now ?? Date.now
  const deadline = now() + (opts.timeoutMs ?? POLL_TIMEOUT_MS)
  for (;;) {
    if (deps.cancelled?.()) return { kind: 'cancelled' }
    const token = await deps.getToken()
    if (!token) return { kind: 'signed_out' }
    const r = await deps.getCredits(token)
    const amount = r.ok ? amountOf(r.value) : 0
    if (amount > 0) return { kind: 'active', amount }
    if (now() >= deadline) return { kind: 'timeout' }
    await sleep(opts.intervalMs ?? POLL_INTERVAL_MS)
  }
}

// ── portal: what changed while the buyer was in the portal ───────────────────

/** Saved right before leaving for the portal, read on the way back. */
export interface PortalSnapshot {
  interval: 'month' | 'year' | null
  cancelAtPeriodEnd: boolean
  status: string | null
  at: number
}

export const PORTAL_SNAPSHOT_KEY = 'ifc.billing.portalSnapshot'
/** A snapshot older than this is from another visit and is ignored. */
export const PORTAL_SNAPSHOT_TTL_MS = 2 * 60 * 60 * 1000

export function snapshotOf(sub: SubscriptionSummary | null, at = Date.now()): PortalSnapshot {
  return {
    interval: sub?.interval ?? null,
    cancelAtPeriodEnd: Boolean(sub?.cancelAtPeriodEnd),
    status: sub?.status ?? null,
    at,
  }
}

export function readPortalSnapshot(raw: string | null, now = Date.now()): PortalSnapshot | null {
  if (!raw) return null
  try {
    const s = JSON.parse(raw) as Partial<PortalSnapshot>
    if (typeof s.at !== 'number' || now - s.at > PORTAL_SNAPSHOT_TTL_MS || now < s.at) return null
    return {
      interval: s.interval === 'month' || s.interval === 'year' ? s.interval : null,
      cancelAtPeriodEnd: Boolean(s.cancelAtPeriodEnd),
      status: typeof s.status === 'string' ? s.status : null,
      at: s.at,
    }
  } catch {
    return null
  }
}

export type PortalOutcomeKind =
  | 'active'           // nothing to report: the plan is on and renews
  | 'renewed'          // a scheduled cancellation was undone
  | 'cancel_scheduled' // ends at the period end
  | 'changed'          // monthly ↔ yearly
  | 'past_due'         // still waiting for a working card
  | 'ended'            // no paid plan any more
  | 'none'             // never subscribed
  | 'updated'          // paid plan, but Stripe's details could not be read

export interface PortalOutcome {
  kind: PortalOutcomeKind
  interval: 'month' | 'year' | null
  /** ISO date: renewal, or the end of the plan when a cancellation is scheduled. */
  date: string | null
}

export function describePortalReturn(
  before: PortalSnapshot | null,
  sub: SubscriptionSummary | null,
  entitlement: Pick<EntitlementResponse, 'plan' | 'planStatus' | 'graceUntil'> | null,
  /** False when GET /billing/subscription failed: never claim "nothing changed" then. */
  subscriptionKnown = true,
): PortalOutcome {
  if (!sub) {
    const paid = !!entitlement && entitlement.plan !== 'free'
    if (paid && entitlement.planStatus === 'past_due') return { kind: 'past_due', interval: null, date: entitlement.graceUntil }
    if (paid && entitlement.planStatus !== 'canceled') return { kind: subscriptionKnown ? 'active' : 'updated', interval: null, date: null }
    return { kind: subscriptionKnown ? 'none' : 'ended', interval: null, date: null }
  }
  const interval = sub.interval
  const endsAt = sub.cancelAt ?? sub.currentPeriodEnd
  if (sub.status === 'canceled' || sub.status === 'incomplete_expired' || entitlement?.planStatus === 'canceled') {
    return { kind: 'ended', interval, date: null }
  }
  if (sub.status === 'past_due' || sub.status === 'unpaid' || entitlement?.planStatus === 'past_due') {
    return { kind: 'past_due', interval, date: entitlement?.graceUntil ?? null }
  }
  if (sub.cancelAtPeriodEnd || sub.cancelAt) return { kind: 'cancel_scheduled', interval, date: endsAt }
  if (before?.cancelAtPeriodEnd) return { kind: 'renewed', interval, date: sub.currentPeriodEnd }
  if (before?.interval && interval && before.interval !== interval) return { kind: 'changed', interval, date: sub.currentPeriodEnd }
  return { kind: 'active', interval, date: sub.currentPeriodEnd }
}

// ── navigation (SPA: pushState + popstate, like the auth pages) ──────────────

export function goToBillingReturn(status: ReturnStatus, extra: ReturnExtra = {}): void {
  history.pushState(null, '', billingReturnUrl(status, extra))
  window.dispatchEvent(new PopStateEvent('popstate'))
}
