import { describe, expect, it } from 'vitest'
import { proConversionLive } from '../plans/conversion-limits'
import { openNow, opensAt, opensLater } from './opens-at'
import { isBillingEnabled } from './pro-reserve'

const AT = '2027-01-01T00:00:00+01:00', T = Date.UTC(2026, 11, 31, 23)

describe('a switch that may be a moment', () => {
  it('is off until then and on from then', () => {
    expect(opensAt(AT)).toBe(T)
    expect([openNow(AT, T - 1), openNow(AT, T), openNow(AT, T + 9e9)]).toEqual([false, true, true])
    expect([opensLater(AT, T - 1), opensLater(AT, T)]).toEqual([true, false])
  })
  it('without an hour or a zone, or not a date, it never opens', () => {
    for (const v of ['2020-01-01', '2020-01-01T00:00:00', '2020-13-45T00:00:00Z', 'soon', '', undefined, null, 'false', '0']) {
      expect(openNow(v, T), String(v)).toBe(false)
      expect(opensLater(v, T), String(v)).toBe(false)
    }
  })
  it('still takes true and 1', () => {
    for (const v of ['true', ' TRUE ', '1']) expect(openNow(v, 0)).toBe(true)
  })
  it('payments and the conversion of heavy files follow it together', () => {
    for (const [v, on] of [['2999-01-01T00:00:00Z', false], ['2020-01-01T00:00:00Z', true]] as const) {
      expect(isBillingEnabled({ VITE_BILLING_ENABLED: v })).toBe(on)
      expect(proConversionLive({ VITE_BILLING_ENABLED: v })).toBe(on)
    }
  })
})
