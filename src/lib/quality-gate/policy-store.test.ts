import { describe, it, expect } from 'vitest'
import { loadPolicy, savePolicy, loadWaivers, setWaiver, type KvStore } from './policy-store'

function mem(): KvStore & { m: Map<string, string> } {
  const m = new Map<string, string>()
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }
}

describe('gate policy store', () => {
  it('falls back to the default policy, keyed by package', () => {
    const p = loadPolicy('pkg1', mem())
    expect(p.id).toBe('pkg1')
    expect(p.version).toBe(1)
  })

  it('seeds the score threshold from the package minimum', () => {
    const p = loadPolicy('pkg', mem(), 80)
    expect(p.checks.find((c) => c.kind === 'min_score')).toMatchObject({ min: 80 })
  })

  it('bumps the version only when the policy changes', () => {
    const s = mem()
    const p = loadPolicy('pkg', s)
    expect(savePolicy('pkg', p, s).version).toBe(1)
    const changed = { ...p, checks: p.checks.map((c) => (c.kind === 'min_score' ? { ...c, min: 80 } : c)) }
    expect(savePolicy('pkg', changed, s).version).toBe(2)
    expect(savePolicy('pkg', changed, s).version).toBe(2)
    expect(loadPolicy('pkg', s).version).toBe(2)
  })

  it('refuses an invalid policy and ignores corrupt storage', () => {
    const s = mem()
    const p = loadPolicy('pkg', s)
    expect(savePolicy('pkg', { ...p, checks: [] }, s).checks.length).toBe(p.checks.length)
    s.setItem('ifc-gate-policy:pkg', '{not json')
    expect(loadPolicy('pkg', s).version).toBe(1)
  })

  it('stores waivers per policy and file; empty reason removes', () => {
    const s = mem()
    const w = { checkId: 'score', reason: ' legacy ', by: 'me', at: '2026-12-09' }
    expect(setWaiver('pkg', 'sha1', w, s)).toEqual([{ ...w, reason: 'legacy' }])
    expect(loadWaivers('pkg', 'sha2', s)).toEqual([])
    expect(setWaiver('pkg', 'sha1', { ...w, reason: '' }, s)).toEqual([])
    expect(s.m.size).toBe(0)
  })
})
