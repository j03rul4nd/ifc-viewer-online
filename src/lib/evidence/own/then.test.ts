// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { ownProvider, type OwnGround } from '../own-ground'
import { asThen, datedOf } from './then'
import { asTime, daysOf, lastBy, momentsOn, readTimes, shortTimes } from './times'

// Counted by hand on a calendar.
const on = (text: string, day: string): string | null => { const n = lastBy(readTimes(text)!, day); return n === null ? null : asTime(n) }
describe('what a map had on a day', () => {
  it('of that day the nearest to noon; without any, the last one before; before it begins, nothing', () => {
    expect(on('2026-03-01/2026-12-27/P1D', '2026-07-14')).toBe('2026-07-14T00:00:00Z'); expect(on('2026-03-01/2026-12-27/P1D', '2027-02-01')).toBe('2026-12-27T00:00:00Z'); expect(on('2026-03-01/2026-12-27/P1D', '2026-02-28')).toBeNull()
    expect(on('2026-12-27T00:00:00Z/2026-12-27T18:00:00Z/PT1H', '2026-12-27')).toBe('2026-12-27T12:00:00Z'); expect(on('2026-12-27T00:00:00Z/2026-12-27T18:00:00Z/PT1H', '2026-12-28')).toBe('2026-12-27T18:00:00Z')
    expect(on('2018,2021,2024-06-10', '2023-01-01')).toBe('2021-01-01T00:00:00Z'); expect(on('2026-01-01/2026-12-31/P1W', '2026-01-14')).toBe('2026-01-08T00:00:00Z')
  })
  it('months and years are the ones of the calendar, not of thirty days', () => {
    expect(on('2026-01-01/2026-12-01/P1M', '2026-06-20')).toBe('2026-06-01T00:00:00Z'); expect(on('2026-01-01/2026-12-01/P3M', '2026-06-20')).toBe('2026-04-01T00:00:00Z'); expect(on('2019-07-01/2025-07-01/P1Y', '2026-02-02')).toBe('2025-07-01T00:00:00Z'); expect(on('2019-07-01/2025-07-01/P1Y', '2022-06-30')).toBe('2021-07-01T00:00:00Z')
    expect(daysOf(readTimes('2026-01-01/2026-12-01/P3M')!)).toEqual(['2026-01-01', '2026-04-01', '2026-07-01', '2026-10-01'])
    // Thirty days are thirty days.
    expect(on('2026-01-01/2026-12-31/P30D', '2026-03-05')).toBe('2026-03-02T00:00:00Z'); expect(momentsOn(readTimes('2026-01-01/2026-12-31/P30D')!, '2026-03-01')).toEqual([])
  })
  it('an endless list keeps its last days, whole', () => {
    const all = Array.from({ length: 6000 }, (_, i) => new Date(Date.UTC(2000, 0, 1 + i)).toISOString().slice(0, 10)), s = shortTimes(all.join(', ')); expect(s.length).toBeLessThanOrEqual(60_000); expect(s.endsWith(all[5999])).toBe(true); expect(s.split(',').every((x) => /^\d{4}-\d\d-\d\d$/.test(x))).toBe(true); expect(shortTimes(' 2020 , 2021\n')).toBe('2020,2021')
  })
})

describe('the maps of a project', () => {
  const g = (id: string, o: Partial<OwnGround> = {}): OwnGround => ({ id, name: id, url: 'https://maps.test/wms?key={key}&LAYERS=a&BBOX={bbox-epsg-3857}', attribution: '', maxZoom: 19, side: 512, at: '', by: '', ...o }), T = '2026-03-01/2026-12-27/P1D'
  beforeEach(() => { localStorage.clear(); localStorage.setItem('ifc-ws-map-keys', JSON.stringify({ [g('x').url]: ['secret-1'] })) })
  it('only the ones that are drawn have a day', () => {
    const l = [g('over', { times: T }), g('off', { times: T }), g('ground', { times: T }), g('plain'), g('aside', { times: T })], beside = new Map([['over', { over: true }], ['off', { over: true, on: false }]])
    expect(datedOf(l, beside, 'ground').map((x) => x.id)).toEqual(['over', 'ground'])
  })
  it('it is asked for with its key and its day, and without a day as always', () => {
    const l = [g('a', { times: T }), g('b')], d = datedOf(l, new Map([['a', { over: true }]]), 'b'); expect(asThen(l, d, '')).toBe(l)
    const [a, b] = asThen(l, d, '2026-07-14'); expect(ownProvider(a)!.urlTemplate).toBe('https://maps.test/wms?key=secret-1&LAYERS=a&BBOX={bbox-epsg-3857}&TIME=2026-07-14T00:00:00Z'); expect(ownProvider(a)!.id).not.toBe('a'); expect(b).toBe(l[1]); expect(ownProvider(l[0])!.urlTemplate).not.toContain('TIME')
    expect(asThen(l, d, '2026-01-01').map((x) => x.id)).toEqual(['b'])
  })
})
