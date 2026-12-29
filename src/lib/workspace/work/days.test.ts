import { describe, expect, it } from 'vitest'
import { daysOf } from './days'
import type { Entry } from './work-all'

const e = (due: string): Entry => ({ key: due, due }) as unknown as Entry
describe('the days of one person', () => {
  it('are this week and the next, from Monday, without the weekends that have nothing', () => {
    const l = daysOf([e('2026-12-30'), e('2026-12-30'), e('2027-01-02'), e('2027-01-08'), e('2027-01-11'), e('2026-12-28'), e('')], '2026-12-29')
    expect(l.map((d) => d.day)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'])
    expect(l.filter((d) => d.list.length).map((d) => [d.day, d.list.length, d.week])).toEqual([['2026-12-30', 2, 0], ['2027-01-02', 1, 0], ['2027-01-08', 1, 1]])
  })
  it('on a Sunday they are the two weeks that come, and if it has something, its own too', () => {
    expect(daysOf([e('2026-12-29')], '2026-12-27').map((d) => d.day)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'])
    const l = daysOf([e('2026-12-27')], '2026-12-27'); expect(l.filter((d) => d.week === 0)).toHaveLength(6); expect(l).toHaveLength(11); expect(l.find((d) => d.day === '2026-12-27')!.list).toHaveLength(1)
  })
})
