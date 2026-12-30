import { describe, expect, it } from 'vitest'
import { climateUrl, dayLengthHours, parsePowerDaily, parsePowerHourly, skyUrl, sunshineHours } from './power'

const at = (z: number, parameter: Record<string, Record<string, number>>) => ({ geometry: { coordinates: [2.17, 41.39, z] }, properties: { parameter } })

describe('NASA POWER', () => {
  it('sends the rounded place and whole years', () => {
    for (const u of [climateUrl(41.387654, 2.170123, 2016, 2025), skyUrl(41.387654, 2.170123, 2021, 2025)].map((s) => new URL(s))) {
      expect(u.hostname).toBe('power.larc.nasa.gov')
      expect([u.searchParams.get('latitude'), u.searchParams.get('longitude')]).toEqual(['41.39', '2.17'])
      expect(u.searchParams.get('start')).toMatch(/^20\d\d0101$/)
      expect(u.searchParams.get('end')).toBe('20251231')
    }
    expect(new URL(skyUrl(0, 0, 2021, 2025)).searchParams.get('time-standard')).toBe('UTC')
  })

  it('daily: units, the site’s height, and nothing where there is −999', () => {
    const d = parsePowerDaily(at(1000, {
      T2M: { 20250621: 10, 20250622: -999 }, T2M_MAX: { 20250621: 15, 20250622: -999 }, T2M_MIN: { 20250621: 5, 20250622: -999 },
      ALLSKY_SFC_SW_DWN: { 20250621: 8, 20250622: -999 }, TOA_SW_DWN: { 20250621: 11.6, 20250622: 11.6 },
      WS10M_MAX: { 20250621: 5, 20250622: -999 }, WD10M: { 20250621: 270, 20250622: -999 }, PRECTOTCORR: { 20250621: 2, 20250622: -999 },
    }), 41.39, 200)!
    expect(d.time).toEqual(['2025-06-21', '2025-06-22'])
    expect(d.temperature_2m_mean[0]).toBeCloseTo(10 + 800 * 0.0065) // the site is 800 m below its cell
    expect(d.shortwave_radiation_sum[0]).toBeCloseTo(28.8)
    expect(d.wind_speed_10m_max[0]).toBeCloseTo(18)
    expect(d.sunshine_duration[0]! / 3600).toBeGreaterThan(12)
    expect(d.sunshine_duration[0]! / 3600).toBeLessThan(15.2)
    for (const v of [d.temperature_2m_mean, d.temperature_2m_max, d.sunshine_duration, d.shortwave_radiation_sum, d.wind_speed_10m_max, d.precipitation_sum]) expect(v[1]).toBeNull()
  })

  it('sunshine: the length of the day, none under a closed sky, all of it under a clear one', () => {
    expect(dayLengthHours(0, 80)).toBeCloseTo(12, 1)
    expect(dayLengthHours(41.4, 172)).toBeCloseTo(15, 0)
    expect(dayLengthHours(70, 172)).toBeCloseTo(24, 5)
    expect(dayLengthHours(70, 355)).toBeCloseTo(0, 5)
    expect([sunshineHours(2, 10, 12), sunshineHours(5, 10, 12), sunshineHours(8, 10, 12), sunshineHours(0, 0, 0)]).toEqual([0, 6, 12, 0])
  })

  it('hourly: an hour is labelled by its end, and radiation comes whole or not at all', () => {
    const k = ['2025062110', '2025062111', '2025062112', '2025062113']
    const row = (v: number[]) => Object.fromEntries(k.map((h, i) => [h, v[i]]))
    const h = parsePowerHourly(at(100, {
      T2M: row([20, 22, 24, 26]), ALLSKY_SFC_SW_DWN: row([600, 700, 800, 1]), ALLSKY_SFC_SW_DNI: row([500, 60, -999, 1]), ALLSKY_SFC_SW_DIFF: row([100, 200, 300, 1]),
    }), 100)!
    expect(h.time).toEqual(['2025-06-21T10:00', '2025-06-21T11:00', '2025-06-21T12:00', '2025-06-21T13:00'])
    expect(h.shortwave_radiation).toEqual([null, 600, 700, null])
    expect(h.sunshine_duration).toEqual([null, 3600, 1800, null])
    expect(h.temperature_2m).toEqual([20, 21, 23, 25])
  })

  it('no data: null, for the message', () => {
    for (const j of [null, {}, at(0, {}), at(0, { T2M: { 20250101: -999 } })]) expect(parsePowerDaily(j, 0)).toBeNull()
    expect(parsePowerHourly(at(0, { T2M: { 2025010100: 5 }, ALLSKY_SFC_SW_DWN: { 2025010100: -999 } }))).toBeNull()
  })
})
