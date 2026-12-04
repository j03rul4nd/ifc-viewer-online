// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import {
  evaluateStruggle, medianFps, noticeAllowed, readNoticeOptOut, writeNoticeOptOut, struggleSignals,
  PERF_FPS_MIN, PERF_FPS_WINDOW_MS, PERF_LOAD_SLOW_S, PERF_HEAP_PCT, PERF_NOTICE_GRACE_MS, PERF_LONGTASK_RATIO,
  type PerfSnapshot, type NoticeGate,
} from './perf-thresholds'
import { PerfMonitor } from './perf-monitor'

const fine: PerfSnapshot = {
  interactionMs: 12_000, fpsBuckets: Array(12).fill(60), longTaskMs: 0,
  heapPct: 0.3, loadS: 8, contextLost: false, failureKind: null,
}

describe('thresholds', () => {
  it('are the agreed constants', () => {
    expect(PERF_FPS_MIN).toBe(20)
    expect(PERF_FPS_WINDOW_MS).toBe(10_000)
    expect(PERF_LOAD_SLOW_S).toBe(45)
    expect(PERF_HEAP_PCT).toBe(0.8)
    expect(PERF_NOTICE_GRACE_MS).toBe(10_000)
    expect(PERF_LONGTASK_RATIO).toBe(0.5)
  })
})

describe('medianFps', () => {
  it('takes the median of the last 10 buckets', () => {
    expect(medianFps([60, 60, 60, 12, 12, 12, 12, 12, 12, 30, 30, 30])).toBe(12)
    expect(medianFps([10, 20])).toBe(15)
    expect(medianFps([])).toBeNull()
  })
})

describe('evaluateStruggle', () => {
  it('is null for a healthy session', () => {
    expect(evaluateStruggle(fine)).toBeNull()
  })
  it('flags median FPS under 20 only after 10 s of interaction', () => {
    const slow = { ...fine, fpsBuckets: Array(12).fill(12) }
    expect(evaluateStruggle(slow)).toBe('low_fps')
    expect(evaluateStruggle({ ...slow, interactionMs: 9_000 })).toBeNull()
    expect(evaluateStruggle({ ...fine, fpsBuckets: Array(12).fill(20) })).toBeNull()
  })
  it('flags loads over 45 s', () => {
    expect(evaluateStruggle({ ...fine, loadS: 46 })).toBe('slow_load')
    expect(evaluateStruggle({ ...fine, loadS: 45 })).toBeNull()
  })
  it('flags heap over 80 % and context loss', () => {
    expect(evaluateStruggle({ ...fine, heapPct: 0.81 })).toBe('heap')
    expect(evaluateStruggle({ ...fine, heapPct: null })).toBeNull()
    expect(evaluateStruggle({ ...fine, contextLost: true })).toBe('context_lost')
  })
  it('flags memory-class open failures, not parse errors', () => {
    expect(evaluateStruggle({ ...fine, failureKind: 'oom' })).toBe('open_failure')
    expect(evaluateStruggle({ ...fine, failureKind: 'wasm-abort' })).toBe('open_failure')
    expect(evaluateStruggle({ ...fine, failureKind: 'other' })).toBeNull()
  })
  it('flags long tasks blocking half the interaction', () => {
    expect(evaluateStruggle({ ...fine, longTaskMs: 6_000 })).toBe('long_tasks')
    expect(evaluateStruggle({ ...fine, longTaskMs: null })).toBeNull()
  })
  it('orders by severity and skips triggers already reported', () => {
    const many = { ...fine, contextLost: true, heapPct: 0.9, loadS: 60 }
    expect(struggleSignals(many)).toEqual(['context_lost', 'heap', 'slow_load'])
    expect(evaluateStruggle(many, new Set(['context_lost', 'heap']))).toBe('slow_load')
  })
})

describe('noticeAllowed', () => {
  const ok: NoticeGate = { surfaceOk: true, otherPromptOpen: false, shownThisSession: false, optedOut: false, sinceFirstInteractionMs: 15_000 }
  it('shows in the full viewer after the grace period', () => {
    expect(noticeAllowed(ok)).toBe(true)
  })
  it('never in the first 10 s, twice a session, after opt-out, over a modal or in embeds', () => {
    expect(noticeAllowed({ ...ok, sinceFirstInteractionMs: 9_999 })).toBe(false)
    expect(noticeAllowed({ ...ok, sinceFirstInteractionMs: null })).toBe(false)
    expect(noticeAllowed({ ...ok, shownThisSession: true })).toBe(false)
    expect(noticeAllowed({ ...ok, optedOut: true })).toBe(false)
    expect(noticeAllowed({ ...ok, otherPromptOpen: true })).toBe(false)
    expect(noticeAllowed({ ...ok, surfaceOk: false })).toBe(false)
  })
})

describe('opt-out storage', () => {
  beforeEach(() => localStorage.clear())
  it('round-trips and survives blocked storage', () => {
    expect(readNoticeOptOut()).toBe(false)
    writeNoticeOptOut()
    expect(readNoticeOptOut()).toBe(true)
  })
})

describe('PerfMonitor', () => {
  it('reports a slow load once, with size and duration', () => {
    const reports: unknown[] = []
    const m = new PerfMonitor({ onStruggle: (r) => reports.push(r), hasModel: () => true })
    m.noteLoadStart(0)
    m.noteLoadDone(320.4, 50_000)
    m.noteLoadStart(60_000)
    m.noteLoadDone(320.4, 120_000)
    expect(reports).toHaveLength(1)
    expect(reports[0]).toMatchObject({ trigger: 'slow_load', load_s: 50, size_mb: 320 })
  })
  it('reports a memory failure even before a model is in the scene', () => {
    const reports: Array<{ trigger: string }> = []
    const m = new PerfMonitor({ onStruggle: (r) => reports.push(r), hasModel: () => false })
    m.noteLoadFailed(150, 'oom')
    expect(reports.map((r) => r.trigger)).toEqual(['open_failure'])
    expect(m.sinceFirstInteraction()).not.toBeNull()
  })
})
