import { describe, expect, it } from 'vitest'
import { asOf, daysHere, partAt, seenAt } from './days'
import { FLIGHTS } from './own.truth'
import type { Cut } from './said'

const one = (id: 'nov' | 'dec') => { const f = FLIGHTS[id], [x, y] = f.at, [w, h] = f.size; return { id, day: f.day, on: true, cut: null as Cut | null, hole: f.hole as readonly number[] | null, seat: { a: { x: w, y: 0 }, d: { x: 0, y: -h }, o: { x, y: y + h }, twist: 0 } } }
const solid = (f: ReturnType<typeof one>, u: number, v: number): boolean => { const x = f.seat.o.x + u * 60, y = f.seat.o.y - v * 40, h = f.hole; return !h || x < h[0] || x > h[2] || y < h[1] || y > h[3] }
describe('the ground day by day', () => {
  it('at the twelve points it is the one that was written by hand, with all of them and on 10 Nov, in whatever order they came', () => {
    for (const l of [[one('nov'), one('dec')], [one('dec'), one('nov')]]) for (const [x, y, last, then] of FLIGHTS.points) {
      expect(seenAt(asOf(l, '2026-12-31'), { x, y }, solid)?.id ?? '', `${x},${y}`).toBe(last)
      expect(seenAt(asOf(l, '2026-11-10'), { x, y }, solid)?.id ?? '', `${x},${y} on 10 Nov`).toBe(then)
    }
  })
  it('a drawing with no day keeps its place, over or under the flights', () => {
    const d = (id: string, day = '') => ({ id, day, on: true }), ids = (l: Array<{ id: string }>): string => l.map((x) => x.id).join('')
    expect(ids(asOf([d('c', '2026-12-01'), d('P'), d('a', '2026-10-01'), d('b', '2026-11-01'), d('Q')], '2026-12-01'))).toBe('aPbcQ')
    expect(ids(asOf([d('c', '2026-12-01'), d('P'), d('a', '2026-10-01'), d('b', '2026-11-01'), d('Q')], '2026-10-15'))).toBe('PaQ')
  })
  it('there is something to choose with two days, not with one, and what is hidden does not count', () => {
    const d = (day: string, on = true) => ({ day, on })
    expect(daysHere([d('2026-12-01'), d('2026-11-03'), d('2026-12-01'), d('')])).toEqual(['2026-11-03', '2026-12-01']); expect(daysHere([d('2026-12-01'), d('')])).toEqual([]); expect(daysHere([d('2026-12-01'), d('2026-11-03', false)])).toEqual([])
  })
  it('a turned one, and what was cut from it is not there', () => {
    const s = { a: { x: 0, y: 10 }, d: { x: 20, y: 0 }, o: { x: 5, y: 5 }, twist: 0 }
    const at = partAt(s, { x: 15, y: 10 }, null)!; expect(at[0]).toBeCloseTo(0.5); expect(at[1]).toBeCloseTo(0.5); expect(partAt(s, { x: 15, y: 10 }, [0.6, 0, 0, 0])).toBeNull(); expect(partAt(s, { x: 26, y: 10 }, null)).toBeNull()
  })
})
