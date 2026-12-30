import { describe, expect, it } from 'vitest'
import { opensAt, range, scaleFor, sideOf } from './scale'

const T = '2026-12-27', b = (from: string, to = from) => ({ from, to })
describe('the timeline', () => {
  it('looks as close as the open work lets it', () => {
    expect(scaleFor([], T, 900, false)).toBe('month'); expect(scaleFor([b('2026-12-29', '2027-01-08')], T, 900, false)).toBe('week'); expect(scaleFor([b('2027-01-15'), b('2027-02-20')], T, 900, false)).toBe('month'); expect(scaleFor([b('2027-01-15'), b('2027-02-20')], T, 260, true)).toBe('quarter'); expect(scaleFor([b('2030-01-15')], T, 900, false)).toBe('quarter'); expect(scaleFor([b('2016-10-02'), b('2026-12-29')], T, 900, false)).toBe('week')
  })
  it('begins on a Monday, holds the days that things have to end, and is not endless', () => {
    const r = range([b('2026-12-20', '2027-01-15')], ['2027-06-01'], T); expect(new Date(`${r.from}T00:00:00Z`).getUTCDay()).toBe(1); expect(r.from <= '2026-12-13').toBe(true); expect(r.days).toBeGreaterThan(170); expect(range([b('2019-01-01', '2035-01-01')], [], T).days).toBe(540)
  })
  it('opens on something: today if there is work in sight, and if not the nearest', () => {
    expect(opensAt([b('2026-12-29')], T, 40)).toBe('2026-12-24'); expect(opensAt([b('2026-12-22')], T, 40)).toBe('2026-12-17'); expect(opensAt([], T, 40)).toBe('2026-12-24')
    // What Joel saw: two days in January and February, and a stretch with nothing.
    const at = opensAt([b('2027-03-15'), b('2027-04-20')], T, 40); expect(at).toBe('2027-03-09'); expect(opensAt([b('2026-09-01')], T, 40)).toBe('2026-08-08')
  })
  it('says on which side a bar is when it is not seen', () => { expect([sideOf(0, 20, [100, 500]), sideOf(90, 60, [100, 500]), sideOf(600, 20, [100, 500])]).toEqual([-1, 0, 1]) })
})
