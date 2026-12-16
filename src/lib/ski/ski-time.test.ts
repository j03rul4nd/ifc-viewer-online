import { describe, expect, it, beforeEach } from 'vitest'
import { clampTime, dayTicks, defaultRange, HOUR_MS, nextPlayTime, PLAY_STEP_MS, subscribeSkiTime, useSkiTime } from './ski-time'

const T0 = Date.parse('2026-12-05T10:20:00Z')

describe('ski-time', () => {
  beforeEach(() => useSkiTime.getState().goLive())

  it('range spans past 48 h to forecast 72 h', () => {
    const r = defaultRange(T0)
    expect((Date.parse('2026-12-05T10:00:00Z') - r.startMs) / HOUR_MS).toBe(48)
    expect((r.endMs - Date.parse('2026-12-05T10:00:00Z')) / HOUR_MS).toBe(72)
    expect(clampTime(0, r)).toBe(r.startMs)
  })

  it('day ticks are UTC midnights inside the range', () => {
    const r = defaultRange(T0)
    const ticks = dayTicks(r.startMs, r.endMs)
    expect(ticks).toHaveLength(5)
    expect(ticks.every((d) => d % (24 * HOUR_MS) === 0)).toBe(true)
  })

  it('play wraps at the end', () => {
    const r = defaultRange(T0)
    expect(nextPlayTime(r.startMs, r)).toBe(r.startMs + HOUR_MS)
    expect(nextPlayTime(r.endMs, r)).toBe(r.startMs)
  })

  it('scrubbing leaves live mode, Live returns, subscribers hear it', () => {
    const seen: number[] = []
    const off = subscribeSkiTime((ms) => seen.push(ms))
    const s = useSkiTime.getState()
    s.setTime(s.startMs + 5 * HOUR_MS)
    expect(useSkiTime.getState().live).toBe(false)
    expect(useSkiTime.getState().currentMs).toBe(s.startMs + 5 * HOUR_MS)
    useSkiTime.getState().goLive()
    expect(useSkiTime.getState().live).toBe(true)
    off()
    expect(seen.length).toBeGreaterThanOrEqual(2)
  })

  it('tick advances one hour per step while playing', () => {
    const s = useSkiTime.getState()
    s.setTime(s.startMs)
    useSkiTime.getState().setPlaying(true)
    const now = 1_000_000
    useSkiTime.getState().tick(now)
    useSkiTime.getState().tick(now + PLAY_STEP_MS / 2) // too soon
    expect(useSkiTime.getState().currentMs).toBe(s.startMs + HOUR_MS)
    useSkiTime.getState().tick(now + PLAY_STEP_MS)
    expect(useSkiTime.getState().currentMs).toBe(s.startMs + 2 * HOUR_MS)
  })
})
