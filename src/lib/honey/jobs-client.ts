// ─── cf-jobs client (docs-planning/51-home-worker.md §3) ──────────────────────
// The browser already built the deliverable. Here it is handed to cf-jobs:
// create job → presigned PUT per file (exact declared size) → complete.
// Never throws: every failure is a typed reason the UI can act on
// (waitlist, sign-in, retry).

import { trackHoney, type PaidIntentFeature } from './events'

export type JobKind = 'honey_compare' | 'honey_fix_report'
export type JobRole = 'pdf' | 'bcf' | 'diff_json' | 'ifc' | 'cert_pdf' | 'report_json'

export interface JobFile { role: JobRole; name: string; type: string; data: Blob }
export interface JobMeta { ref?: string; locale?: string; summary?: { elements?: number; issues?: number; changes?: number } }

export type JobFailReason =
  | 'disabled'        // VITE_JOBS_URL unset
  | 'sign_in'         // no token / 401
  | 'paused'          // kill switch (503 paused)
  | 'capacity'        // budget guard (503 capacity)
  | 'upgrade'         // free taste used up (402)
  | 'rate'            // 429
  | 'upload_failed'   // PUT to R2 failed
  | 'upload_mismatch' // complete saw a size mismatch
  | 'bad_request'     // 4xx validation
  | 'network'         // fetch threw / 5xx
export type JobAction = 'waitlist' | 'sign_in' | 'retry' | 'none'

export type JobResult =
  | { ok: true; jobId: string; shareId: string | null; shareUrl: string | null; expiresAt: number | null; status: string }
  | { ok: false; reason: JobFailReason; action: JobAction; message?: string }

const ACTION: Record<JobFailReason, JobAction> = {
  disabled: 'none', sign_in: 'sign_in', paused: 'waitlist', capacity: 'waitlist', upgrade: 'waitlist',
  rate: 'retry', upload_failed: 'retry', upload_mismatch: 'retry', bad_request: 'none', network: 'retry',
}
const fail = (reason: JobFailReason, message?: string): JobResult => ({ ok: false, reason, action: ACTION[reason], ...(message ? { message } : {}) })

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
  if (status === 503 && reason === 'capacity') return fail('capacity', message)
  if (status === 402 || reason === 'upgrade') return fail('upgrade')
  if (status === 429) return fail('rate')
  if (body.error === 'upload_mismatch') return fail('upload_mismatch')
  if (body.error === 'no_email') return fail('sign_in')
  if (status >= 400 && status < 500) return fail('bad_request', typeof body.error === 'string' ? body.error : undefined)
  return fail('network')
}

export interface SendOptions {
  baseUrl?: string | null
  getToken: (() => Promise<string | null>) | null
  fetchImpl?: typeof fetch
  /** Honey event deliverable tag; omit to skip analytics. */
  deliverable?: PaidIntentFeature
}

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
  const token = opts.getToken ? await opts.getToken().catch(() => null) : null
  if (!token) return done(fail('sign_in'))
  if (opts.deliverable) trackHoney('honey_claimed', { deliverable: opts.deliverable })
  const auth = { Authorization: `Bearer ${token}` }
  try {
    const res = await f(`${base}/v1/jobs`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, meta, files: files.map((x) => ({ role: x.role, name: x.name, type: x.type, bytes: x.data.size })) }),
    })
    const body = await readJson(res)
    if (res.status !== 201) return done(mapError(res.status, body))
    const jobId = String(body.jobId ?? '')
    const uploads = Array.isArray(body.uploads) ? (body.uploads as { role: string; url: string }[]) : []
    for (const file of files) {
      const up = uploads.find((u) => u.role === file.role)
      if (!up) return done(fail('upload_failed'))
      // Signed headers: content-length (set by the browser from the Blob) + content-type.
      const put = await f(up.url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file.data })
      if (!put.ok) return done(fail('upload_failed'))
    }
    const c = await f(`${base}/v1/jobs/${encodeURIComponent(jobId)}/complete`, { method: 'POST', headers: auth })
    const cb = await readJson(c)
    if (!c.ok) return done(mapError(c.status, cb))
    const shareId = typeof cb.shareId === 'string' ? cb.shareId : null
    return done({
      ok: true, jobId, shareId,
      shareUrl: shareId ? `${base}/s/${shareId}` : null,
      expiresAt: typeof cb.expiresAt === 'number' ? cb.expiresAt : null,
      status: typeof cb.status === 'string' ? cb.status : 'done',
    })
  } catch {
    return done(fail('network'))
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
    case 'rate': return 'Too many sends in a row. Try again in a minute.'
    case 'upload_failed': case 'upload_mismatch': return 'Upload failed. Try again.'
    case 'network': return 'Could not reach the server. Try again.'
    default: return 'Could not send this file.'
  }
}
