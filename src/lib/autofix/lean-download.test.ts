import { describe, it, expect } from 'vitest'
import { LEAN_IDLE, READY_TTL_MS, leanDownloadReducer as r } from './lean-download'

const bytes = new Uint8Array([1, 2, 3])

describe('leanDownloadReducer', () => {
  it('prepare -> ready -> downloaded releases the bytes', () => {
    let s = r(LEAN_IDLE, { type: 'prepare' })
    expect(s.kind).toBe('preparing')
    s = r(s, { type: 'prepared', bytes, now: 1000 })
    expect(s).toEqual({ kind: 'ready', bytes, expiresAt: 1000 + READY_TTL_MS })
    expect(r(s, { type: 'downloaded' })).toEqual(LEAN_IDLE)
  })
  it('expires ready bytes after the TTL, not before', () => {
    const ready = r(r(LEAN_IDLE, { type: 'prepare' }), { type: 'prepared', bytes, now: 0 })
    expect(r(ready, { type: 'expire', now: READY_TTL_MS - 1 })).toBe(ready)
    expect(r(ready, { type: 'expire', now: READY_TTL_MS })).toEqual(LEAN_IDLE)
  })
  it('ignores stray events and allows retry after failure', () => {
    expect(r(LEAN_IDLE, { type: 'prepared', bytes, now: 0 })).toEqual(LEAN_IDLE)
    expect(r(LEAN_IDLE, { type: 'downloaded' })).toEqual(LEAN_IDLE)
    const preparing = r(LEAN_IDLE, { type: 'prepare' })
    expect(r(preparing, { type: 'prepare' })).toBe(preparing)
    const failed = r(preparing, { type: 'failed' })
    expect(failed.kind).toBe('failed')
    expect(r(failed, { type: 'prepare' }).kind).toBe('preparing')
    expect(r(failed, { type: 'reset' })).toEqual(LEAN_IDLE)
  })
})
