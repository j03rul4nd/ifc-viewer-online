import { describe, expect, it } from 'vitest'
import { olderFor } from './older'
import type { Piece } from './pieces'
import type { BuiltOne } from './said'

const piece = (g: string, ...parts: string[]): Piece => ({ g, ids: [g, ...parts], n: g, c: 'IFCWALL' })
const said = (day: string): BuiltOne => ({ state: 'done', d: 'd', s: 'A', day, row: 'r', at: `${day}T10:00:00Z`, by: 'Marta', g: 'x', since: { day, by: 'Marta' }, told: [] })
const rec = (globalId: string, status: string, date?: string, percent?: number) => ({ modelId: 'm', expressId: 1, globalId, status, ...(date ? { date } : {}), ...(percent !== undefined ? { percent } : {}) })
const NOW = '2026-12-26', AT = Date.parse('2026-12-20T12:00:00')

describe('what the viewer kept of how far each piece is', () => {
  it('comes by state and day, with its percentage, and a piece brings its parts', () => {
    const x = olderFor([{ updatedAt: AT, records: [rec('a', 'done', '2026-12-10'), rec('b', 'done', '2026-12-10'), rec('c', 'in_progress', '2026-12-11', 60)] }], [piece('a', 'a1'), piece('b'), piece('c'), piece('d')], new Map(), NOW)
    expect(x).toEqual({ n: 3, told: [{ state: 'done', day: '2026-12-10', ids: ['a', 'a1', 'b'] }, { state: 'part', day: '2026-12-11', ids: ['c'], note: '60 %' }] })
  })
  it('without a day it is of the day it was kept, and one of tomorrow is not believed', () => {
    expect(olderFor([{ updatedAt: AT, records: [rec('a', 'done'), rec('b', 'done', '2027-01-04')] }], [piece('a'), piece('b')], new Map(), NOW).told).toEqual([{ state: 'done', day: '2026-12-20', ids: ['a'] }])
    expect(olderFor([{ updatedAt: 0, records: [rec('a', 'done')] }], [piece('a')], new Map(), NOW).n).toBe(0)
  })
  it('what somebody said here the same day or later stays, and brought once it is not offered again', () => {
    const kept = [{ updatedAt: AT, records: [rec('a', 'in_progress', '2026-12-10'), rec('b', 'done', '2026-12-10')] }]
    expect(olderFor(kept, [piece('a'), piece('b')], new Map([['a', said('2026-12-10')], ['b', said('2026-12-12')]]), NOW).n).toBe(0)
    expect(olderFor(kept, [piece('a')], new Map([['a', said('2026-12-01')]]), NOW).n).toBe(1)
  })
  it('"not started" is no news of a piece nobody talked about, and it is of one that was done', () => {
    const kept = [{ updatedAt: AT, records: [rec('a', 'not_started', '2026-12-10')] }]
    expect(olderFor(kept, [piece('a')], new Map(), NOW).n).toBe(0)
    expect(olderFor(kept, [piece('a')], new Map([['a', said('2026-12-01')]]), NOW).told[0].state).toBe('none')
  })
  it('the same piece in two files: the last day; what is said of a part is not said of the whole; and rubbish is not read', () => {
    expect(olderFor([{ updatedAt: AT, records: [rec('a', 'done', '2026-12-12')] }, { updatedAt: AT + 1, records: [rec('a', 'in_progress', '2026-12-10')] }], [piece('a')], new Map(), NOW).told).toEqual([{ state: 'done', day: '2026-12-12', ids: ['a'] }])
    expect(olderFor([{ updatedAt: AT, records: [rec('a1', 'done', '2026-12-12'), null, 7, { globalId: 'a' }, rec('a', 'finished')] }], [piece('a', 'a1')], new Map(), NOW).n).toBe(0)
  })
})
