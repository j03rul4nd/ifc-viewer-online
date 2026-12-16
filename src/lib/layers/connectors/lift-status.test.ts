import { describe, expect, it, vi } from 'vitest'
import { fetchLiftStatus, matchStatusToOsm, nameSimilarity, normaliseLiftStatus, normaliseName, normaliseState } from './lift-status'

describe('lift-status', () => {
  it('maps Catalan/English labels to states', () => {
    expect(normaliseState('Obert')).toBe('open')
    expect(normaliseState('Parcialment obert')).toBe('open')
    expect(normaliseState('Habilitat')).toBe('open')
    expect(normaliseState('Tancat')).toBe('closed')
    expect(normaliseState('hold')).toBe('hold')
    expect(normaliseState('scheduled')).toBe('scheduled')
    expect(normaliseState(undefined)).toBe('closed')
  })
  it('normalises a loose payload', () => {
    const s = normaliseLiftStatus({ updated: '2026-12-01T08:00:00Z', facilities: [{ name: 'TSD Llosada', state: 'Obert', ref: '12' }, { foo: 1 }], slopes: [{ name: 'Avet', open: false }] }, 'grandvalira')
    expect(s.resortId).toBe('grandvalira')
    expect(s.updatedAt).toBe('2026-12-01T08:00:00.000Z')
    expect(s.lifts).toHaveLength(1)
    expect(s.lifts[0]).toMatchObject({ name: 'TSD Llosada', status: 'open', osmRef: '12' })
    expect(s.runs[0].status).toBe('closed')
    expect(() => normaliseLiftStatus(null)).toThrow()
  })
  it('normalises Catalan names', () => {
    expect(normaliseName("TSD Coll d'Enradort")).toBe('coll enradort')
    expect(normaliseName('Telecadira Pic de Cubil')).toBe('pic cubil')
    expect(normaliseName('Col·lell')).toBe('collell')
    expect(nameSimilarity('Soldeu - Espiolets', 'TC Soldeu Espiolets')).toBe(1)
  })
  it('matches by ref then fuzzy name, each feature once', () => {
    const feats = [
      { id: 1, properties: { name: 'Telecabina Soldeu', ref: 'S1' } },
      { id: 2, properties: { name: 'TSD Llosada' } },
      { id: 3, properties: { name: 'Cubil' } },
    ]
    const m = matchStatusToOsm([
      { id: 'a', name: 'whatever', osmRef: 's1', status: 'open' },
      { id: 'b', name: 'Telesella Llossada', status: 'hold' },
      { id: 'c', name: 'Unknown lift', status: 'closed' },
    ], feats)
    expect(m.map((x) => [x.entry.id, x.featureId, x.by])).toEqual([['a', 1, 'ref'], ['b', 2, 'name']])
  })
  it('refuses free plans and fetches for pro', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ lifts: [{ name: 'X', status: 'open' }] })))
    await expect(fetchLiftStatus({ resortId: 'r', feedUrl: 'https://x' }, 'free', f as unknown as typeof fetch)).rejects.toThrow()
    expect(f).not.toHaveBeenCalled()
    const s = await fetchLiftStatus({ resortId: 'r', feedUrl: 'https://x' }, 'pro', f as unknown as typeof fetch)
    expect(s.lifts[0].status).toBe('open')
  })
})
