// ─── Large IFC → home-server conversion (T-399) ──────────────────────────────
// A file too big for this device goes to cf-jobs as a `large_frag` job; the
// home runner converts it to .frag and the result opens via `/?frag=<shareId>`.
// Pure helpers here (offer decision, polling state, share URL); the UI lives
// in components/honey/LargeFragOffer.tsx.

import type { LoadErrorCode } from '../loading/types'
import type { EntitlementResponse } from '../cloud/account-client'
import { FREE_CONVERT_MAX_MB, PRO_CONVERT_MAX_MB } from '../plans/conversion-limits'
import { trackHoney } from './events'
import { getJob, jobsBaseUrl, sendJob, type CallOptions, type JobQuota, type JobResult, type SendOptions } from './jobs-client'
import { warnBeforeLeaving } from './upload'

const MB = 1_048_576
/** From this size a file gets the offer before loading. */
export const LARGE_OFFER_MB = 50
/** After a failure that may or may not be about size: below this, size is not a credible cause. */
export const LARGE_FAILURE_MIN_MB = 20
/** Poll cadence while the tab is visible. */
export const LARGE_POLL_MS = 15_000

// ---- launch switch -------------------------------------------------------------
// On for everyone since 2026-12-24 wherever the build sets VITE_JOBS_URL. The
// default lives here, not in a build variable: several machines deploy, and one
// without the variable would switch it off unnoticed.
// Off at once, no deploy: KV key `jobs:off:large_frag` in cf-jobs (sends answer
// "paused"). Off with the offer hidden: build with VITE_FEATURE_LARGE_CONVERT=0.
export function largeConvertEnabled(env: { flag?: string; jobs?: boolean } = {}): boolean {
  if (!(env.jobs ?? jobsBaseUrl() !== null)) return false
  const flag = env.flag ?? (import.meta.env.VITE_FEATURE_LARGE_CONVERT as string | undefined)
  return flag !== '0' && flag !== 'false'
}

export type LargeOfferSource = 'precheck' | 'failure'
/**
 * - `legacy`: conversion not enabled (see largeConvertEnabled) → keep the old email/fake door.
 * - `none`: nothing to offer.
 * - `offer`: show the conversion block; what it offers is `conversionOffer`.
 */
export type LargeOfferDecision = 'legacy' | 'none' | 'offer'

/** The device gave out: converting elsewhere helps whatever the size. */
const DEVICE_LIMIT: readonly LoadErrorCode[] = ['out-of-memory', 'device-memory', 'gpu']
/** The file itself is the problem (not an IFC, or unreadable): never call it "too big". */
export const isFileFault = (code: LoadErrorCode | undefined): boolean => code === 'invalid-file' || code === 'read-failed'

export function largeOfferDecision(input: { sizeBytes: number; source: LargeOfferSource; jobsEnabled: boolean; isIfc?: boolean; errorCode?: LoadErrorCode }): LargeOfferDecision {
  if (!input.jobsEnabled) return 'legacy'
  if (input.isIfc === false || !(input.sizeBytes > 0)) return 'none'
  if (input.source === 'precheck' && input.sizeBytes < LARGE_OFFER_MB * MB) return 'none'
  if (input.source === 'failure') {
    if (isFileFault(input.errorCode)) return 'none'
    const deviceLimit = input.errorCode !== undefined && DEVICE_LIMIT.includes(input.errorCode)
    if (!deviceLimit && input.sizeBytes < LARGE_FAILURE_MIN_MB * MB) return 'none'
  }
  return 'offer'
}

// ---- what the block offers --------------------------------------------------

export type SizeBand = '<=150' | '150-600' | '>600'
export const sizeBand = (bytes: number): SizeBand =>
  bytes <= FREE_CONVERT_MAX_MB * MB ? '<=150' : bytes <= PRO_CONVERT_MAX_MB * MB ? '150-600' : '>600'

/**
 * - `convert`: this account can have the file converted.
 * - `buy`: Pro converts it, and Pro is on sale.
 * - `soon`: Pro will convert it, and is not on sale yet → email.
 * - `not_yet`: the server that answers does not take it for anybody yet → email.
 * - `too_big`: over the limit of every plan. Pro is never offered here.
 */
export type ConversionOffer = 'convert' | 'buy' | 'soon' | 'not_yet' | 'too_big'

/** A free account with no conversion left: neither in its trial nor its one credit. */
const freeUsedUp = (q: JobQuota): boolean =>
  !paidByQuota(q) && q.taste.frag.remaining === 0 && !(q.trial.active && q.trial.used < q.trial.limit)

