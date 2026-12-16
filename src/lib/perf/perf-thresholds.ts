// ─── Performance struggle: thresholds and pure decisions ─────────────────────
// When a heavy model is too much for this device we say so honestly and offer
// the streamed-loading early-access list. Everything here is pure so the
// thresholds are tested; the browser sampling lives in perf-monitor.ts.

/** Median FPS below this, over PERF_FPS_WINDOW_MS of interaction, is struggling. */
export const PERF_FPS_MIN = 20
/** Interaction time (ms) needed before FPS is judged. */
export const PERF_FPS_WINDOW_MS = 10_000
/** A single model load slower than this (seconds) is struggling. */
export const PERF_LOAD_SLOW_S = 45
/** JS heap above this share of its limit (Chromium only) is struggling. */
export const PERF_HEAP_PCT = 0.8
/** Main thread blocked by long tasks for this share of interaction time. */
export const PERF_LONGTASK_RATIO = 0.5
/** Nothing is shown during the first 10 s of interaction with the scene. */
export const PERF_NOTICE_GRACE_MS = 10_000
/** After the last input the scene still counts as interactive this long. */
export const PERF_INTERACTION_TAIL_MS = 1_000
/** localStorage key for "don't show again". */
export const PERF_NOTICE_OPT_OUT_KEY = 'ifc.perfNotice.optOut'

/** Load-failure classes (errorKindOf) that mean "this device ran out". */
export const PERF_FAILURE_KINDS: ReadonlySet<string> = new Set([
  'oom', 'array-length', 'oob', 'wasm-unreachable', 'wasm-abort', 'gpu-lost',
])

export type StruggleTrigger =
  | 'open_failure' | 'context_lost' | 'heap' | 'low_fps' | 'long_tasks' | 'slow_load'

export interface PerfSnapshot {
  /** Interaction time accumulated so far (ms). */
  interactionMs: number
  /** Per-second FPS buckets measured while interacting (most recent last). */
  fpsBuckets: readonly number[]
  /** Long-task time during interaction (ms); null when unsupported. */
  longTaskMs: number | null
  /** used / limit JS heap (0–1); null when unsupported. */
  heapPct: number | null
  /** Seconds the last finished load took; null when none. */
  loadS: number | null
  contextLost: boolean
  /** errorKindOf of the last failed load; null when none. */
  failureKind: string | null
}

/** Median of the last window of per-second FPS buckets, rounded. */
export function medianFps(buckets: readonly number[], windowSize = Math.round(PERF_FPS_WINDOW_MS / 1000)): number | null {
  const recent = buckets.slice(-windowSize).filter((n) => Number.isFinite(n) && n >= 0)
  if (recent.length === 0) return null
  const s = [...recent].sort((a, b) => a - b)
  const mid = s.length >> 1
  return Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2)
}

/** Every struggle signal in the snapshot, most serious first (empty when fine). */
export function struggleSignals(s: PerfSnapshot): StruggleTrigger[] {
  const out: StruggleTrigger[] = []
  if (s.failureKind && PERF_FAILURE_KINDS.has(s.failureKind)) out.push('open_failure')
  if (s.contextLost) out.push('context_lost')
  if (s.heapPct != null && s.heapPct > PERF_HEAP_PCT) out.push('heap')
  if (s.interactionMs >= PERF_FPS_WINDOW_MS) {
    const fps = medianFps(s.fpsBuckets)
    if (fps != null && fps < PERF_FPS_MIN) out.push('low_fps')
    if (s.longTaskMs != null && s.longTaskMs / s.interactionMs >= PERF_LONGTASK_RATIO) out.push('long_tasks')
  }
  if (s.loadS != null && s.loadS > PERF_LOAD_SLOW_S) out.push('slow_load')
  return out
}

/** The most serious struggle signal not yet reported, or null. */
export function evaluateStruggle(s: PerfSnapshot, already: ReadonlySet<StruggleTrigger> = new Set()): StruggleTrigger | null {
  return struggleSignals(s).find((t) => !already.has(t)) ?? null
}

export interface NoticeGate {
  /** Top-level full viewer, no embed/client/tour/studio/quiet (feedbackAllowed). */
  surfaceOk: boolean
  /** Another modal or prompt is already on screen. */
  otherPromptOpen: boolean
  shownThisSession: boolean
  optedOut: boolean
  /** ms since the user first interacted with the scene (or the failure, for open failures); null = never. */
  sinceFirstInteractionMs: number | null
}

/** May the struggle notice appear now? */
export function noticeAllowed(g: NoticeGate): boolean {
  return g.surfaceOk
    && !g.otherPromptOpen
    && !g.shownThisSession
    && !g.optedOut
    && g.sinceFirstInteractionMs != null
    && g.sinceFirstInteractionMs >= PERF_NOTICE_GRACE_MS
}

export function readNoticeOptOut(): boolean {
  try { return localStorage.getItem(PERF_NOTICE_OPT_OUT_KEY) === '1' } catch { return false }
}

export function writeNoticeOptOut(): void {
  try { localStorage.setItem(PERF_NOTICE_OPT_OUT_KEY, '1') } catch { /* storage blocked: once per session still holds */ }
}
