// ─── cf-jobs client (docs-planning/51-home-worker.md §3) ──────────────────────
// The browser already built the deliverable. Here it is handed to cf-jobs:
// create job → presigned PUT per file (exact declared size) → complete.
// Never throws: every failure is a typed reason the UI can act on
// (waitlist, sign-in, retry).

import { trackHoney, type PaidIntentFeature } from './events'
import { pause, uploadWithRetry, type UploadOptions } from './upload'

export type JobKind = 'honey_compare' | 'honey_fix_report' | 'large_frag'
export type JobRole = 'pdf' | 'bcf' | 'diff_json' | 'ifc' | 'cert_pdf' | 'report_json' | 'ifc_in' | 'frag'

export interface JobFile { role: JobRole; name: string; type: string; data: Blob }
export interface JobMeta { ref?: string; locale?: string; summary?: { elements?: number; issues?: number; changes?: number } }

export type JobFailReason =
  | 'disabled'        // VITE_JOBS_URL unset
  | 'sign_in'         // no token / 401
  | 'paused'          // kill switch (503 paused)
  | 'capacity'        // budget guard (503 capacity)
  | 'upgrade'         // free taste used up (402)
  | 'monthly_cap'     // the month of a paid plan is used up (429)
  | 'daily_cap'       // what one account or company may create in a day (429)
  | 'uploads_open'    // too many uploads under way at once (429)
  | 'storage_full'    // its live results take all its storage (409)
  | 'rate'            // 429
  | 'upload_failed'   // PUT to R2 failed
  | 'upload_mismatch' // complete saw a size mismatch
  | 'bad_request'     // 4xx validation
  | 'canceled'        // the user stopped the upload
  | 'network'         // fetch threw / 5xx
export type JobAction = 'waitlist' | 'sign_in' | 'retry' | 'none'

export type JobResult =
  | { ok: true; jobId: string; shareId: string | null; shareUrl: string | null; expiresAt: number | null; status: string }
  | ({ ok: false; reason: JobFailReason; action: JobAction } & FailDetail)

/** `maxBytes`: the caller's own size limit (upgrade). `limit`, `resetsAt` (ms): the month or the day (monthly_cap, daily_cap), or uploads and when one ends (uploads_open); `usedBytes`, `limitBytes`: storage_full; `company`: the limit is the company's. */
export interface FailDetail { message?: string; maxBytes?: number; limit?: number; resetsAt?: number; company?: boolean; usedBytes?: number; limitBytes?: number }

const ACTION: Record<JobFailReason, JobAction> = {
  disabled: 'none', sign_in: 'sign_in', paused: 'waitlist', capacity: 'waitlist', upgrade: 'waitlist',
  rate: 'retry', upload_failed: 'retry', upload_mismatch: 'retry', bad_request: 'none', network: 'retry',
  monthly_cap: 'none', daily_cap: 'none', uploads_open: 'none', storage_full: 'none', canceled: 'none',
}
const fail = (reason: JobFailReason, detail: FailDetail = {}): JobResult => ({
  ok: false, reason, action: ACTION[reason], ...Object.fromEntries(Object.entries(detail).filter(([, v]) => v !== undefined)),
})

export function jobsBaseUrl(): string | null {
  const v = (import.meta.env.VITE_JOBS_URL as string | undefined)?.trim()
  return v ? v.replace(/\/+$/, '') : null
}
export const jobsEnabled = (): boolean => jobsBaseUrl() !== null

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try { return (await res.json()) as Record<string, unknown> } catch { return {} }
}