/**
 * `quota`: null when it could not be asked (no session, no answer).
 * `refused`: the server has just answered that no free conversion is left.
 */
export function conversionOffer(input: { sizeBytes: number; billing: boolean; paid: boolean; quota: JobQuota | null; refused?: boolean }): ConversionOffer {
  const { sizeBytes, billing, paid, quota, refused = false } = input
  const max = quota?.maxBytes?.frag
  if (sizeBytes <= FREE_CONVERT_MAX_MB * MB) {
    if (!billing || paid || !(refused || (quota && freeUsedUp(quota)))) return 'convert'
    // The older server does not know who has paid, and nothing is sold while conversion is off.
    return quota && (max === undefined || quota.killed.all || quota.killed.frag) ? 'convert' : 'buy'
  }
  if (max !== undefined && sizeBytes <= max) return 'convert'
  if (sizeBytes > PRO_CONVERT_MAX_MB * MB) return 'too_big'
  // A quota with no sizes comes from the older server: 150 MB for every plan.
  if (quota && max === undefined) return paid || billing ? 'not_yet' : 'soon'
  // Paid, but the server still has the free limit: it notices a payment within a minute.
  if (paid) return 'convert'
  // Never sell while conversion is switched off.
  if (quota && (quota.killed.all || quota.killed.frag)) return billing ? 'not_yet' : 'soon'
  return billing ? 'buy' : 'soon'
}

// The list and the rule of cf-jobs/entitlement.js, so the web offers what the server will accept.
export const PLANS_WITH_PRO: readonly string[] = ['pro', 'org', 'team', 'reception', 'enterprise']

/** The API's answer covers Pro's conversion. */
export function paidByEntitlement(e: EntitlementResponse, now = Date.now()): boolean {
  if (PLANS_WITH_PRO.includes(e.plan) && (e.planStatus === 'active' || (e.planStatus === 'past_due' && Date.parse(e.graceUntil ?? '') > now))) return true
  return !!e.org && PLANS_WITH_PRO.includes(e.org.plan) && (e.org.status === 'active' || e.org.status === 'past_due')
}
/** Accounts the jobs server itself counts as paid. */
export const paidByQuota = (q: JobQuota): boolean => q.plan === 'pro' || q.plan === 'founder'

/** The month of a paid plan, used up: what to tell until it starts again. */
export interface MonthUsedUp { limit?: number; resetsAt: number; company?: boolean }
/** From the refusal the server has just given, or else from the quota. Null while conversions are left. */
export function monthUsedUp(quota: JobQuota | null, refusal: JobResult | null, now = Date.now()): MonthUsedUp | null {
  const month = quota?.monthly?.frag
  const used = refusal && !refusal.ok && refusal.reason === 'monthly_cap' ? refusal : month?.remaining === 0 ? month : null
  if (!used) return null
  const resetsAt = used.resetsAt ?? nextMonthUtc(new Date(now))
  return resetsAt > now ? { limit: used.limit, resetsAt, company: used.company } : null
}
export const nextMonthUtc = (d = new Date()): number => Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)

export const isIfcName = (name: string): boolean => /\.ifc$/i.test(name)

// ---- polling state machine --------------------------------------------------

export type LargePhase = 'idle' | 'sending' | 'queued' | 'running' | 'done' | 'failed'
export interface LargeState { phase: LargePhase; jobId: string | null; shareId: string | null; errorKind: string | null; counted: boolean }
export const LARGE_IDLE: LargeState = { phase: 'idle', jobId: null, shareId: null, errorKind: null, counted: false }

/** Stopped for using too much time or memory: the same file would end the same way. */
export const isTooHeavy = (errorKind: string | null): boolean => errorKind === 'timeout' || errorKind === 'oom'

/** Next state from a server status (`GET /v1/jobs/:id` or the create/complete response). */
export function nextLargeState(prev: LargeState, job: { status: string; shareId?: string | null; errorKind?: string | null; counted?: boolean }): LargeState {
  if (prev.phase === 'done' || prev.phase === 'failed') return prev
  switch (job.status) {
    case 'uploading': case 'queued': return { ...prev, phase: 'queued' }
    case 'running': return { ...prev, phase: 'running' }
    case 'done':
      return job.shareId ? { ...prev, phase: 'done', shareId: job.shareId } : { ...prev, phase: 'running' }
    case 'failed': case 'revoked': case 'expired':
      return { ...prev, phase: 'failed', errorKind: job.errorKind ?? job.status, counted: job.counted === true }
    default: return prev
  }
}

