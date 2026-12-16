// ─── ski-time ─────────────────────────────────────────────────────────────────
// The shared clock of the Grandvalira twin: one timeline (past 48 h → forecast
// 72 h, hourly) that every time-aware layer (wind, exposure, snow, radar…)
// follows. SkiTimeline.tsx is its UI.
//
// API
//   useSkiTime(selector)            React hook (zustand) — e.g. useSkiTime((s) => s.currentMs)
//   useSkiTime.getState()           { startMs, endMs, currentMs, live, playing, … actions }
//   subscribeSkiTime(fn)            non-React listener: fn(currentMs, state); returns unsubscribe
//   actions: setTime(ms) (leaves live mode) · goLive() · setPlaying(bool) · togglePlay()
//            step(hours) · resetRange(now?) · tick(now)  (tick is driven by SkiTimeline)
//   pure:    defaultRange(now) · clampTime(ms, range) · snapHour(ms) · dayTicks(start, end)
//
// Live mode: currentMs follows the wall clock (re-read every tick). Scrubbing or
// playing leaves live mode; "Live" returns to now. Play advances one hour per
// PLAY_STEP_MS and wraps at the end of the range.

import { create } from 'zustand'

export const HOUR_MS = 3_600_000
export const TIMELINE_PAST_H = 48
export const TIMELINE_FORECAST_H = 72
/** Wall-clock time per played hour. */
export const PLAY_STEP_MS = 600

export interface TimeRange { startMs: number; endMs: number }

export const snapHour = (ms: number): number => Math.round(ms / HOUR_MS) * HOUR_MS

export function defaultRange(now = Date.now()): TimeRange {
  const h = Math.floor(now / HOUR_MS) * HOUR_MS
  return { startMs: h - TIMELINE_PAST_H * HOUR_MS, endMs: h + TIMELINE_FORECAST_H * HOUR_MS }
}

export function clampTime(ms: number, r: TimeRange): number {
  return Math.min(r.endMs, Math.max(r.startMs, ms))
}

/** UTC midnights strictly inside the range (day ticks on the scrubber). */
export function dayTicks(startMs: number, endMs: number): number[] {
  const out: number[] = []
  let d = Math.ceil(startMs / (24 * HOUR_MS)) * 24 * HOUR_MS
  if (d === startMs) d += 24 * HOUR_MS
  for (; d < endMs; d += 24 * HOUR_MS) out.push(d)
  return out
}

/** Next hour while playing: +1 h, wrapping to the start past the end. */
export function nextPlayTime(ms: number, r: TimeRange): number {
  const n = snapHour(ms) + HOUR_MS
  return n > r.endMs ? r.startMs : n
}

export interface SkiTimeState extends TimeRange {
  currentMs: number
  live: boolean
  playing: boolean
  lastStepAt: number
  setTime(ms: number): void
  goLive(): void
  setPlaying(p: boolean): void
  togglePlay(): void
  step(hours: number): void
  resetRange(now?: number): void
  /** Called by the timeline's clock (rAF / interval). */
  tick(now?: number): void
}

export const useSkiTime = create<SkiTimeState>()((set, get) => ({
  ...defaultRange(),
  currentMs: Date.now(),
  live: true,
  playing: false,
  lastStepAt: 0,
  setTime: (ms) => set((s) => ({ currentMs: clampTime(ms, s), live: false })),
  goLive: () => { const now = Date.now(); set({ ...defaultRange(now), currentMs: now, live: true, playing: false }) },
  setPlaying: (p) => set((s) => ({ playing: p, live: p ? false : s.live, lastStepAt: 0, currentMs: p ? snapHour(s.currentMs) : s.currentMs })),
  togglePlay: () => get().setPlaying(!get().playing),
  step: (h) => set((s) => ({ currentMs: clampTime(snapHour(s.currentMs) + h * HOUR_MS, s), live: false, playing: false })),
  resetRange: (now = Date.now()) => set((s) => {
    const r = defaultRange(now)
    return { ...r, currentMs: s.live ? now : clampTime(s.currentMs, r) }
  }),
  tick: (now = Date.now()) => {
    const s = get()
    if (s.live) {
      // Roll the window forward on the hour; follow the wall clock by the minute.
      const r = defaultRange(now)
      if (r.startMs !== s.startMs || Math.abs(now - s.currentMs) >= 60_000) set({ ...r, currentMs: now })
      return
    }
    if (s.playing && now - s.lastStepAt >= PLAY_STEP_MS) set({ currentMs: nextPlayTime(s.currentMs, s), lastStepAt: now })
  },
}))

/** Within this of now a timeline time counts as "now". */
export const NOW_SLACK_MS = 30 * 60_000

export type TimePhase = 'now' | 'past' | 'forecast'

/** Is a timeline time now, in the past (observations) or ahead (forecast)? */
export function timePhase(ms: number, now = Date.now(), live = false): TimePhase {
  if (live || Math.abs(ms - now) <= NOW_SLACK_MS) return 'now'
  return ms < now ? 'past' : 'forecast'
}

/** Listen to the current time outside React. */
export function subscribeSkiTime(fn: (currentMs: number, s: SkiTimeState) => void): () => void {
  return useSkiTime.subscribe((s, prev) => { if (s.currentMs !== prev.currentMs) fn(s.currentMs, s) })
}