function mapError(status: number, body: Record<string, unknown>): JobResult {
  const reason = typeof body.reason === 'string' ? body.reason : null
  const message = typeof body.message === 'string' ? body.message : undefined
  if (status === 401) return fail('sign_in')
  if (status === 503 && reason === 'paused') return fail('paused')
  if (status === 503 && reason === 'capacity') return fail('capacity', { message })
  if (status === 402 || reason === 'upgrade') return fail('upgrade', { maxBytes: nn(body.maxBytes) ?? undefined })
  if (reason === 'storage_full') return fail('storage_full', { usedBytes: nn(body.usedBytes) ?? undefined, limitBytes: nn(body.limitBytes) ?? undefined, company: body.company === true || undefined })
  if (reason === 'monthly_cap' || reason === 'daily_cap' || reason === 'uploads_open') return fail(reason, { limit: nn(body.limit) ?? undefined, resetsAt: nn(body.resetsAt) ?? undefined, company: body.company === true || undefined })
  if (status === 429) return fail('rate')
  if (body.error === 'upload_mismatch' || body.error === 'upload_expired') return fail('upload_mismatch')
  if (body.error === 'no_email') return fail('sign_in')
  if (status >= 400 && status < 500) return fail('bad_request', { message: typeof body.error === 'string' ? body.error : undefined })
  return fail('network')
}

export interface SendOptions {
  baseUrl?: string | null
  getToken: (() => Promise<string | null>) | null
  fetchImpl?: typeof fetch
  /** Honey event deliverable tag; omit to skip analytics. */
  deliverable?: PaidIntentFeature
  /** Big files: progress, cancel, and new tries when the connection drops. */
  upload?: Omit<UploadOptions, 'type'>
}

/** Seconds before asking again to complete a big upload whose answer got lost. */
const COMPLETE_WAITS_S = [1, 5, 15]

