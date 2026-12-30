// ─── cloud/account-client.ts ──────────────────────────────────────────────────
// Authenticated companion to api-client.ts — the account/billing surface of
// the Worker (F2). Same rules: Result everywhere (D-12), zero network without
// VITE_API_URL (I-1), and NO Clerk import — the caller passes the session
// token it got from cloudAccountStore.getToken().

import type { Result } from '../result'
import { isCloudEnabled, type ApiError } from './api-client'
import type { StoredPlan } from '../plans/entitlements'
import { readBillingLang } from '../billing/billing-lang'

export interface EntitlementResponse {
  plan: StoredPlan
  planStatus: 'active' | 'past_due' | 'canceled'
  graceUntil: string | null
  orgId: string | null
  orgRole: string | null
  /** The active company's own plan (Project is the company's). Absent on older Workers. */
  org?: {
    id: string; plan: StoredPlan; status: 'active' | 'past_due' | 'canceled'; seats: number
    /** Heavy files a month for the whole company. */
    cloudMonth?: number
    /** Set when the company only sees and downloads what it has, and until when. */
    readUntil?: string | null
    trial?: TrialInfo | null
  } | null
}
/** A free trial: `asked`, its three questions are waiting; `paused`, nobody answered them in a week. */
export interface TrialInfo { state: 'running' | 'asked' | 'paused' | 'ended'; endsAt: string; asksAt: string; dueAt: string }

/**
 * The plan somebody works with: their company's when it has one, or else their own.
 * `plan` in the answer is only the person's: whoever reads that one alone shuts out
 * a company that pays.
 */
export function planInUse(e: EntitlementResponse): { plan: StoredPlan; planStatus: 'active' | 'past_due' | 'canceled' } {
  const c = e.org
  if (c && c.plan !== 'free' && (c.status !== 'canceled' || c.readUntil)) return { plan: c.plan, planStatus: c.readUntil ? 'active' : c.status }
  if (e.plan !== 'free' || !c) return { plan: e.plan, planStatus: e.planStatus }
  return { plan: 'free', planStatus: c.status }
}
/** What a screen needs to know of the company besides its plan. */
export const companyIs = (e: EntitlementResponse): { readUntil: string | null; trial: TrialInfo | null } | null => (e.org ? { readUntil: e.org.readUntil ?? null, trial: e.org.trial ?? null } : null)

export interface ApiKeySummary {
  id: string
  prefix: string
  created_at: string
  last_used_at: string | null
}

export interface CreatedApiKey extends ApiKeySummary {
  /** Full secret — returned by the Worker exactly once, never again. */
  key: string
}

const TIMEOUT_MS = 15_000

const KNOWN_CODES = new Set([
  'invalid_payload', 'unknown_rule_id', 'not_found', 'rate_limited',
  'internal', 'unauthorized', 'quota_exceeded', 'service_disabled',
  'upgrade_required', 'conflict', 'forbidden', 'company_required', 'orgs_unavailable',
  'claim_available', 'daily_cap', 'payment_pending', 'payment_processing', 'contact_support',
])

/**
 * When the envelope is missing or names a code we do not know: what the status
 * means. A bare 503 stays 'internal' (an outage is not "payments are off").
 */
function codeFromStatus(status: number): string {
  if (status === 403) return 'forbidden'
  if (status === 409) return 'conflict'
  if (status === 429) return 'rate_limited'
  return 'internal'
}

async function request<T>(
  /** null: a route anyone may call (no Authorization header). */
  token: string | null,
  path: string,
  init?: RequestInit,
): Promise<Result<T, ApiError>> {
  const base = (import.meta.env.VITE_API_URL as string | undefined) ?? ''
  if (!isCloudEnabled() || !base) return { ok: false, error: { code: 'cloud_disabled' } }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: { ...(init?.headers ?? {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: controller.signal,
    })
    if (res.ok) return { ok: true, value: (await res.json()) as T }
    let code = codeFromStatus(res.status)
    let message: string | undefined
    let payUrl: unknown
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string; payUrl?: unknown } }
      if (body?.error?.code && KNOWN_CODES.has(body.error.code)) code = body.error.code
      message = body?.error?.message
      if (code === 'payment_pending') payUrl = body.error?.payUrl
    } catch { /* non-JSON error body */ }
    const error: ApiError & { payUrl?: string } = { code: code as ApiError['code'], message }
    if (typeof payUrl === 'string') error.payUrl = payUrl
    const retryAfter = Number(res.headers.get('retry-after'))
    if (code === 'rate_limited' && Number.isFinite(retryAfter) && retryAfter > 0) error.retryAfterSeconds = retryAfter
    return { ok: false, error }
  } catch {
    return { ok: false, error: { code: 'network' } }
  } finally {
    clearTimeout(timer)
  }
}

export const getEntitlement = (token: string) =>
  request<EntitlementResponse>(token, '/entitlement')

export const listApiKeys = (token: string) =>
  request<{ keys: ApiKeySummary[] }>(token, '/keys')

export const createApiKey = (token: string) =>
  request<CreatedApiKey>(token, '/keys', { method: 'POST' })

