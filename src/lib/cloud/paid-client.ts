// ─── paid-client ──────────────────────────────────────────────────────────────
// Typed client for the v6 paid API (ifc-cloud-api: team, issues, quality gate,
// Reception, credits, webhooks). Same invariants as account-client: zero
// network without VITE_API_URL, no Clerk import — the caller's session token
// comes from getPaidToken().
//
// Local development: with VITE_PAID_DEV_SESSION=dev:<user>[:<org>] in a dev
// build, that string is the bearer token; the API accepts it only when it runs
// with ENVIRONMENT=development and DEV_AUTH=true (wrangler dev + docker).

import type { ApiHow, ApiPass, ApiPassed, ApiTell, ApiTogether, Hears } from './together-api'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import type { Result } from '../result'
import type { TrialInfo } from './account-client'

export type PaidErrorCode =
  | 'network' | 'cloud_disabled' | 'unauthorized' | 'forbidden' | 'plan_required' | 'not_found'
  | 'invalid_payload' | 'service_disabled' | 'gate_blocked' | 'bad_transition' | 'no_seat' | 'last_owner'
  | 'overage_confirmation' | 'already_requested' | 'consent_required' | 'not_allowed_for_role' | 'suspended' | 'own_version' | 'not_shared' | 'not_a_member' | 'org_unavailable' | 'quota_exceeded' | 'internal' | 'unsubscribed' | 'upgrade_required' | 'conflict' | 'gone' | 'password_required' | 'wrong_password' | 'file_too_large' | 'storage_full' | 'conflict' | 'parts_missing' | 'expired' | 'join_failed' | 'not_validated' | 'too_large' | 'naming' | 'rate_limited' | 'confirmation_required' | 'unknown_app' | 'bad_redirect' | 'invalid_scope' | 'approval_required' | 'company_required' | 'trial_used' | 'already_paid' | 'no_organization'

export interface PaidError { code: PaidErrorCode; message?: string; reasons?: string[]; /** On a 409 edit conflict: the row as it is now on the server. */ current?: Record<string, unknown> }
export type PaidResult<T> = Result<T, PaidError>

const TIMEOUT_MS = 15_000

export function paidApiBase(): string {
  return ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/$/, '')
}

/** Dev-only session string, ignored in production builds. */
export function devSession(): string | null {
  if (!import.meta.env.DEV) return null
  const s = import.meta.env.VITE_PAID_DEV_SESSION as string | undefined
  return s && /^dev:user_[A-Za-z0-9]+(:org_[A-Za-z0-9]+)?$/.test(s) ? s : null
}

/**
 * Where the paid workspace reads and writes. One answer for every screen:
 *   sample — sample data, nothing leaves the browser (public preview, tests);
 *   local  — a dev build talking to ifc-cloud-api on this machine
 *            (wrangler dev + docker, `dev:` session; see docs/PAID_LOCAL.md);
 *   cloud  — a signed-in session against the deployed API (dark today).
 * `signedIn` comes from the account store; callers pass it so this stays pure.
 */
export type PaidDataSource = 'sample' | 'local' | 'cloud'

export function paidDataSource(signedIn: boolean): PaidDataSource {
  const base = paidApiBase()
  if (!base) return 'sample'
  if (devSession() && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) return 'local'
  return signedIn ? 'cloud' : 'sample'
}

/** The page of a client, without an account. */
export async function readClientPage(token: string, password?: string): Promise<PaidResult<{ company: string; published_at: string; content: unknown }>> {
  const base = paidApiBase()
  if (!base) return { ok: false, error: { code: 'cloud_disabled' } }
  try {
    const res = await fetch(`${base}/client-page`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, ...(password ? { password } : {}) }), signal: AbortSignal.timeout(60_000) })
    const body = await res.json().catch(() => null) as { error?: { code?: PaidErrorCode } } | null
    return res.ok ? { ok: true, value: body as never } : { ok: false, error: { code: body?.error?.code ?? 'internal' } }
  } catch { return { ok: false, error: { code: 'network' } } }
}

/** What an invitation is for, before having an account. */
export async function openInvite(token: string): Promise<PaidResult<{ company: string; name: string; role: ApiRole; expired: boolean }>> {
  const base = paidApiBase()
  if (!base) return { ok: false, error: { code: 'cloud_disabled' } }
  try {
    const res = await fetch(`${base}/team/invite`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }), signal: AbortSignal.timeout(TIMEOUT_MS) })
    const body = await res.json().catch(() => null) as { error?: { code?: PaidErrorCode } } | null
    return res.ok ? { ok: true, value: body as never } : { ok: false, error: { code: body?.error?.code ?? 'internal' } }
  } catch { return { ok: false, error: { code: 'network' } } }
}

/** What a trial link gives, before having an account. */
export async function openTrial(token: string): Promise<PaidResult<{ days: number; every_days: number; expired: boolean }>> {
  const base = paidApiBase()
  if (!base) return { ok: false, error: { code: 'cloud_disabled' } }
  try {
    const res = await fetch(`${base}/trial/open`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }), signal: AbortSignal.timeout(TIMEOUT_MS) })
    const body = await res.json().catch(() => null) as { error?: { code?: PaidErrorCode } } | null
    return res.ok ? { ok: true, value: body as never } : { ok: false, error: { code: body?.error?.code ?? 'internal' } }
  } catch { return { ok: false, error: { code: 'network' } } }
}
/** The three answers of a trial; the last two only when they want to be quoted. */
export interface TrialAnswers { used_for: string; missing: string; would_pay: 'yes' | 'not_yet' | 'no'; quote?: string; quote_by?: string }