export async function sendJob(kind: JobKind, files: JobFile[], meta: JobMeta, opts: SendOptions): Promise<JobResult> {
  const base = opts.baseUrl === undefined ? jobsBaseUrl() : opts.baseUrl
  const f = opts.fetchImpl ?? fetch
  const t0 = Date.now()
  const bytes = files.reduce((s, x) => s + x.data.size, 0)
  const done = (r: JobResult): JobResult => {
    if (opts.deliverable) {
      if (r.ok) trackHoney('honey_delivered', { ms: Date.now() - t0, bytes })
      else if (r.reason !== 'disabled') trackHoney('honey_failed', { error_kind: r.reason })
    }
    return r
  }
  if (!base) return fail('disabled')
  const freshToken = async (): Promise<string | null> => (opts.getToken ? opts.getToken().catch(() => null) : null)
  const token = await freshToken()
  if (!token) return done(fail('sign_in'))
  if (opts.deliverable) trackHoney('honey_claimed', { deliverable: opts.deliverable })
  const big = opts.upload

  /** Tells the server the files are up. The upload may have outlasted the first token, so each call asks for one. */
  const complete = async (jobId: string, waits: readonly number[] = big ? COMPLETE_WAITS_S : []): Promise<JobResult> => {
    const wait = big?.wait ?? pause
    for (let i = 0; ; i++) {
      const last = i >= waits.length
      let r: JobResult = fail('network')
      const auth = await freshToken()
      if (!auth) r = fail('sign_in')
      else {
        try {
          const c = await f(`${base}/v1/jobs/${encodeURIComponent(jobId)}/complete`, { method: 'POST', headers: { Authorization: `Bearer ${auth}` } })
          const cb = await readJson(c)
          const status = typeof cb.status === 'string' ? cb.status : ''
          // 409 with a live status: an earlier call did arrive, only its answer was lost.
          if (c.ok || (big && c.status === 409 && ['queued', 'running', 'done'].includes(status))) {
            const shareId = typeof cb.shareId === 'string' ? cb.shareId : null
            return {
              ok: true, jobId, shareId,
              shareUrl: shareId ? `${base}/s/${shareId}` : null,
              expiresAt: typeof cb.expiresAt === 'number' ? cb.expiresAt : null,
              status: status || 'done',
            }
          }
          r = mapError(c.status, cb)
        } catch { /* network */ }
      }
      if (last || r.ok || (r.reason !== 'network' && r.reason !== 'sign_in' && r.reason !== 'rate')) return r
      await wait(waits[i] * 1000, 60_000)
    }
  }
  /**
   * Stopped by the user. `complete` without the file is how the server gives the
   * allowance back whatever the plan (a DELETE keeps the free credit spent); if
   * the file did get there, the job is deleted. One try, so Cancel answers at
   * once: the server itself drops an unfinished upload a little after its address ends.
   */
  const cancel = async (jobId: string): Promise<JobResult> => {
    if ((await complete(jobId, [])).ok) await revokeJob(jobId, { baseUrl: base, getToken: opts.getToken, fetchImpl: f })
    return fail('canceled')
  }

  /** A small send that did not arrive: closes the job, so it does not count as an upload under way. */
  const giveUp = async (jobId: string, reason: 'upload_failed' | 'network'): Promise<JobResult> => {
    const r = await complete(jobId, [])
    return r.ok ? r : fail(reason)
  }

  let created = ''
  try {
    const res = await f(`${base}/v1/jobs`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, meta, files: files.map((x) => ({ role: x.role, name: x.name, type: x.type, bytes: x.data.size })) }),
    })
    const body = await readJson(res)
    if (res.status !== 201) return done(mapError(res.status, body))
    const jobId = created = String(body.jobId ?? '')
    const uploads = Array.isArray(body.uploads) ? (body.uploads as { role: string; url: string }[]) : []
    for (const file of files) {
      const up = uploads.find((u) => u.role === file.role)
      if (!up) return done(await giveUp(jobId, 'upload_failed'))
      if (big) {
        const sent = big.signal?.aborted ? 'canceled' : await uploadWithRetry(up.url, file.data, { ...big, type: file.type })
        if (sent === 'canceled') return await cancel(jobId)
        if (sent === 'failed') {
          // The last answer may have been lost with the file already there; if not, this gives the allowance back.
          const r = await complete(jobId)
          return done(r.ok ? r : fail('upload_failed'))
        }
        continue
      }
      // Signed headers: content-length (set by the browser from the Blob) + content-type.
      const put = await f(up.url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file.data })
      if (!put.ok) return done(await giveUp(jobId, 'upload_failed'))
    }
    const r = await complete(jobId)
    if (r.ok && big?.signal?.aborted) {
      await revokeJob(jobId, { baseUrl: base, getToken: opts.getToken, fetchImpl: f })
      return fail('canceled')
    }
    return done(r)
  } catch {
    return done(created && !big ? await giveUp(created, 'network') : fail('network'))
  }
}

// ---- account calls (quota, my deliverables, revoke) ------------------------

export interface TasteQuota { used: number; limit: number; remaining: number }
export interface JobQuota {
  plan: string
  trial: { until: number | null; active: boolean; used: number; limit: number; days: number }
  taste: { compare: TasteQuota; fix: TasteQuota; frag: TasteQuota }
  /** Largest file per kind, and the month's count. Absent on older servers; `monthly.frag` null = not counted by month. */
  maxBytes?: { frag: number }
  monthly?: { frag: (TasteQuota & { resetsAt: number | null; /** Shared by the whole company. */ company?: boolean }) | null }
  retentionDays: number | null
  killed: { all: boolean; compare: boolean; fix: boolean; frag: boolean }
}
export interface JobSummary {
  id: string; kind: string; status: string; tier: string | null
  createdAt: number; expiresAt: number | null; shareId: string | null; shareUrl: string | null
  opens: number | null; errorKind: string | null
  /** It used up a free conversion or send, and was not given back. */
  counted: boolean
  files: { role: string; name: string; bytes: number }[]
}
export type ApiResult<T> = { ok: true; value: T } | { ok: false; reason: JobFailReason; action: JobAction }

export interface CallOptions {
  baseUrl?: string | null
  getToken: (() => Promise<string | null>) | null
  fetchImpl?: typeof fetch
}

