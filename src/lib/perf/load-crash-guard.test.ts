import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LOAD_CRASH_KEY, LOAD_STABLE_MS, __resetLoadGuard, armLoadGuard, consumeLoadCrash, settleLoadGuard, startedAfterLoadCrash,
} from './load-crash-guard'

describe('load crash guard', () => {
  beforeEach(() => { vi.useFakeTimers(); sessionStorage.clear(); __resetLoadGuard() })
  afterEach(() => { __resetLoadGuard(); vi.useRealTimers() })

  it('starts light after a load that never settled, once', () => {
    armLoadGuard()
    __resetLoadGuard()   // the tab died and the page started again
    expect(startedAfterLoadCrash()).toBe(true)
    __resetLoadGuard()
    expect(startedAfterLoadCrash()).toBe(false)
  })
  it('forgets a load that stayed on screen', () => {
    armLoadGuard()
    settleLoadGuard()
    vi.advanceTimersByTime(LOAD_STABLE_MS - 1)
    expect(sessionStorage.getItem(LOAD_CRASH_KEY)).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(sessionStorage.getItem(LOAD_CRASH_KEY)).toBeNull()
  })
  it('keeps the note while a second model loads', () => {
    armLoadGuard(); settleLoadGuard(); armLoadGuard()
    vi.advanceTimersByTime(LOAD_STABLE_MS * 2)
    expect(sessionStorage.getItem(LOAD_CRASH_KEY)).not.toBeNull()
  })
  it('does not count leaving the page as a crash', () => {
    armLoadGuard()
    window.dispatchEvent(new Event('pagehide'))
    expect(consumeLoadCrash()).toBe(false)
  })
  it('remembers a crash even though the new page arms again at once', () => {
    armLoadGuard()
    __resetLoadGuard()
    armLoadGuard()
    expect(startedAfterLoadCrash()).toBe(true)
  })
  it('survives blocked storage', () => {
    const broken = { getItem: () => { throw new Error('no') }, setItem: () => {}, removeItem: () => {} }
    expect(consumeLoadCrash(broken)).toBe(false)
  })
})
