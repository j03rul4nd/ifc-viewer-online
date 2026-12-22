import { describe, it, expect } from 'vitest'
import { scanLoadedCount } from './scan-loaded'

describe('scanLoadedCount', () => {
  it('streamed scan settled before any chunk counted: uses the declared count', () => {
    expect(scanLoadedCount({ pointCount: 0, declaredCount: 1_200_000 })).toBe(1_200_000)
  })
  it('partially counted stream: the declared total wins', () => {
    expect(scanLoadedCount({ pointCount: 300, declaredCount: 1000 })).toBe(1000)
  })
  it('fully decoded file without a header count: its own count', () => {
    expect(scanLoadedCount({ pointCount: 5000, declaredCount: null })).toBe(5000)
  })
  it('truncated scan reports what was kept', () => {
    expect(scanLoadedCount({ pointCount: 800, declaredCount: 5000, truncated: true })).toBe(800)
  })
  it('nothing to announce', () => {
    expect(scanLoadedCount(undefined)).toBe(0)
    expect(scanLoadedCount({ pointCount: 0, declaredCount: null })).toBe(0)
  })
})