async function authed(path: string, method: string, opts: CallOptions): Promise<ApiResult<Record<string, unknown>>> {
  const base = opts.baseUrl === undefined ? jobsBaseUrl() : opts.baseUrl
  if (!base) return { ok: false, reason: 'disabled', action: 'none' }
  const token = opts.getToken ? await opts.getToken().catch(() => null) : null
  if (!token) return { ok: false, reason: 'sign_in', action: 'sign_in' }
  try {
    const res = await (opts.fetchImpl ?? fetch)(`${base}${path}`, { method, headers: { Authorization: `Bearer ${token}` } })
    const body = await readJson(res)
    if (!res.ok) { const e = mapError(res.status, body) as Extract<JobResult, { ok: false }>; return { ok: false, reason: e.reason, action: e.action } }
    return { ok: true, value: body }
  } catch {
    return { ok: false, reason: 'network', action: 'retry' }
  }
}

const n = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const nn = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})
const taste = (v: unknown): TasteQuota => { const o = obj(v); return { used: n(o.used), limit: n(o.limit), remaining: n(o.remaining) } }

export async function getQuota(opts: CallOptions): Promise<ApiResult<JobQuota>> {
  const r = await authed('/v1/quota', 'GET', opts)
  if (!r.ok) return r
  const b = r.value, tr = obj(b.trial), ta = obj(b.taste), k = obj(b.killed)
  const max = nn(obj(b.maxBytes).frag), month = obj(b.monthly).frag
  return { ok: true, value: {
    plan: typeof b.plan === 'string' ? b.plan : 'free',
    trial: { until: nn(tr.until), active: tr.active === true, used: n(tr.used), limit: n(tr.limit), days: n(tr.days) },
    taste: { compare: taste(ta.compare), fix: taste(ta.fix), frag: taste(ta.frag) },
    ...(max !== null ? { maxBytes: { frag: max } } : {}),
    ...(b.monthly ? { monthly: { frag: month ? { ...taste(month), resetsAt: nn(obj(month).resetsAt), ...(obj(month).company === true ? { company: true } : {}) } : null } } : {}),
    retentionDays: nn(b.retentionDays),
    killed: { all: k.all === true, compare: k.compare === true, fix: k.fix === true, frag: k.frag === true },
  } }
}

export async function listJobs(opts: CallOptions): Promise<ApiResult<JobSummary[]>> {
  const r = await authed('/v1/jobs', 'GET', opts)
  if (!r.ok) return r
  const base = (opts.baseUrl === undefined ? jobsBaseUrl() : opts.baseUrl) ?? ''
  const rows = Array.isArray(r.value.jobs) ? r.value.jobs : []
  return { ok: true, value: rows.map((x) => toSummary(x, base)) }
}

function toSummary(x: unknown, base: string): JobSummary {
    const j = obj(x)
    const shareId = typeof j.shareId === 'string' ? j.shareId : null
    return {
      id: String(j.id ?? ''), kind: String(j.kind ?? ''), status: String(j.status ?? ''),
      tier: typeof j.tier === 'string' ? j.tier : null,
      createdAt: n(j.createdAt), expiresAt: nn(j.expiresAt), shareId,
      shareUrl: shareId ? `${base}/s/${shareId}` : null,
      opens: nn(j.opens), errorKind: typeof j.errorKind === 'string' ? j.errorKind : null,
      counted: j.counted === true,
      files: (Array.isArray(j.files) ? j.files : []).map((f) => { const o = obj(f); return { role: String(o.role ?? ''), name: String(o.name ?? ''), bytes: n(o.bytes) } }),
    }
}

/** One job by id (`GET /v1/jobs/:id`), for polling a conversion. */
export async function getJob(id: string, opts: CallOptions): Promise<ApiResult<JobSummary>> {
  const r = await authed(`/v1/jobs/${encodeURIComponent(id)}`, 'GET', opts)
  if (!r.ok) return r
  const base = (opts.baseUrl === undefined ? jobsBaseUrl() : opts.baseUrl) ?? ''
  return { ok: true, value: toSummary(r.value, base) }
}

