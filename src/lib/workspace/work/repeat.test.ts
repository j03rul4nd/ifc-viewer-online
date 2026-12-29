import { describe, expect, it } from 'vitest'
import { nextTurn } from './repeat'

describe('the next one of what comes back', () => {
  it('a week later, on the same day of the week, and never one that is already past', () => {
    expect(nextTurn('2026-12-28', 'week', '2026-12-28')).toBe('2027-01-04'); expect(nextTurn('2026-12-28', 'week', '2026-12-26')).toBe('2027-01-04')
    expect(nextTurn('2026-12-07', 'week', '2026-12-28')).toBe('2027-01-04'); expect(nextTurn('2026-12-07', 'week', '2026-12-27')).toBe('2026-12-28')
    expect(nextTurn('2026-12-28', '2weeks', '2026-12-28')).toBe('2027-01-11'); expect(nextTurn('2026-12-07', '2weeks', '2026-12-28')).toBe('2027-01-04')
  })
  it('of every day: from friday to monday, unless it was one of a weekend', () => {
    expect(nextTurn('2027-01-01', 'day', '2027-01-01')).toBe('2027-01-04'); expect(nextTurn('2026-12-28', 'day', '2026-12-28')).toBe('2026-12-29'); expect(nextTurn('2027-01-02', 'day', '2027-01-02')).toBe('2027-01-03')
  })
  it('of every month: the same day, or the last one of a short month', () => {
    expect(nextTurn('2026-12-15', 'month', '2026-12-15')).toBe('2027-01-15'); expect(nextTurn('2027-01-31', 'month', '2027-01-30')).toBe('2027-02-28')
  })
  it('without a day it counts from today', () => { expect(nextTurn('', 'week', '2026-12-28')).toBe('2027-01-04') })
})