export const revokeApiKey = (token: string, id: string) =>
  request<{ revoked: boolean }>(token, `/keys/${encodeURIComponent(id)}`, { method: 'DELETE' })

/**
 * What POST /billing/checkout is asked for (T-491 contract). The server picks
 * the Stripe price and applies the founder offer itself: the client never
 * sends amounts, price ids or coupons.
 */
export type CheckoutOrder =
  | { plan: 'pro'; interval: 'month' | 'year' }
  /** Bought by a company (the active one, or a new one called `company`): one price, all its projects. */
  | { plan: 'project'; interval: 'month' | 'year'; company?: string }
  /** Certified reports, paid once: one, or a pack of five. */
  | { plan: 'report'; pack: 'single' | 'pack5' }
  /** Public API: monthly base with checks included, then metered. */
  | { plan: 'api'; interval?: 'month' }

export interface CheckoutSession {
  url: string
  /** True when the founder discount is already on the Stripe page. */
  founderApplied?: boolean
}

/** The language of the purchase, for Stripe's page and our mail. An API that does not know the field drops it. */
const purchaseLang = (): { lang?: string } => { const lang = readBillingLang(); return lang ? { lang } : {} }

export const createCheckout = (token: string, order: CheckoutOrder) =>
  request<CheckoutSession>(token, '/billing/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    // The API still takes a quantity for Project: always one, since the price does not depend on the projects.
    body: JSON.stringify({ ...order, ...(order.plan === 'project' ? { projects: 1 } : {}), ...purchaseLang() }),
  })

// ── Pro without an account (T-499) ────────────────────────────────────────────

/** Stripe Checkout for Pro with no session: the account comes after paying. */
export const createGuestCheckout = (interval: 'month' | 'year') =>
  request<CheckoutSession>(null, '/billing/guest-checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ interval, ...purchaseLang() }),
  })

export interface GuestSession {
  /** pending: the payment has not reached the Worker yet (or the id is unknown). */
  status: 'pending' | 'ready' | 'claimed'
  /** Always masked: `j***@example.com`. */
  emailHint: string | null
}

export const getGuestSession = (id: string) =>
  request<GuestSession>(null, `/billing/guest-session?id=${encodeURIComponent(id)}`)

/** Put a purchase made without an account on the caller's: by their verified email, or by the token of the mailed link.
 *  `sessionId`: Stripe's session, so a payment is found even if its webhook is late. */
export const claimPurchase = (token: string, claimToken?: string | null, sessionId?: string | null) =>
  request<{ claimed: boolean; plan?: StoredPlan }>(token, '/billing/claim', {
    method: 'POST',
    ...(claimToken || sessionId
      ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...(claimToken ? { token: claimToken } : {}), ...(sessionId ? { sessionId } : {}) }) }
      : {}),
  })

export const createPortal = (token: string) =>
  request<{ url: string }>(token, '/billing/portal', { method: 'POST', body: '{}' })

/** The caller's subscription as Stripe sees it (read-only; the plan itself is /entitlement). */
export interface SubscriptionSummary {
  status: string
  interval: 'month' | 'year' | null
  cancelAtPeriodEnd: boolean
  cancelAt: string | null
  currentPeriodEnd: string | null
  priceId: string | null
  /** Per interval, minor units, VAT included. */
  amount: number | null
  currency: string | null
}

export const getSubscription = (token: string) =>
  request<{ subscription: SubscriptionSummary | null }>(token, '/billing/subscription')

/** Credit balances of the caller's workspace (report credits included once T-491 grants them). */
export interface CreditBalances {
  balances: Record<string, number>
}

export const getCredits = (token: string) =>
  request<CreditBalances>(token, '/credits')

/** The founder offer as Stripe counts it (public, cached 60 s by the Worker). */
export interface FounderStatus {
  open: boolean
  remaining: number
  closesOn: string
}

/** Validates the shape: anything odd reads as "closed", never as an offer. */
export function parseFounderStatus(v: unknown): FounderStatus | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (typeof o.open !== 'boolean' || typeof o.remaining !== 'number' || !Number.isFinite(o.remaining)) return null
  if (typeof o.closesOn !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(o.closesOn)) return null
  return { open: o.open, remaining: Math.max(0, Math.floor(o.remaining)), closesOn: o.closesOn.slice(0, 10) }
}

let founderCache: { at: number; value: FounderStatus | null } | null = null
const FOUNDER_CACHE_MS = 60_000