export async function revokeJob(id: string, opts: CallOptions): Promise<ApiResult<true>> {
  const r = await authed(`/v1/jobs/${encodeURIComponent(id)}`, 'DELETE', opts)
  return r.ok ? { ok: true, value: true } : r
}

/**
 * Stops an upload under way or left behind by a closed tab. `complete` without the file is
 * how the server gives the allowance back; if the file did arrive, the job is deleted.
 */
export async function cancelUpload(id: string, opts: CallOptions): Promise<ApiResult<true>> {
  const r = await authed(`/v1/jobs/${encodeURIComponent(id)}/complete`, 'POST', opts)
  if (r.ok) return revokeJob(id, opts)
  return r.reason === 'upload_mismatch' || r.reason === 'bad_request' ? { ok: true, value: true } : r
}

/** Sends left for a kind: trial counter while a trial runs, the month of a paid plan, else the free taste. Null = unlimited/unknown. */
export function sendsLeft(q: JobQuota, kind: JobKind): { left: number; limit: number } | null {
  const pick = <T,>(c: T, f: T, g: T): T => (kind === 'honey_compare' ? c : kind === 'large_frag' ? g : f)
  if ((q.killed.all) || pick(q.killed.compare, q.killed.fix, q.killed.frag)) return { left: 0, limit: 0 }
  if (q.plan === 'trial' || q.trial.active) return { left: Math.max(q.trial.limit - q.trial.used, 0), limit: q.trial.limit }
  if (q.plan === 'free') { const t = pick(q.taste.compare, q.taste.fix, q.taste.frag); return { left: t.remaining, limit: t.limit } }
  const m = kind === 'large_frag' ? q.monthly?.frag : null
  return m ? { left: m.remaining, limit: m.limit } : null
}

/** i18n key (namespace `honey-jobs`) for a send result. */
export function jobResultKey(r: JobResult): string {
  if (r.ok) return 'result.sent'
  switch (r.reason) {
    case 'sign_in': return 'result.signIn'
    case 'paused': return 'result.paused'
    case 'capacity': return 'result.capacity'
    case 'upgrade': return 'result.upgrade'
    case 'monthly_cap': return r.company ? 'convertResult.monthlyCapCompany' : 'convertResult.monthlyCap'
    case 'daily_cap': return r.company ? 'result.dailyCapCompany' : 'result.dailyCap'
    case 'uploads_open': return 'result.uploadsOpen'
    case 'storage_full': return r.company ? 'result.storageFullCompany' : 'result.storageFull'
    case 'rate': return 'result.rate'
    case 'upload_failed': case 'upload_mismatch': return 'result.upload'
    case 'network': return 'result.network'
    default: return 'result.failed'
  }
}

/** One-line English text for a result (i18n ×10 is T-412). */
export function jobResultText(r: JobResult): string {
  if (r.ok) return 'Sent. Your team gets a link by email.'
  switch (r.reason) {
    case 'sign_in': return 'Sign in to send it to your team.'
    case 'paused': return 'Sending is paused for now. Join the waitlist and we will email you.'
    case 'capacity': return r.message ?? 'We are at capacity right now. Join the waitlist.'
    case 'upgrade': return 'Your free send is used. Join the waitlist for more.'
    case 'monthly_cap': return 'You have used all your conversions this month.'
    case 'daily_cap': return "Today's limit is used up. You can send again tomorrow."
    case 'uploads_open': return 'Too many uploads are in progress. Wait for one to finish.'
    case 'storage_full': return 'Your stored results take all your space. Delete some in My deliverables.'
    case 'rate': return 'Too many sends in a row. Try again in a minute.'
    case 'upload_failed': case 'upload_mismatch': return 'Upload failed. Try again.'
    case 'network': return 'Could not reach the server. Try again.'
    default: return 'Could not send this file.'
  }
}