export const isPolling = (s: LargeState): boolean => s.jobId !== null && (s.phase === 'queued' || s.phase === 'running')
/** Poll only while waiting and while the tab is visible. */
export const shouldPoll = (s: LargeState, visible: boolean): boolean => visible && isPolling(s)

/** One poll step: fetches the job and returns the next state (unchanged on transient errors). */
export async function pollLarge(s: LargeState, opts: CallOptions): Promise<LargeState> {
  if (!isPolling(s)) return s
  const r = await getJob(s.jobId!, opts)
  if (!r.ok) return r.reason === 'bad_request' ? { ...s, phase: 'failed', errorKind: 'not_found' } : s
  return nextLargeState(s, r.value)
}

export interface LargeSendHooks {
  signal?: AbortSignal
  /** Whole percent sent, 0–100. */
  onPercent?: (percent: number) => void
  /** The connection dropped; a new try is coming. */
  onRetry?: () => void
}

/** Upload the IFC as a `large_frag` job. Goes on if the panel closes; the browser asks before the page does. */
export async function sendLargeFrag(file: File, opts: SendOptions, locale?: string, hooks: LargeSendHooks = {}): Promise<JobResult> {
  // Set by the first byte of news about the upload: a refusal before it is not an upload failure.
  let percent: number | null = null
  const release = warnBeforeLeaving()
  try {
    const r = await sendJob('large_frag', [{ role: 'ifc_in', name: file.name, type: 'application/octet-stream', data: file }],
      { ref: file.name.slice(0, 120), ...(locale ? { locale } : {}) }, {
        ...opts, deliverable: 'large_file',
        upload: {
          ...opts.upload,
          signal: hooks.signal,
          onRetry: hooks.onRetry,
          onProgress: (x) => {
            const p = Math.min(100, Math.floor(x * 100))
            if (p === percent) return
            percent = p
            hooks.onPercent?.(p)
          },
        },
      })
    if (!r.ok && (percent !== null || r.reason === 'upload_failed')) trackHoney('large_file_upload_failed', { reason: r.reason, percent: percent ?? 0 })
    return r
  } finally { release() }
}

// ---- /?frag=<shareId> -------------------------------------------------------

const SHARE_ID = /^[A-Za-z0-9_-]{22}$/

/** The share id from `?frag=`, or null when absent/malformed. */
export function fragParam(search: string): string | null {
  const v = new URLSearchParams(search).get('frag')?.trim() ?? ''
  return SHARE_ID.test(v) ? v : null
}

/** Download URL of the converted model, or null when jobs are not configured. */
export function fragDownloadUrl(shareId: string, base: string | null = jobsBaseUrl()): string | null {
  if (!base || !SHARE_ID.test(shareId)) return null
  return `${base.replace(/\/+$/, '')}/s/${encodeURIComponent(shareId)}/frag`
}

/** In-app link that opens the converted model. */
export const fragOpenHref = (shareId: string): string => `/?frag=${encodeURIComponent(shareId)}`

/** The model's name from Content-Disposition: the UTF-8 form first, then the ASCII one. */
export function fragFileName(header: string | null): string {
  const utf8 = /filename\*=UTF-8''([^;\s]+)/i.exec(header ?? '')?.[1]
  if (utf8) {
    try { return decodeURIComponent(utf8) } catch { /* malformed: use the ASCII name */ }
  }
  return /filename="([^"]+)"/.exec(header ?? '')?.[1] ?? 'model.frag'
}

export type FragFetchResult = { ok: true; buffer: ArrayBuffer; fileName: string } | { ok: false; reason: 'disabled' | 'not_found' | 'network' }

/** Fetch the converted .frag from the share URL. */
export async function fetchSharedFrag(shareId: string, opts: { baseUrl?: string | null; fetchImpl?: typeof fetch } = {}): Promise<FragFetchResult> {
  const url = fragDownloadUrl(shareId, opts.baseUrl === undefined ? jobsBaseUrl() : opts.baseUrl)
  if (!url) return { ok: false, reason: 'disabled' }
  try {
    const res = await (opts.fetchImpl ?? fetch)(url)
    if (res.status === 404) return { ok: false, reason: 'not_found' }
    if (!res.ok) return { ok: false, reason: 'network' }
    return { ok: true, buffer: await res.arrayBuffer(), fileName: fragFileName(res.headers.get('Content-Disposition')) }
  } catch {
    return { ok: false, reason: 'network' }
  }
}
