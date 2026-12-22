// ─── cloud/account-client.ts ──────────────────────────────────────────────────
// Authenticated companion to api-client.ts — the account/billing surface of
// the Worker (F2). Same rules: Result everywhere (D-12), zero network without
// VITE_API_URL (I-1), and NO Clerk import — the caller passes the session
// token it got from cloudAccountStore.getToken().

import type { Result } from '../result'
import { isCloudEnabled, type ApiError } from './api-client'
import type { StoredPlan } from '../plans/entitlements'

export interface EntitlementResponse {
  plan: StoredPlan
  planStatus: 'active' | 'past_due' | 'canceled'
  graceUntil: string | null
  orgId: string | null
  orgRole: string | null
}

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
  'upgrade_required',
])

async function request<T>(
  token: string,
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
      headers: { ...(init?.headers ?? {}), Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
    if (res.ok) return { ok: true, value: (await res.json()) as T }
    let code = 'internal'
    let message: string | undefined
    try {
      const body = (await res.json()) as { error?: { code?: string; message?: string } }
      if (body?.error?.code && KNOWN_CODES.has(body.error.code)) code = body.error.code
      message = body?.error?.message
    } catch { /* non-JSON error body */ }
    return { ok: false, error: { code: code as ApiError['code'], message } }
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

export type CheckoutOrder =
  | { plan: 'pro'; interval: 'month' | 'year' }
  /** Bought by a company: the active one, or a new one called `company`. */
  | { plan: 'project'; interval: 'month' | 'year'; projects: number; company?: string }

export const createCheckout = (token: string, order: CheckoutOrder) =>
  request<{ url: string }>(token, '/billing/checkout', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(order),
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
