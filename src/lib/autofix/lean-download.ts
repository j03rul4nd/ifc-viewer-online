// Two-tap download for lean (phone) runs. Safari on iOS only starts a file
// download inside a fresh user gesture, so the re-export cannot sit between
// the tap and the download: tap 1 prepares the bytes, tap 2 saves them
// synchronously. The bytes live at most READY_TTL_MS, then are released.

export const READY_TTL_MS = 60_000

export type LeanDownloadState =
  | { kind: 'idle' }
  | { kind: 'preparing' }
  | { kind: 'ready'; bytes: Uint8Array; expiresAt: number }
  | { kind: 'failed' }

export type LeanDownloadEvent =
  | { type: 'prepare' }
  | { type: 'prepared'; bytes: Uint8Array; now: number }
  | { type: 'failed' }
  | { type: 'downloaded' }
  | { type: 'expire'; now: number }
  | { type: 'reset' }

export const LEAN_IDLE: LeanDownloadState = { kind: 'idle' }

export function leanDownloadReducer(s: LeanDownloadState, e: LeanDownloadEvent): LeanDownloadState {
  switch (e.type) {
    case 'prepare':    return s.kind === 'idle' || s.kind === 'failed' ? { kind: 'preparing' } : s
    case 'prepared':   return s.kind === 'preparing' ? { kind: 'ready', bytes: e.bytes, expiresAt: e.now + READY_TTL_MS } : s
    case 'failed':     return s.kind === 'preparing' ? { kind: 'failed' } : s
    case 'downloaded': return s.kind === 'ready' ? LEAN_IDLE : s
    case 'expire':     return s.kind === 'ready' && e.now >= s.expiresAt ? LEAN_IDLE : s
    case 'reset':      return LEAN_IDLE
  }
}

/**
 * How the card may present the after score. On a lean run with fixes under
 * review, the measured score includes those fixes (which are not applied), so
 * it is only an upper bound, never the final score.
 */
export function afterScoreDisplay(r: { after: { score: number }; review: readonly string[] }):
  { kind: 'final'; score: number } | { kind: 'upTo'; score: number; reviewCount: number } {
  return r.review.length > 0
    ? { kind: 'upTo', score: r.after.score, reviewCount: r.review.length }
    : { kind: 'final', score: r.after.score }
}
