// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { askForecast, keptForecast } from './ask'
import { limitIn, overOf, readForecast, type WeatherDay } from './days'

// A made-up week, with the sums done by hand and written beside it. In January
// Madrid is one hour ahead of the server's clock: 23:00Z is already the next day.
const units = { air_temperature: 'celsius', precipitation_amount: 'mm', wind_speed: 'm/s', wind_speed_of_gust: 'm/s' }
type Now = { c: number; w: number; g?: number }
const hour = (time: string, n: Now, mm?: number, more: object = {}): object => ({ time, data: { instant: { details: { air_temperature: n.c, wind_speed: n.w, ...(n.g === undefined ? {} : { wind_speed_of_gust: n.g }) } }, ...(mm === undefined ? {} : { next_1_hours: { details: { precipitation_amount: mm } } }), ...more } })
const six = (mm: number, min: number, max: number): object => ({ next_6_hours: { details: { precipitation_amount: mm, air_temperature_min: min, air_temperature_max: max } } })
const H = (h: number): string => String(h).padStart(2, '0')
const WEEK = { properties: { meta: { units }, timeseries: [
  // Mon 4 Jan, from 21:00 to midnight in Madrid: three hours, 0.5 + 0.2 + 1 = 1.7 mm.
  hour('2027-01-04T20:00:00Z', { c: 8, w: 2 }, 0.5, six(99, -40, 60)), hour('2027-01-04T21:00:00Z', { c: 7, w: 5 }, 0.2), hour('2027-01-04T22:00:00Z', { c: 6.5, w: 3 }, 1),
  // Tue 5: 24 hours, 0.5 mm in each of the first four = 2; the wind 10 m/s = 36 km/h, the gust 20 = 72; from -1.5 to 9.
  ...Array.from({ length: 24 }, (_, i) => { const t = new Date(Date.UTC(2027, 0, 4, 23 + i)).toISOString(); return hour(t, { c: i === 6 ? -1.5 : i === 14 ? 9 : 4, w: i === 9 ? 10 : 4, g: i === 9 ? 20 : 6 }, i < 4 ? 0.5 : 0) }),
  // Wed 6, in sixes: 00 to 06 of the server is 01 to 07 there. 0 + 3 + 6 = 9 mm, and the last, from 19 to 01, has five of its hours in Wednesday: + 1 = 10.
  hour('2027-01-06T00:00:00Z', { c: 2, w: 4 }, undefined, six(0, 0.5, 3)), hour('2027-01-06T06:00:00Z', { c: 3, w: 8 }, undefined, six(3, 1, 7)), hour('2027-01-06T12:00:00Z', { c: 7, w: 9 }, undefined, six(6, 5, 8.5)), hour('2027-01-06T18:00:00Z', { c: 5, w: 6 }, undefined, six(1, 2, 5)),
  // Thu 7: only one stretch, in part. And the last moment, that says nothing of what comes.
  hour('2027-01-07T00:00:00Z', { c: 1, w: 3 }, undefined, six(2, -3, 1)), hour('2027-01-07T06:00:00Z', { c: 0, w: 25 }),
] } }
const TRUTH: WeatherDay[] = [
  { day: '2027-01-04', rain: 1.7, wind: 18, gust: null, low: 6.5, high: 8, hours: 3, rough: false },
  { day: '2027-01-05', rain: 2, wind: 36, gust: 72, low: -1.5, high: 9, hours: 24, rough: false },
  { day: '2027-01-06', rain: 10, wind: 32, gust: null, low: 0.5, high: 8.5, hours: 24, rough: true },
  { day: '2027-01-07', rain: 2, wind: 90, gust: null, low: -3, high: 1, hours: 6, rough: true },
]

