import { describe, expect, it } from 'vitest'
import { climbOf, floorUp } from './heights'
import { groundBetween } from './frame'
import { chainsOf, validOn } from './revisions'
import type { Over } from './types'

const P = (...alts: Array<number | null>): Array<{ id: string; alt: number | null }> => alts.map((alt, i) => ({ id: `p${i}`, alt }))
describe('a visit on two floors', () => {
  it('a clean step says which ones were higher, and to which floor', () => {
    const c = climbOf(P(181.2, 184.3, 181.4, 181.1, 184.1, null))!
    expect(c.up.sort()).toEqual(['p1', 'p4']); expect(c.metres).toBeCloseTo(3, 0)
    expect(floorUp([{ key: 'a', z: 0 }, { key: 'b', z: 3.1 }, { key: 'c', z: 6 }], 'a', c.metres)?.key).toBe('b')
  })
  it('noise, one photo alone, or a slope say nothing', () => { expect([P(180, 183, 186, 189), P(181, 181.2, 181.1, 185), P(181, 181.5, 182), P(null, null)].map(climbOf)).toEqual([null, null, null, null]) })
  it('two floors at that height: neither', () => { expect(floorUp([{ key: 'a', z: 0 }, { key: 'b', z: 3 }, { key: 'c', z: 3.4 }], 'a', 3)).toBeNull() })
})
describe('far away', () => {
  it('is measured around the Earth and not on the plan', () => {
    expect(groundBetween({ lat: 41.8757, lon: -87.6244 }, { lat: 41.3874, lon: 2.1686 }) / 1000).toBeCloseTo(7082, -2)
    expect(groundBetween({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeCloseTo(111_195, -2)
  })
})
describe('a plan of which nobody said since when it counts', () => {
  const over = (id: string, at: string, more: Partial<Over> = {}): Over => ({ id, proof: id, name: id, page: 1, pairs: [], storey: 's', d: '', opacity: 1, on: true, at: `${at}T10:00:00Z`, by: '', doc: 'a', ...more })
  it('the revision that comes after it is the newer one, though its date is before today', () => {
    const chain = chainsOf([over('a', '2026-12-24'), over('b', '2026-12-24', { at: '2026-12-24T10:05:00Z', since: '2026-12-17' })])[0]
    expect(chain.map((o) => o.id)).toEqual(['a', 'b'])
    // On the 9th the one of the 17th could not be there: the other, and it is a doubt.
    expect(['2026-12-09', '2026-12-17', '2026-12-24'].map((d) => { const v = validOn(chain, d); return [v.o.id, v.doubt, v.who.id] })).toEqual([['a', 'undated', 'a'], ['b', null, 'b'], ['b', null, 'b']])
  })
  it('the ones with a date go by it, whatever the order they came in', () => {
    expect(chainsOf([over('c', '2026-12-20', { since: '2026-12-20' }), over('n', '2026-12-21'), over('b', '2026-12-22', { since: '2026-12-01' })])[0].map((o) => o.id)).toEqual(['b', 'n', 'c'])
  })
})
