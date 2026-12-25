// ─── Large IFC → home-server conversion (T-399) ──────────────────────────────
// A file too big for this device goes to cf-jobs as a `large_frag` job; the
// home runner converts it to .frag and the result opens via `/?frag=<shareId>`.
// Pure helpers here (offer decision, polling state, share URL); the UI lives
// in components/honey/LargeFragOffer.tsx.

import type { LoadErrorCode } from '../loading/types'
import { getJob, jobsBaseUrl, sendJob, type CallOptions, type JobResult, type SendOptions } from './jobs-client'

const MB = 1_048_576
/** From this size a file gets the offer before loading. */
export const LARGE_OFFER_MB = 50
/** After a failure that may or may not be about size: below this, size is not a credible cause. */
export const LARGE_FAILURE_MIN_MB = 20
/** What a free account may send (cf-jobs, FREE_IFC_IN). A paid plan may send more: its quota says how much (`maxIfcMb`). */
export const LARGE_FREE_MAX_MB = 150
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
 * - `offer`: convert on the server.
 * - `waitlist`: over what this account may send → Pro waitlist.
 */
export type LargeOfferDecision = 'legacy' | 'none' | 'offer' | 'waitlist'

/** The device gave out: converting elsewhere helps whatever the size. */
const DEVICE_LIMIT: readonly LoadErrorCode[] = ['out-of-memory', 'device-memory', 'gpu']
/** The file itself is the problem (not an IFC, or unreadable): never call it "too big". */
export const isFileFault = (code: LoadErrorCode | undefined): boolean => code === 'invalid-file' || code === 'read-failed'

export function largeOfferDecision(input: { sizeBytes: number; source: LargeOfferSource; jobsEnabled: boolean; isIfc?: boolean; errorCode?: LoadErrorCode; maxMb?: number }): LargeOfferDecision {
  if (!input.jobsEnabled) return 'legacy'
  if (input.isIfc === false || !(input.sizeBytes > 0)) return 'none'
  if (input.source === 'precheck' && input.sizeBytes < LARGE_OFFER_MB * MB) return 'none'
  if (input.source === 'failure') {
    if (isFileFault(input.errorCode)) return 'none'
    const deviceLimit = input.errorCode !== undefined && DEVICE_LIMIT.includes(input.errorCode)
    if (!deviceLimit && input.sizeBytes < LARGE_FAILURE_MIN_MB * MB) return 'none'
  }
  if (input.sizeBytes > (input.maxMb ?? LARGE_FREE_MAX_MB) * MB) return 'waitlist'
  return 'offer'
}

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

/** Upload the IFC as a `large_frag` job. */
export function sendLargeFrag(file: File, opts: SendOptions, locale?: string): Promise<JobResult> {
  return sendJob('large_frag', [{ role: 'ifc_in', name: file.name, type: 'application/octet-stream', data: file }],
    { ref: file.name.slice(0, 120), ...(locale ? { locale } : {}) }, { ...opts, deliverable: 'large_file' })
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
