import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  LOAD_CRASH_KEY, LOAD_STABLE_MS, __resetLoadGuard as newPage, armLoadGuard, disarmLoadGuard, justCrashed, readLoadCrash,
  settleLoadGuard, shouldHoldAutoLoad, startedAfterLoadCrash,
} from './load-crash-guard'

const noted = () => sessionStorage.getItem(LOAD_CRASH_KEY) !== null
const setVisibility = (v: string) => {
  Object.defineProperty(document, 'visibilityState', { value: v, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('load crash guard', () => {
  beforeEach(() => { vi.useFakeTimers(); sessionStorage.clear(); newPage() })
  afterEach(() => { setVisibility('visible'); newPage(); vi.useRealTimers() })

  it('does nothing on a normal start', () => {
    expect(startedAfterLoadCrash()).toBe(false)
    expect(shouldHoldAutoLoad()).toBe(false)
  })
  it('breaks the reload loop: light first, then nothing opens by itself', () => {
    armLoadGuard(); newPage()
    expect(startedAfterLoadCrash()).toBe(true)
    expect(shouldHoldAutoLoad()).toBe(false)
    armLoadGuard(); newPage()
    expect(shouldHoldAutoLoad()).toBe(true)
  })
  it('stays light in the tab after a load that lasted, without holding', () => {
    armLoadGuard(); newPage()
    armLoadGuard(); newPage()
    armLoadGuard(); settleLoadGuard(); vi.advanceTimersByTime(LOAD_STABLE_MS); newPage()
    expect(startedAfterLoadCrash()).toBe(true)
    expect(justCrashed()).toBe(false)
    expect(shouldHoldAutoLoad()).toBe(false)
    armLoadGuard(); newPage()
    expect(shouldHoldAutoLoad()).toBe(true)
  })
  it('a manual reload after a crash is not another crash', () => {
    armLoadGuard(); newPage()
    armLoadGuard(); window.dispatchEvent(new Event('pagehide')); newPage()
    expect(justCrashed()).toBe(false)
    expect(shouldHoldAutoLoad()).toBe(false)
  })
  it('forgets a load that stayed on screen', () => {
    armLoadGuard(); settleLoadGuard()
    vi.advanceTimersByTime(LOAD_STABLE_MS - 1)
    expect(noted()).toBe(true)
    vi.advanceTimersByTime(1)
    expect(noted()).toBe(false)
  })
  it('keeps watching an open model where memory kills tabs, until it is closed', () => {
    armLoadGuard(); settleLoadGuard(true)
    vi.advanceTimersByTime(LOAD_STABLE_MS * 10)
    expect(noted()).toBe(true)
    disarmLoadGuard()
    expect(noted()).toBe(false)
  })
  it('keeps the note while a second model loads', () => {
    armLoadGuard(); settleLoadGuard(); armLoadGuard()
    vi.advanceTimersByTime(LOAD_STABLE_MS * 2)
    expect(noted()).toBe(true)
  })
  it('does not count a tab ended in the background', () => {
    armLoadGuard(); setVisibility('hidden')
    expect(noted()).toBe(false)
    setVisibility('visible')
    expect(noted()).toBe(true)
  })
  it('watches again when the page comes back from the back/forward cache', () => {
    armLoadGuard()
    window.dispatchEvent(new Event('pagehide'))
    window.dispatchEvent(new Event('pageshow'))
    expect(noted()).toBe(true)
  })
  it('survives blocked or damaged storage', () => {
    const broken = { getItem: () => { throw new Error('no') }, setItem: () => {}, removeItem: () => {} }
    expect(readLoadCrash(broken)).toEqual({ crashed: false, strikes: 0 })
    expect(readLoadCrash(null).strikes).toBe(0)
    expect(readLoadCrash({ getItem: (k: string) => (k === LOAD_CRASH_KEY ? '1' : 'x'), setItem: () => {}, removeItem: () => {} }).strikes).toBe(1)
  })
})