export async function getPaidToken(): Promise<string | null> {
  return devSession() ?? (await useCloudAccountStore.getState().getToken?.()) ?? null
}

async function request<T>(path: string, init?: RequestInit, within = TIMEOUT_MS): Promise<PaidResult<T>> {
  const base = paidApiBase()
  if (!base) return { ok: false, error: { code: 'cloud_disabled' } }
  const token = await getPaidToken().catch(() => null)
  // Whoever is signed in and gets no token has no connection: they are not somebody else.
  if (!token) return { ok: false, error: { code: useCloudAccountStore.getState().status === 'signed-in' ? 'network' : 'unauthorized' } }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), within)
  try {
    const res = await fetch(`${base}${path}`, {
      ...init,
      headers: { ...(init?.body ? { 'Content-Type': 'application/json' } : {}), ...(init?.headers ?? {}), Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
    if (res.status === 204) return { ok: true, value: undefined as T }
    const body = await res.json().catch(() => null) as ({ error?: PaidError & { code?: string }; current?: Record<string, unknown> } & T) | null
    if (res.ok) return { ok: true, value: body as T }
    const e = body?.error
    return { ok: false, error: { code: (e?.code as PaidErrorCode) ?? 'internal', message: e?.message, reasons: e?.reasons, ...(body?.current ? { current: body.current } : {}) } }
  } catch {
    return { ok: false, error: { code: 'network' } }
  } finally {
    clearTimeout(timer)
  }
}

/** Supplier side of Reception: no account, the supplier token is the credential. */
export async function supplierRequest<T>(token: string, path: string, body?: unknown, method: 'GET' | 'POST' = 'POST'): Promise<PaidResult<T>> {
  const base = paidApiBase()
  if (!base) return { ok: false, error: { code: 'cloud_disabled' } }
  try {
    const res = await fetch(`${base}${path}`, method === 'GET'
      ? { method, headers: { 'X-Supplier-Token': token } }
      : { method, headers: { 'Content-Type': 'application/json', 'X-Supplier-Token': token }, body: JSON.stringify(body ?? {}) })
    const json = await res.json().catch(() => null) as ({ error?: { code?: string; message?: string } } & T) | null
    if (res.ok) return { ok: true, value: json as T }
    return { ok: false, error: { code: (json?.error?.code as PaidErrorCode) ?? 'internal', message: json?.error?.message } }
  } catch {
    return { ok: false, error: { code: 'network' } }
  }
}

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * A supplier delivers one file: register (idempotent on the file hash) →
 * PUT straight to storage → confirm. A replay of the same file skips the PUT.
 */
/** What the client sees when opening a share link (no session). */
export async function openClientLink(token: string, password?: string): Promise<PaidResult<ApiOpenedLink>> {
  const base = paidApiBase()
  if (!base) return { ok: false, error: { code: 'cloud_disabled' } }
  try {
    const res = await fetch(`${base}/l/${encodeURIComponent(token)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(password ? { password } : {}) })
    const body = await res.json().catch(() => null) as ({ error?: { code?: string; message?: string } } & ApiOpenedLink) | null
    return res.ok ? { ok: true, value: body as ApiOpenedLink } : { ok: false, error: { code: (body?.error?.code as PaidErrorCode) ?? 'internal', message: body?.error?.message } }
  } catch { return { ok: false, error: { code: 'network' } } }
}

/** Public unsubscribe link (no session): the token from the message footer. */
export async function unsubscribeByToken(token: string): Promise<PaidResult<{ unsubscribed: boolean }>> {
  const base = paidApiBase()
  if (!base) return { ok: false, error: { code: 'cloud_disabled' } }
  try {
    const res = await fetch(`${base}/mail/unsubscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
    return res.ok ? { ok: true, value: await res.json() } : { ok: false, error: { code: res.status === 400 ? 'invalid_payload' : 'internal' } }
  } catch { return { ok: false, error: { code: 'network' } } }
}

/** `source` sets the validation priority: the upload page (a person waits) before a watched folder's bulk drop. */
export async function deliverFile(token: string, requirementSlug: string, fileName: string, bytes: ArrayBuffer, source: 'page' | 'folder' | 'api' = 'api'): Promise<PaidResult<{ deliveryId: string; replayed: boolean; fileHash: string }>> {
  const fileHash = await sha256Hex(bytes)
  const reg = await supplierRequest<{ delivery: { id: string }; upload: { url: string } | null; replayed: boolean }>(token, '/reception/deliveries', { requirement_slug: requirementSlug, file_name: fileName, file_hash: fileHash, size_bytes: bytes.byteLength, source })
  if (!reg.ok) return reg
  if (reg.value.upload) {
    try {
      const put = await fetch(reg.value.upload.url, { method: 'PUT', body: bytes })
      if (!put.ok) return { ok: false, error: { code: 'network', message: `upload failed (${put.status})` } }
    } catch { return { ok: false, error: { code: 'network', message: 'upload failed' } } }
  }
  const done = await supplierRequest<unknown>(token, `/reception/deliveries/${reg.value.delivery.id}/uploaded`)
  if (!done.ok) return done
  return { ok: true, value: { deliveryId: reg.value.delivery.id, replayed: reg.value.replayed, fileHash } }
}

export interface ApiSupplierProject { name: string; slug: string; min_score: number; ids_name?: string | null; naming?: boolean; note?: string; check?: string; project?: string; profile?: string; profile_version?: number; due_day?: number; due_hour?: number; client?: string; place?: string }
export interface ApiSupplierDelivery extends ApiFaults { by_person?: boolean; id: string; file_name: string; file_hash: string; project: string; score: number | null; verdict: 'pending' | 'accepted' | 'rejected'; reason: string | null; file_status?: ApiFileStatus; uploaded: boolean; received_at: string }
export interface ApiSupplierHome { supplier: { name: string }; receiver: string; max_file_mb: number; projects: ApiSupplierProject[]; deliveries: ApiSupplierDelivery[] }

/** The supplier's own page: no account, only the token from their link. One retry on a network blip. */
export async function supplierHome(token: string, project = ''): Promise<PaidResult<ApiSupplierHome>> {
  const path = `/reception/supplier${project ? `?project=${encodeURIComponent(project)}` : ''}`
  const r = await supplierRequest<ApiSupplierHome>(token, path, undefined, 'GET')
  return !r.ok && r.error.code === 'network' ? supplierRequest<ApiSupplierHome>(token, path, undefined, 'GET') : r
}

/** The link a supplier opens: token and project in the hash, so neither reaches a server log or a Referer. */
export function supplierUploadUrl(origin: string, token: string, projectSlug: string): string {
  return `${origin}/deliver#t=${encodeURIComponent(token)}&p=${encodeURIComponent(projectSlug)}`
}

/** The link in a client e-mail: no account, the token is the key. */
export async function unsubscribeByLink(token: string): Promise<{ ok: boolean }> {
  const base = paidApiBase()
  if (!base) return { ok: false }
  const r = await fetch(`${base}/mail/unsubscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }).catch(() => null)
  return { ok: !!r?.ok }
}

/** Reads retry once on a network failure (a dropped keep-alive socket, a blip); writes never retry blindly. */
const get = async <T>(path: string): Promise<PaidResult<T>> => {
  const r = await request<T>(path)
  return !r.ok && r.error.code === 'network' ? request<T>(path) : r
}
const send = <T>(method: string, path: string, body?: unknown, within?: number) => request<T>(path, { method, body: body === undefined ? undefined : JSON.stringify(body) }, within)

// ── Shapes (snake_case as the API sends them) ────────────────────────────────

export type ApiRole = 'owner' | 'admin' | 'editor' | 'reviewer' | 'viewer' | 'guest'
export interface ApiMe { user_id: string; org_id: string | null; role: ApiRole; can: string[]; projects?: string[] | null }
/** `name`: what whoever invited them wrote, or what they changed it to. Null for who made the company. */
export interface ApiMember { user_id: string; name?: string | null; role: ApiRole; since: string }
export interface ApiInvite { id: string; name: string; role: ApiRole; created_at: string; expires_at: string; expired: boolean }
export interface ApiTeam { company?: string; me?: string; /** This person may invite and take out. */ manage?: boolean; members: ApiMember[]; invites?: ApiInvite[]; seats: { paid: number; used: number } }
/** A project several people of the company work on (../workspace/share). */
export interface ApiShared { id: string; name: string; rev: number; with_files: boolean; mine: boolean; updated_by: string | null; by_me: boolean; updated_at: string }
export interface ApiClientPage { id: string; name: string; token: string; password: boolean; /** Closed after too many wrong passwords. */ locked: boolean; content_hash: string; views: number; viewed_at: string | null; published_at: string }
/** Name, SHA-256 and bytes of a part. */
export interface ApiPart { n: string; h: string; s: number }
/** What this person may do with the shared projects, as the server says it each time: save all of them, only say something, or only look. A server of before does not say it. */
export type ApiMay = 'all' | 'say' | 'look'
/** What somebody who cannot save the project says of it (../workspace/share/said). `may`: what they could do then. */
export interface ApiSaid { user: string; name: string | null; by_me: boolean; h: string; s: number; url: string; may: string[] }
export type ApiSharedNow = { rev: number; same: true; may?: ApiMay } | { rev: number; same: false; may?: ApiMay; said?: ApiSaid[]; name: string; with_files: boolean; /** Of the ones that every change touches, where to read them. */ parts: Array<ApiPart & { url?: string }>; updated_by: string | null; by_me: boolean; updated_at: string }
export interface ApiIssue { number: number; title: string; status: 'open' | 'in_progress' | 'resolved' | 'closed'; priority: 'low' | 'normal' | 'high' | 'critical'; assignee_id: string | null; element_guids: string[]; due_at: string | null; rule_id: string | null; delivery_id: string | null; created_at: string; updated_at: string }
export interface ApiVersion { id: string; container: string; revision: number; file_name: string; state: 'wip' | 'shared' | 'published' | 'archived'; suitability: string; score: number | null; failed_specs: number | null; uploaded_by: string | null; created_at: string; validated_at: string | null }
export interface ApiStandard { min_score: number; require_review: boolean; auto_issues: boolean; requirement_set_id: string | null }
export interface ApiAuditEvent { type: string; actor_id: string | null; from: string | null; to: string | null; details: Record<string, unknown>; at: string }
/** The delivered file itself: still waiting, fine, cut short / unclosed, not an IFC, or not the file declared. */
export type ApiFileStatus = 'pending' | 'ok' | 'damaged' | 'not_ifc' | 'mismatch'
export interface ApiDelivery extends ApiFaults { uploaded?: boolean; /** It came by the project's link: the name is what they wrote, nobody checked it. */ by_link?: boolean; contact?: string | null; file_status?: ApiFileStatus; auto?: { verdict: 'pending' | 'accepted' | 'rejected'; reason: string | null; at: string | null } | null; review?: { verdict: 'pending' | 'accepted' | 'rejected'; reason: string | null; by: string; at: string | null } | null; id: string; file_name: string; file_hash?: string; size_bytes?: number; supplier_id?: string; requirement_set_id?: string; decided_at?: string | null; decided_by?: string | null; supplier: string; requirement_set: string; score: number | null; required_score: number; failed_specs: number | null; verdict: 'pending' | 'accepted' | 'rejected'; reason: string | null; received_at: string; sealed_at: string | null }
export interface ApiSupplier { id: string; created_at?: string; revoked_at?: string | null; name: string; discipline: string | null; deliveries: number; decided: number; firstTimeRate: number; avgScore: number | null; trend: number[] }
export interface ApiCredits { plan: string; balances: { cloud: number; ai: number; api: number }; monthly: { cloud: number; ai: number; api: number } }
export interface ApiRequirementVersion { version: number; note: string; created_by: string; created_at: string }
/** `link`: the project's own link for handing files over (./inbox); null = none, or closed. */
export interface ApiRequirementSet { id: string; name: string; slug: string; min_score: number; content?: string; deliveries?: number; link?: string | null; link_made_at?: string | null; ids_name?: string | null }
/** What our check found, rule by rule, and the names of the requirements of the IDS that fail. */
export interface ApiFaults { rules?: { rule_id: string; count: number; severity: 'error' | 'warning' | 'info' }[]; specs?: string[]; /** We could not check it: our fault, a person looks at it. */ not_checked?: boolean }
export interface ApiMail { id: string; to: string; subject: string; kind: string; ref_type: string | null; ref_id: string | null; status: 'awaiting' | 'queued' | 'sent' | 'delivered' | 'bounced' | 'complained' | 'failed' | 'cancelled'; approved_by?: string | null; sent_at?: string | null; error?: string | null; created_by: string; created_at: string; cancelled_at: string | null }
export type ApiMailKind = 'delivery_rejected' | 'delivery_accepted' | 'issue_digest' | 'clash_report' | 'other'
export interface ApiContact { id: string; email: string; name: string | null; lang: string; consent_at: string | null; consent_source: string | null; unsubscribed_at: string | null; created_at: string }
export interface ApiRuleset { id: string; name: string; kind: string; content: string; created_at: string; updated_at: string }
export interface ApiClientLink { id: string; label: string; project: string; version: string; expires_at: string | null; password: boolean; allow_download: boolean; show_report: boolean; views: number; state: 'active' | 'expired' | 'revoked' | 'locked'; created_at: string }
export interface ApiOpenedLink { label: string; project: string; version: string; expires_at: string | null; allow_download: boolean; show_report: boolean }
export interface ApiEndpoint { id: string; url: string; events: string[]; created_at: string }

export type ApiOnboardingStep = 'project' | 'requirements' | 'suppliers' | 'connect' | 'first_delivery'
export interface ApiOnboarding { steps: { key: ApiOnboardingStep; done: boolean; by: 'data' | 'mark' | null; manual: boolean }[]; done: number; total: number; dismissed: boolean }
/** Everything of one project, as the server exports it (format ifcviewer.project-export/1). */
export interface ApiProjectExport {
  format: string; exported_at: string; exported_by: string
  project: { id: string; slug: string; name: string; min_score: number; requirements: string; created_at: string; archived_at: string | null }
  suppliers: { id: string; name: string; discipline: string | null; invited_at: string; revoked_at: string | null }[]
  deliveries: (Pick<ApiDelivery, 'id' | 'file_name' | 'file_hash' | 'size_bytes' | 'supplier' | 'supplier_id' | 'score' | 'failed_specs' | 'file_status' | 'auto' | 'review' | 'verdict' | 'reason' | 'sealed_at'> & { source: string; received_at: string })[]
  register: { type: string; actor: string | null; from: string | null; to: string | null; details: unknown; at: string }[]
  issues: { number: number; title: string; status: string; priority: string; assignee: string | null; rule_id: string | null; delivery_id: string | null; element_guids: string[]; created_at: string; updated_at: string }[]
}
export interface ApiRolePolicy { role: ApiRole; paid: boolean; can: string[]; default: string[]; grantable: string[] }
export interface ApiAutomationRun { id: string; automation_id: string; subject: string; results: Record<string, unknown>[] | null; minutes_saved: number; at: string }
export interface ApiAutomation { id: string; name: string; enabled: boolean; trigger: 'version.validated' | 'delivery.validated' | 'issue.overdue'; conditions: Record<string, unknown>; actions: Record<string, unknown>[]; minutes_saved: number; runs_30d?: number }
export interface ApiBacktest { events: number; would_fire: number; minutes: number; examples: { name: string; score: number }[] }
export interface ApiValue { months: number; assumptions: { hourly_eur: number; monthly_cost_eur: number; rejected_minutes: number }; hours_saved: number; value_eur: number; cost_eur: number; net_eur: number; multiple: number | null; measured: { automation_runs: number; deliveries_stopped: number; publishes_blocked: number }; deliveries: number; issues_closed: number; median_days_to_close: number | null }
/** What an app sent its user to /connect with (ifc-cloud-api docs/CONNECT.md). */
export interface ConnectRequest { client_id: string; redirect_uri: string; scope: string; state: string; code_challenge: string; code_challenge_method: string }
export interface ApiAuthorize {
  app: { name: string; origin: string; own: boolean }; scopes: string[]; workspace: { name: string; scope: 'personal' | 'org' }; role: string
  approval: 'ok' | 'approves' | 'blocked'
}
export interface ApiSdkApp { id: string; client_id: string; name: string; redirect_uris: string[]; origins: string[]; created_at: string }
export interface ApiConnection { app_id: string; name: string; origins: string[]; scopes: string[]; people: number; connected_at: string; last_used_at: string | null }
export interface ApiKeyRow { id: string; prefix: string; created_at: string; last_used_at: string | null }
/** One file checked on the server (GET /v1/validations, ifc-cloud-api docs/API.md). */
export interface ApiValidation {
  id: string; name: string; revision: number; file_name: string; size_bytes: number
  status: 'waiting_for_file' | 'queued' | 'running' | 'done' | 'invalid_file' | 'failed'
  score: number | null; min_score: number; failed_specs: number | null; passed: boolean | null
  failed_rules: { rule_id: string; count: number; severity: string }[]; reason: string | null; created_at: string; finished_at: string | null
}
export interface ApiMwService { id: string; slug: string; name: string; kind: 'api' | 'cron' | 'etl'; status: string; schedule: string | null; review_status: string; declared_hosts: string[]; template_id: string | null; gateway_url: string | null }
export interface ApiMwOverview { tier: string | null; suspended: boolean; cap_gb_hours: number | null; quota: { gbHours: number } | null; usage: { gb_hours: number; by_service: { service_id: string; gb_hours: number }[] }; services: ApiMwService[] }
export interface ApiMwAccount { paid_until: string | null; expired: boolean; support: { included_minutes: number; used_minutes: number; left_minutes: number; hour_cents: number }; pack: { gb_hours: number; cents: number }; charges: { id: string; kind: string; description: string; amount_cents: number; status: 'pending' | 'invoiced' | 'paid' }[] }

// ── Calls ────────────────────────────────────────────────────────────────────

export const paidApi = {
  me: () => get<ApiMe>('/team/me'),
  members: () => get<ApiTeam>('/team/members'),
  invite: (name: string, role: ApiRole) => send<{ invite: ApiInvite; token: string }>('POST', '/team/invites', { name, role }),
  inviteAgain: (id: string) => send<{ invite: ApiInvite; token: string }>('POST', `/team/invites/${encodeURIComponent(id)}/link`),
  withdrawInvite: (id: string) => send<unknown>('DELETE', `/team/invites/${encodeURIComponent(id)}`),
  removeMember: (userId: string) => send<unknown>('DELETE', `/team/members/${encodeURIComponent(userId)}`),
  setMyName: (name: string) => send<{ name: string }>('PATCH', '/team/me', { name }),
  startTrial: (token: string, company?: string) => send<{ org_id: string; ends_at: string }>('POST', '/trial/start', { token, ...(company ? { company } : {}) }),
  answerTrial: (a: TrialAnswers) => send<{ trial: TrialInfo | null }>('POST', '/trial/answers', a),
  joinTeam: (token: string, name?: string) => send<{ org_id: string; company: string; already: boolean }>('POST', '/team/join', { token, ...(name ? { name } : {}) }),

  shared: () => get<{ company: string; may?: ApiMay; projects: ApiShared[] }>('/shared'),
  sharedNow: (id: string, have = 0) => get<ApiSharedNow>(`/shared/${encodeURIComponent(id)}?have=${have}`),
  sendParts: (id: string, parts: readonly Omit<ApiPart, 'n'>[]) => send<{ parts: { h: string; url: string }[] }>('POST', `/shared/${encodeURIComponent(id)}/parts`, { send: parts.map(({ h, s }) => ({ h, s })) }),
  sentParts: (id: string, hashes: readonly string[]) => send<{ there: string[] }>('POST', `/shared/${encodeURIComponent(id)}/parts`, { sent: hashes }),
  readParts: (id: string, hashes: readonly string[]) => send<{ parts: { h: string; url: string }[] }>('POST', `/shared/${encodeURIComponent(id)}/parts`, { read: hashes }),
  putShared: (id: string, v: { base: number; name: string; with_files?: boolean; parts: readonly ApiPart[] }) => send<{ rev: number }>('PUT', `/shared/${encodeURIComponent(id)}`, v),
  putSaid: (id: string, v: Omit<ApiPart, 'n'> | { none: true }) => send<{ rev: number }>('PUT', `/shared/${encodeURIComponent(id)}/said`, v),
  unshare: (id: string) => send<unknown>('DELETE', `/shared/${encodeURIComponent(id)}`),
  // Working at the same time (../workspace/{live,pass}).
  liveTicket: () => send<{ ticket: string }>('POST', '/live/ticket', {}),
  together: () => get<ApiTogether>('/together'),
  tell: (items: readonly ApiTell[]) => send<{ told: number }>('POST', '/together/tell', { items }),
  noticesDone: (ids: readonly string[], done: boolean) => send<{ done: number }>('POST', '/together/done', { ids, done }),
  setTogether: (v: { project?: { id: string; hears: Hears }; quiet_until?: string | null; hidden?: boolean }) => send<{ settings: ApiHow }>('PUT', '/together/settings', v),
  pass: (v: ApiPass) => send<{ passed: ApiPassed; send: { h: string; url: string }[] }>('POST', '/passed', v),
  passSent: (id: string) => send<{ passed: ApiPassed | null; missing: string[] }>('POST', `/passed/${id}/sent`),
  /** Its pictures, small in the line of who got it: it is not told that it was opened. */
  passLook: (id: string) => send<{ files: Array<{ h: string; n: string; s: number; url: string }> }>('POST', `/passed/${id}/open?look=1`),
  passOpen: (id: string) => send<{ files: Array<{ h: string; n: string; s: number; url: string }> }>('POST', `/passed/${id}/open`),
  passBack: (id: string) => send<{ taken_back: true; opened: boolean; kept?: string[]; left: number }>('POST', `/passed/${id}/back`),
  passKept: (id: string, no = false) => send<{ kept: boolean }>('POST', `/passed/${id}/kept${no ? '?no=1' : ''}`),
  passEdit: (id: string, note: string) => send<{ passed: ApiPassed }>('PATCH', `/passed/${id}`, { note }),
  passedWith: (user: string) => get<{ passed: ApiPassed[] }>(`/passed?with=${encodeURIComponent(user)}`),
  setRole: (userId: string, role: ApiRole) => send<{ member: ApiMember }>('PATCH', `/team/members/${encodeURIComponent(userId)}`, { role }),

  issues: (status?: ApiIssue['status']) => get<{ issues: ApiIssue[] }>(`/issues${status ? `?status=${status}` : ''}`),
  createIssue: (input: { title: string; description?: string; priority?: ApiIssue['priority']; assignee_id?: string | null; element_guids?: string[]; due_at?: string; rule_id?: string }) => send<{ issue: ApiIssue; replayed?: boolean }>('POST', '/issues', input),
  /** Pass if_updated_at (the updated_at you loaded) to get a visible 409 conflict instead of overwriting someone else's change. */
  patchIssue: (n: number, patch: Partial<Pick<ApiIssue, 'status' | 'priority' | 'assignee_id' | 'title'>> & { if_updated_at?: string }) => send<{ changed: string[] }>('PATCH', `/issues/${n}`, patch),
  comment: (n: number, body: string) => send<unknown>('POST', `/issues/${n}/comments`, { body }),

  standard: () => get<{ standard: ApiStandard }>('/quality/standard'),
  saveStandard: (s: ApiStandard) => send<{ standard: ApiStandard }>('PUT', '/quality/standard', s),
  audit: () => get<{ events: ApiAuditEvent[] }>('/quality/audit'),
  versions: () => get<{ versions: ApiVersion[] }>('/versions'),
  moveVersion: (id: string, to: ApiVersion['state'], suitability?: string) => send<{ version: { state: string; suitability: string } }>('POST', `/versions/${id}/state`, { to, ...(suitability ? { suitability } : {}) }),
  review: (id: string, decision: 'approve' | 'reject', note?: string) => send<unknown>('POST', `/versions/${id}/review`, { decision, ...(note ? { note } : {}) }),

  deliveries: (opts: { limit?: number; requirementSet?: string } = {}) => get<{ deliveries: ApiDelivery[] }>(`/reception/deliveries${opts.limit || opts.requirementSet ? `?${new URLSearchParams({ ...(opts.limit ? { limit: String(opts.limit) } : {}), ...(opts.requirementSet ? { requirement_set: opts.requirementSet } : {}) })}` : ''}`),
  suppliers: () => get<{ suppliers: ApiSupplier[] }>('/reception/suppliers'),
  decide: (id: string, verdict: 'accepted' | 'rejected', reason?: string) => send<unknown>('POST', `/reception/deliveries/${id}/decision`, { verdict, ...(reason ? { reason } : {}) }),

  policies: () => get<{ roles: ApiRolePolicy[] }>('/team/policies'),
  setPolicy: (role: ApiRole, can: string[]) => send<{ can: string[] }>('PUT', `/team/policies/${role}`, { can }),
  setMemberProjects: (userId: string, projects: string[]) => send<unknown>('PUT', `/team/members/${encodeURIComponent(userId)}/projects`, { projects }),

  automations: () => get<{ automations: ApiAutomation[] }>('/automations'),
  automationRuns: () => get<{ runs: ApiAutomationRun[] }>('/automations/runs'),
  createAutomation: (a: Omit<ApiAutomation, 'id' | 'runs_30d'>) => send<{ automation: ApiAutomation }>('POST', '/automations', a),
  updateAutomation: (id: string, a: Omit<ApiAutomation, 'id' | 'runs_30d'>) => send<unknown>('PUT', `/automations/${id}`, a),
  deleteAutomation: (id: string) => send<unknown>('DELETE', `/automations/${id}`),
  keys: () => get<{ keys: ApiKeyRow[] }>('/keys'),
  createKey: () => send<{ id: string; key: string; prefix: string; created_at: string }>('POST', '/keys'),
  revokeKey: (id: string) => send<unknown>('DELETE', `/keys/${id}`),
  connectInfo: (q: ConnectRequest) => get<ApiAuthorize>(`/sdk/authorize?${new URLSearchParams({ client_id: q.client_id, redirect_uri: q.redirect_uri, scope: q.scope })}`),
  connectAllow: (q: ConnectRequest) => send<{ redirect_to: string }>('POST', '/sdk/authorize', q),
  sdkApps: () => get<{ apps: ApiSdkApp[] }>('/sdk/apps'),
  createSdkApp: (a: { name: string; redirect_uris: string[] }) => send<unknown>('POST', '/sdk/apps', a),
  updateSdkApp: (id: string, a: { name: string; redirect_uris: string[] }) => send<unknown>('PATCH', `/sdk/apps/${id}`, a),
  deleteSdkApp: (id: string) => send<unknown>('DELETE', `/sdk/apps/${id}`),
  connections: () => get<{ connections: ApiConnection[] }>('/sdk/connections'),
  disconnect: (appId: string) => send<unknown>('DELETE', `/sdk/connections/${appId}`),
  validations: (limit = 50) => get<{ validations: ApiValidation[] }>(`/v1/validations?limit=${limit}`),
  patchAutomation: (id: string, patch: { enabled?: boolean }) => send<unknown>('PATCH', `/automations/${id}`, patch),
  backtest: (trigger: 'version.validated' | 'delivery.validated', conditions: Record<string, unknown>, minutes_saved: number) => send<ApiBacktest>('POST', '/automations/backtest', { trigger, conditions, minutes_saved }),
  value: (months: number) => get<ApiValue>(`/value?months=${months}`),
  saveValueSettings: (s: ApiValue['assumptions']) => send<unknown>('PUT', '/value/settings', s),

  middleware: () => get<ApiMwOverview>('/middleware'),
  mwAccount: () => get<ApiMwAccount>('/middleware/account'),
  mwConsent: () => get<{ version: string; signed: { signer_name: string; company: string } | null }>('/middleware/consent'),
  mwSign: (signer_name: string, company: string, version: string) => send<unknown>('POST', '/middleware/consent', { signer_name, company, version, accept: true }),
  mwCreate: (b: { name: string; template: string; schedule?: string; env: Record<string, string>; allowed_origins?: string[] }) => send<unknown>('POST', '/middleware/services', b),
  mwAction: (id: string, action: 'start' | 'stop') => send<unknown>('POST', `/middleware/services/${id}/${action}`),
  mwDelete: (id: string) => send<unknown>('DELETE', `/middleware/services/${id}`),
  mwBudget: (cap_gb_hours: number | null) => send<unknown>('PUT', '/middleware/budget', { cap_gb_hours }),
  mwTicket: (b: { subject: string; message: string; accept_overage?: boolean }) => send<unknown>('POST', '/middleware/support', b),
  mwPack: () => send<unknown>('POST', '/middleware/packs'),
  mwRequest: (b: { company: string; use_case: string; needs_twin: boolean; accepts_annual: boolean; budget_band: string; sources: number }) => send<{ fit: 'meeting' | 'not_fit' }>('POST', '/middleware/request', b),

  // B2 — managed requirements (Reception): saved profiles with numbered versions.
  requirementProfiles: () => get<{ rulesets: Array<{ id: string; name: string; kind: string; updated_at: string }> }>('/rulesets?kind=requirements'),
  createRequirementProfile: (name: string, content: string) => send<{ id: string; name: string }>('POST', '/rulesets', { name, kind: 'requirements', content }),
  requirementVersions: (id: string) => get<{ versions: ApiRequirementVersion[] }>(`/rulesets/${encodeURIComponent(id)}/versions`),
  publishRequirementVersion: (id: string, content: string, note: string) => send<{ version: number; created_at: string }>('POST', `/rulesets/${encodeURIComponent(id)}/versions`, { content, note }),

  requirementSets: () => get<{ requirement_sets: ApiRequirementSet[] }>('/reception/requirements'),
  createRequirementSet: (name: string, min_score: number, content: string, ids?: { name: string; xml: string }) => send<{ requirement_set: ApiRequirementSet }>('POST', '/reception/requirements', { name, min_score, content, ...(ids ? { ids } : {}) }),
  /** The link of a project: a new one (the one before stops at once), or none. */
  makeProjectLink: (id: string) => send<{ link: string }>('POST', `/reception/requirements/${id}/link`),
  closeProjectLink: (id: string) => send<{ link: null }>('DELETE', `/reception/requirements/${id}/link`),
  deliveryFile: (id: string) => get<{ url: string; file_name: string; file_hash: string; size_bytes: number }>(`/reception/deliveries/${id}/file`),
  updateRequirementSet: (id: string, patch: { name?: string; min_score?: number; content?: string; ids?: { name: string; xml: string } | null }) => send<{ requirement_set: ApiRequirementSet }>('PATCH', `/reception/requirements/${id}`, patch),
  /** New token, the old one dead at once (Owner/Admin/Editor with reception.manage). */
  rotateSupplier: (id: string) => send<{ supplier: { id: string }; token: string }>('POST', `/reception/suppliers/${id}/rotate`),
  /** The token is dead for good; past deliveries stay on the register. */
  revokeSupplier: (id: string) => send<{ supplier: { id: string; revoked: true } }>('POST', `/reception/suppliers/${id}/revoke`),
  createSupplier: (name: string, discipline?: string) => send<{ supplier: { id: string; name: string }; token: string }>('POST', '/reception/suppliers', { name, ...(discipline ? { discipline } : {}) }),

  onboarding: () => get<ApiOnboarding>('/onboarding'),
  markOnboarding: (step: ApiOnboardingStep, done: boolean) => send<unknown>('POST', '/onboarding/marks', { step, done }),
  dismissOnboarding: (dismissed: boolean) => send<unknown>('POST', '/onboarding/dismiss', { dismissed }),
  exportProject: (id: string) => get<ApiProjectExport>(`/reception/requirements/${id}/export`),
  /** `confirm` must be the project's name, typed by the person. */
  deleteProject: (id: string, confirm: string) => send<{ project: string; deliveries: number; issues: number; files_deleted: number; files_left: number }>('DELETE', `/reception/requirements/${id}`, { confirm }),
  outbox: () => get<{ messages: ApiMail[] }>('/mail/outbox'),
  /** This month's client e-mails, the plan's limit, and whether the server really sends. */
  mailUsage: () => get<{ used: number; limit: number; sending: boolean } | null>('/mail/usage'),
  approveMail: (id: string) => send<{ message: ApiMail }>('POST', `/mail/outbox/${id}/approve`),
  /** Queues a message; the server sends it. Same key → same row. */
  queueMail: (m: { to: string; subject: string; body: string; html?: string; sender_name?: string; reply_to?: string; kind?: ApiMailKind; ref_type?: 'delivery' | 'issue' | 'clash' | 'version'; ref_id?: string }, idempotencyKey: string) =>
    request<{ message: ApiMail; replayed: boolean }>('/mail/outbox', { method: 'POST', body: JSON.stringify(m), headers: { 'Idempotency-Key': idempotencyKey } }),
  cancelMail: (id: string) => send<{ message: ApiMail }>('POST', `/mail/outbox/${id}/cancel`),

  contacts: () => get<{ contacts: ApiContact[] }>('/mail/contacts'),
  /** Adds a contact or records consent. The unsubscribe token comes back once, on creation. */
  saveContact: (c: { email: string; name?: string; lang?: string; consent_source?: string }) => send<{ contact: ApiContact; unsubscribe_token: string | null }>('POST', '/mail/contacts', c),
  unsubscribeContact: (id: string) => send<{ contact: ApiContact }>('POST', `/mail/contacts/${id}/unsubscribe`),

  rulesets: (kind?: string) => get<{ rulesets: Array<{ id: string; name: string; kind: string; updated_at: string }> }>(`/rulesets${kind ? `?kind=${encodeURIComponent(kind)}` : ''}`),
  ruleset: (id: string) => get<ApiRuleset>(`/rulesets/${encodeURIComponent(id)}`),
  createRuleset: (name: string, kind: string, content: string) => send<{ id: string; name: string; kind: string }>('POST', '/rulesets', { name, kind, content }),
  /** if_updated_at: the updated_at you loaded → 409 conflict (with `current`) instead of overwriting. */
  updateRuleset: (id: string, patch: { name?: string; content?: string; if_updated_at?: string }) => send<{ updated: boolean; updated_at?: string }>('PUT', `/rulesets/${encodeURIComponent(id)}`, patch),
  deleteRuleset: (id: string) => send<{ deleted: boolean }>('DELETE', `/rulesets/${encodeURIComponent(id)}`),

  deleteEndpoint: (id: string) => send<unknown>('DELETE', `/webhooks/endpoints/${id}`),
  createEndpoint: (url: string, events: string[]) => send<{ endpoint: ApiEndpoint; secret: string }>('POST', '/webhooks/endpoints', { url, events }),

  clientPages: () => get<{ company: string; pages: ApiClientPage[] }>('/client-pages'),
  /** With its pictures inside: a slow connection needs more than a question does. */
  publishPage: (id: string, b: { name: string; content: unknown; hash: string; password?: string | null }) => send<{ page: ApiClientPage }>('PUT', `/client-pages/${id}`, b, 120_000),
  newPageLink: (id: string) => send<{ page: ApiClientPage }>('POST', `/client-pages/${id}/link`),
  withdrawPage: (id: string) => send<{ ok: true }>('DELETE', `/client-pages/${id}`),
  links: () => get<{ links: ApiClientLink[] }>('/links'),
  /** The token comes back once; the share URL is built from it. */
  createLink: (b: { label: string; project: string; version: string; expires_in_days: number | null; password?: string; allow_download?: boolean; show_report?: boolean }) => send<{ link: ApiClientLink; token: string }>('POST', '/links', b),
  revokeLink: (id: string) => send<{ link: ApiClientLink }>('POST', `/links/${id}/revoke`),

  branding: () => get<{ logo: string | null }>('/account/branding'),
  setBranding: (logo: string) => send<unknown>('PUT', '/account/branding', { logo }),
  clearBranding: () => send<unknown>('DELETE', '/account/branding'),

  credits: () => get<ApiCredits>('/credits'),
  endpoints: () => get<{ endpoints: ApiEndpoint[] }>('/webhooks/endpoints'),
}