/** GET /billing/founder, no session needed. Null when unknown (no API, network, bad shape). */
export async function getFounderStatus(opts: { fetchImpl?: typeof fetch; now?: number; fresh?: boolean } = {}): Promise<FounderStatus | null> {
  const now = opts.now ?? Date.now()
  if (!opts.fresh && founderCache && now - founderCache.at < FOUNDER_CACHE_MS) return founderCache.value
  const base = (import.meta.env.VITE_API_URL as string | undefined) ?? ''
  if (!isCloudEnabled() || !base) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await (opts.fetchImpl ?? fetch)(`${base}/billing/founder`, { signal: controller.signal })
    const value = res.ok ? parseFounderStatus(await res.json()) : null
    founderCache = { at: now, value }
    return value
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

// ── Ruleset sync (F2 P6) ──────────────────────────────────────────────────────
// One table, three kinds. `content` is opaque here — the caller serialises and
// re-validates with the real parsers on import (a remote spec is no more
// trusted than a dropped file).

export type RulesetKind = 'validator_profile' | 'ids_spec' | 'eir_profile'

export interface RulesetSummary {
  id: string
  name: string
  kind: RulesetKind
  updated_at: string
}

export interface RulesetFull extends RulesetSummary {
  content: string
  created_at: string
}

export const listRulesets = (token: string, kind?: RulesetKind) =>
  request<{ rulesets: RulesetSummary[] }>(token, kind ? `/rulesets?kind=${kind}` : '/rulesets')

export const getRuleset = (token: string, id: string) =>
  request<RulesetFull>(token, `/rulesets/${encodeURIComponent(id)}`)

export const createRuleset = (token: string, body: { name: string; kind: RulesetKind; content: string }) =>
  request<{ id: string; name: string; kind: RulesetKind; created_at: string }>(token, '/rulesets', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

export const updateRuleset = (token: string, id: string, body: { name?: string; content?: string }) =>
  request<{ updated: boolean }>(token, `/rulesets/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })

export const deleteRuleset = (token: string, id: string) =>
  request<{ deleted: boolean }>(token, `/rulesets/${encodeURIComponent(id)}`, { method: 'DELETE' })

// ── Certificate history (F2 P7) ───────────────────────────────────────────────

export interface HistoryCertificate {
  cert_hash: string
  payload: { health_score: number; validated_at: string; ruleset_version: string; rules_result: unknown[] }
  status: string
  created_at: string
  verify_url: string
}

export const listCertificates = (token: string) =>
  request<{ certificates: HistoryCertificate[] }>(token, '/account/certificates')

// ── Branding (F2 §remaining-2) ────────────────────────────────────────────────
// Issuer logo as a validated data URL (png/jpeg/webp, ≤100 KB decoded — the
// Worker re-validates; this constant only powers the client-side pre-check).

export const MAX_LOGO_BYTES = 100 * 1024

export const getBranding = (token: string) =>
  request<{ logo: string | null }>(token, '/account/branding')

export const putBranding = (token: string, logo: string) =>
  request<{ ok: boolean }>(token, '/account/branding', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ logo }),
  })

export const deleteBranding = (token: string) =>
  request<{ ok: boolean }>(token, '/account/branding', { method: 'DELETE' })

// ── Project health history (T-392a, D-372) ────────────────────────────────────
// Free for any signed-in account. The Worker accepts ONLY these fields (any
// extra key → invalid_payload 400) and caps: 4 KB/snapshot (413), 50 per
// project (oldest evicted), 20 projects (quota_exceeded 429), 60 writes/hour
// (rate_limited 429). Never put IFC content here.

/** projectKey: /^[A-Za-z0-9_$.:-]{1,128}$/ (e.g. the IfcProject GlobalId). */
export interface HealthSnapshotInput {
  projectKey: string
  /** ≤ 120 chars. */
  projectName?: string
  /** Hex, 8–128 chars. */
  modelHash?: string
  /** /^IFC[0-9A-Z_]{1,16}$/ e.g. 'IFC2X3', 'IFC4', 'IFC4X3'. */
  schema: string
  /** 0–100. */
  score: number
  counts: { error: number; warning: number; info: number }
  /** ≤ 20 entries; ruleId /^[A-Za-z0-9_.:-]{1,64}$/. */
  topRules: { ruleId: string; count: number }[]
  /** ISO 8601 with offset (client time of the run). */
  ts: string
}

export interface HealthSnapshot extends HealthSnapshotInput {
  id: string
  created_at: string
}

export interface HistoryProjectSummary {
  projectKey: string
  projectName: string | null
  snapshots: number
  last: { score: number; ts: string; created_at: string }
}

export const HISTORY_LIMITS = {
  maxBytes: 4096, perProject: 50, projects: 20, writesPerHour: 60, topRules: 20,
} as const

export const listHistoryProjects = (token: string) =>
  request<{ projects: HistoryProjectSummary[] }>(token, '/account/history')

export const getProjectHistory = (token: string, projectKey: string) =>
  request<{ projectKey: string; snapshots: HealthSnapshot[] }>(token, `/account/history/${encodeURIComponent(projectKey)}`)

export const saveHealthSnapshot = (token: string, snapshot: HealthSnapshotInput) =>
  request<{ id: string; created_at: string; snapshots_in_project: number }>(token, '/account/history', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(snapshot),
  })

export const deleteProjectHistory = (token: string, projectKey: string) =>
  request<{ deleted: number }>(token, `/account/history/${encodeURIComponent(projectKey)}`, { method: 'DELETE' })

export const deleteAllHistory = (token: string) =>
  request<{ deleted: number }>(token, '/account/history', { method: 'DELETE' })
