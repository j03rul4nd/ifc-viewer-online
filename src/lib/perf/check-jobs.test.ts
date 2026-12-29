import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { checkEnded, checkStarted, whenChecksIdle, SETTLE_MS } from './check-jobs'

describe('whenChecksIdle', () => {
  beforeEach(() => { vi.useFakeTimers(); checkEnded(true) })
  afterEach(() => { vi.useRealTimers() })
  const watch = () => { const go = vi.fn(); void whenChecksIdle().then(go); return go }

  it('gives the checks a moment to start, then goes', async () => {
    const go = watch()
    await vi.advanceTimersByTimeAsync(SETTLE_MS - 1)
    expect(go).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(go).toHaveBeenCalled()
  })

  it('waits for checks that start meanwhile, and for all of them', async () => {
    const go = watch()
    checkStarted(); checkStarted()
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 10)
    checkEnded()
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 10)
    expect(go).not.toHaveBeenCalled()
    checkEnded()
    await vi.advanceTimersByTimeAsync(SETTLE_MS)
    expect(go).toHaveBeenCalled()
  })

  it('does not wait for workers that were stopped', async () => {
    checkStarted(); checkStarted()
    const go = watch()
    checkEnded(true)
    await vi.advanceTimersByTimeAsync(SETTLE_MS)
    expect(go).toHaveBeenCalled()
  })
})