describe('a made-up week', () => {
  it('each day has its rain, its wind and its cold, by the clock of the place', () => { expect(readForecast(WEEK, 'Europe/Madrid')).toEqual(TRUTH) })
  it('another clock, other days: the same rain in all', () => {
    const l = readForecast(WEEK, 'UTC')!; expect(l[0]).toMatchObject({ day: '2027-01-04', hours: 4, rain: 2.2 }); expect(l.reduce((n, w) => n + w.rain!, 0)).toBeCloseTo(15.7, 9)
  })
  it('what is not said stays empty, and what is not a forecast is not read', () => {
    expect(readForecast({ properties: { timeseries: [hour('2027-01-04T10:00:00Z', { c: 1, w: 1 }), { time: 'x' }] } }, 'UTC')).toEqual([])
    for (const x of [null, {}, { properties: { timeseries: {} } }, { properties: { meta: { units: { ...units, wind_speed: 'knots' } }, timeseries: [] } }]) expect(readForecast(x, 'UTC')).toBeNull()
    expect(readForecast({ properties: { timeseries: [{ time: '2027-01-04T10:00:00Z', data: { instant: { details: { wind_speed: 'fast' } }, next_1_hours: { details: { precipitation_amount: 1 } } } }] } }, 'UTC')).toEqual([{ day: '2027-01-04', rain: 1, wind: null, gust: null, low: null, high: null, hours: 1, rough: false }])
  })
  it('what goes over is only what somebody wrote; just on it is not over', () => {
    const [, tue, wed] = TRUTH; expect(overOf(tue, {})).toEqual([]); expect(overOf(tue, { wind: 72, rain: 2, low: -1.5 })).toEqual([]); expect(overOf(tue, { wind: 50, rain: 1, low: 0 })).toEqual(['rain', 'wind', 'low']); expect(overOf(wed, { wind: 50 })).toEqual([])
  })
  it('it is compared as it is shown: 0.1 and 0.2 are not more than 0.3', () => {
    const [w] = readForecast({ properties: { timeseries: [hour('2027-01-04T10:00:00Z', { c: 1, w: 13.9 }, 0.1), hour('2027-01-04T11:00:00Z', { c: 1, w: 1 }, 0.2)] } }, 'UTC')!; expect(w).toMatchObject({ rain: 0.3, wind: 50 }); expect(overOf(w, { rain: 0.3, wind: 50 })).toEqual([])
  })
  it('a limit is written with a comma or a point, and what is not a number is not taken', () => {
    expect([limitIn('rain', ' 2,5 '), limitIn('wind', '45'), limitIn('low', '-3'), limitIn('low', '\u22123')]).toEqual([2.5, 45, -3, -3]); for (const [k, x] of [['rain', '-1'], ['wind', '1e9'], ['wind', 'mucho'], ['low', '-90'], ['rain', '']] as const) expect(limitIn(k, x), x).toBeNull()
  })
})

describe('asking for it', () => {
  const at = { lat: 41.123456789, lon: 2.1 }, now = Date.parse('2027-01-04T20:10:00Z'), asked: string[] = []; let answer: () => Response
  const ok = (expires?: string): Response => new Response(JSON.stringify(WEEK), { status: 200, headers: expires ? { expires } : {} })
  beforeEach(() => { localStorage.clear(); asked.length = 0; answer = () => ok('Mon, 04 Jan 2027 20:45:00 GMT'); vi.stubGlobal('fetch', async (u: string) => { asked.push(u); return answer() }) })
  afterEach(() => vi.unstubAllGlobals())
  it('the place goes with two decimals, and it is not asked again before what it says', async () => {
    const f = await askForecast(at, now); expect(asked).toEqual(['https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=41.12&lon=2.10']); expect(typeof f === 'object' && f.days.length).toBeGreaterThan(2)
    await askForecast(at, now + 34 * 60_000); expect(asked).toHaveLength(1); await askForecast(at, now + 36 * 60_000); expect(asked).toHaveLength(2)
  })
  it('without a moment of its own it waits half an hour', async () => { answer = () => ok(); await askForecast(at, now); await askForecast(at, now + 29 * 60_000); expect(asked).toHaveLength(1); await askForecast(at, now + 31 * 60_000); expect(asked).toHaveLength(2) })
  it('when it does not answer, what it said before is still there and says when it was', async () => {
    await askForecast(at, now); answer = () => new Response('', { status: 503 }); expect(await askForecast(at, now + 7_200_000)).toBe('silent'); expect(keptForecast(at)?.at).toBe('2027-01-04T20:10:00.000Z')
    answer = () => new Response('', { status: 429 }); expect(await askForecast(at, now + 7_200_000)).toBe('refused'); answer = () => new Response('<html>'); expect(await askForecast(at, now + 7_200_000)).toBe('strange'); expect(keptForecast(at)?.days.length).toBeGreaterThan(2)
  })
})
