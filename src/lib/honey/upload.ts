// ─── Uploading a big file to a signed URL ────────────────────────────────────
// One PUT of up to 600 MB: real progress, cancel, and a new try when the
// connection drops while the URL is still good. XHR because fetch gives no
// upload progress. A signed PUT cannot resume: each try starts from zero.

export interface PutOptions {
  type: string
  signal?: AbortSignal
  /** Fraction sent, 0–1. */
  onProgress?: (fraction: number) => void
}
/** HTTP status, 0 when the connection dropped, or 'canceled'. */
export type PutOutcome = number | 'canceled'
export type PutFn = (url: string, data: Blob, o: PutOptions) => Promise<PutOutcome>

/** No byte moved for this long: the connection is dead even if nobody said so. */
export const STALL_MS = 120_000

export const xhrPut: PutFn = (url, data, { type, signal, onProgress }) => new Promise((resolve) => {
  if (signal?.aborted) { resolve('canceled'); return }
  const xhr = new XMLHttpRequest()
  let stall: ReturnType<typeof setTimeout> | undefined
  const end = (r: PutOutcome): void => {
    clearTimeout(stall)
    signal?.removeEventListener('abort', cancel)
    resolve(r)
  }
  const cancel = (): void => { end('canceled'); xhr.abort() }
  const alive = (): void => {
    clearTimeout(stall)
    stall = setTimeout(() => { end(0); xhr.abort() }, STALL_MS)
  }
  xhr.upload.onprogress = (e) => { alive(); if (e.lengthComputable && e.total > 0) onProgress?.(e.loaded / e.total) }
  xhr.onload = () => end(xhr.status)
  xhr.onerror = () => end(0)
  xhr.onabort = () => end(0)
  signal?.addEventListener('abort', cancel)
  xhr.open('PUT', url)
  xhr.setRequestHeader('Content-Type', type)
  alive()
  xhr.send(data)
})

/** Seconds before each new try. */
const WAITS_S = [2, 5, 15, 30, 60]
/** What an URL without an expiry of its own is trusted for. */
const DEFAULT_LIFE_S = 900

/** How long a signed URL lasts, from its own X-Amz-Expires. */
export function urlLifeMs(url: string): number {
  try {
    const s = Number(new URL(url).searchParams.get('X-Amz-Expires'))
    return (Number.isFinite(s) && s > 0 ? s : DEFAULT_LIFE_S) * 1000
  } catch { return DEFAULT_LIFE_S * 1000 }
}

/** Resolves after `ms`, at once when the signal aborts. Offline, waits for the network up to `maxMs`. */
export function pause(ms: number, maxMs: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    const done = (): void => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', done)
      if (offline) removeEventListener('online', done)
      resolve()
    }
    const timer = setTimeout(done, offline ? maxMs : Math.min(ms, maxMs))
    if (offline) addEventListener('online', done)
    signal?.addEventListener('abort', done)
    if (signal?.aborted) done()
  })
}

export interface UploadOptions extends PutOptions {
  put?: PutFn
  /** The connection dropped and a new try is coming. */
  onRetry?: () => void
  /** Tests. */
  wait?: typeof pause
  now?: () => number
}

/** The answer may change with another try; a refusal (403, 400…) will not. */
const worthRetrying = (status: number): boolean => status === 0 || status === 408 || status === 429 || status >= 500

export async function uploadWithRetry(url: string, data: Blob, o: UploadOptions): Promise<'ok' | 'failed' | 'canceled'> {
  const { put = xhrPut, wait = pause, now = Date.now } = o
  const deadline = now() + urlLifeMs(url)
  for (let i = 0; ; i++) {
    const r = await put(url, data, o)
    if (r === 'canceled' || o.signal?.aborted) return 'canceled'
    if (r >= 200 && r < 300) return 'ok'
    const left = deadline - now()
    if (!worthRetrying(r) || i >= WAITS_S.length || left <= WAITS_S[i] * 1000) return 'failed'
    o.onProgress?.(0)
    o.onRetry?.()
    await wait(WAITS_S[i] * 1000, left, o.signal)
    if (o.signal?.aborted) return 'canceled'
    if (now() >= deadline) return 'failed'
  }
}

// ---- leaving the page ---------------------------------------------------------

let uploading = 0
const warn = (e: BeforeUnloadEvent): void => { e.preventDefault(); e.returnValue = '' }

/** The browser asks before the page closes until the returned function is called. */
export function warnBeforeLeaving(): () => void {
  if (typeof window === 'undefined') return () => {}
  if (uploading++ === 0) window.addEventListener('beforeunload', warn)
  let on = true
  return () => {
    if (!on) return
    on = false
    if (--uploading === 0) window.removeEventListener('beforeunload', warn)
  }
}
