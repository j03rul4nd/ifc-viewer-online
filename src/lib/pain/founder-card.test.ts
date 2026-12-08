import { describe, it, expect } from 'vitest'
import { scoreBand, founderSource, founderCardAllowed, claimFounderShown, founderSubscribed, markFounderSubscribed } from './founder-card'

function mem() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }
}

describe('scoreBand', () => {
  it('maps scores to bands', () => {
    expect(scoreBand(100)).toBe('good')
    expect(scoreBand(80)).toBe('good')
    expect(scoreBand(79.9)).toBe('fair')
    expect(scoreBand(50)).toBe('fair')
    expect(scoreBand(49)).toBe('poor')
    expect(scoreBand(null)).toBe('poor')
    expect(scoreBand(NaN)).toBe('poor')
  })
  it('builds the subscriber source', () => {
    expect(founderSource(92)).toBe('validation_founder:good')
    expect(founderSource(60)).toBe('validation_founder:fair')
    expect(founderSource(10)).toBe('validation_founder:poor')
  })
})

describe('founderCardAllowed', () => {
  it('shows on the top-level full viewer', () => {
    expect(founderCardAllowed({ surfaceOk: true, embedded: false, search: '' })).toBe(true)
    expect(founderCardAllowed({ surfaceOk: true, embedded: false, search: '?embed=0' })).toBe(true)
  })
  it('hides in an iframe, with ?embed=1, or on a blocked surface', () => {
    expect(founderCardAllowed({ surfaceOk: true, embedded: true, search: '' })).toBe(false)
    expect(founderCardAllowed({ surfaceOk: true, embedded: false, search: '?embed=1' })).toBe(false)
    expect(founderCardAllowed({ surfaceOk: true, embedded: false, search: '?model=x&embed=true' })).toBe(false)
    expect(founderCardAllowed({ surfaceOk: false, embedded: false, search: '' })).toBe(false)
  })
})

describe('session / subscribed flags', () => {
  it('claims the shown slot once per session', () => {
    const s = mem()
    expect(claimFounderShown(s)).toBe(true)
    expect(claimFounderShown(s)).toBe(false)
    expect(claimFounderShown(null)).toBe(false)
  })
  it('remembers a stored email', () => {
    const s = mem()
    expect(founderSubscribed(s)).toBe(false)
    markFounderSubscribed(s)
    expect(founderSubscribed(s)).toBe(true)
  })
})
