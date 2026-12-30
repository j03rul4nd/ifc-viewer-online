import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchMarine, marineAt, marineCells, marineUrl, parseMarineValue, type MarineNow } from './marine-feed'

const NOW = Date.UTC(2026, 11, 30, 10, 20), HOUR = 3_600_000
// As Copernicus answers off Barcelona (2026-12-30, measured).
const answer = (value: number | null) => ({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { lat: 41.3333, lon: 2.25, value, units: 'm s-1' } }] })

/** Where a request points: the inverse of the tile and pixel in it. */
const placeOf = (u: URL) => {
  const g = (k: string) => Number(u.searchParams.get(k)), n = 2 ** g('TILEMATRIX')
  return { lat: 90 - ((g('TILEROW') + (g('J') + 0.5) / 256) / n) * 180, lon: ((g('TILECOL') + (g('I') + 0.5) / 256) / n) * 180 - 180 }
}

describe('marine feed', () => {
  let asked: URL[]
  const serve = (f: (layer: string, at: { lat: number; lon: number }, t: number) => number | null | Error) => {
    vi.stubGlobal('fetch', vi.fn(async (s: string) => {
      const u = new URL(s); asked.push(u)
      const v = f(u.searchParams.get('LAYER')!.split('/').pop()!, placeOf(u), Date.parse(u.searchParams.get('time')!))
      return v instanceof Error ? { ok: false, status: 500 } : { ok: true, status: 200, json: async () => answer(v) }
    }))
  }
  beforeEach(() => { asked = []; localStorage.clear() })
  afterEach(() => { vi.unstubAllGlobals() })

  it('a request lands on the place it was made for, anywhere', () => {
    for (const [lat, lon] of [[41.35, 2.25], [-33.85, 151.25], [51.9, -179.99], [64.1, -21.9]]) {
      const p = placeOf(new URL(marineUrl('east', lat, lon, NOW)))
      expect(p.lat).toBeCloseTo(lat, 2)
      expect(p.lon).toBeCloseTo(lon, 2)
    }
  })
  it('looks around the site, nearest first', () => {
    const rings = marineCells(48.65, -2.01)
    expect(rings.map((r) => r.length)).toEqual([1, 8, 16])
    for (const r of rings) expect(r.map((c) => c.distanceKm)).toEqual(r.map((c) => c.distanceKm).sort((a, b) => a - b))
  })
  it('speed and direction from the two components, waves between two maps', async () => {
    serve((l, _, t) => (l === 'utotal' ? 0.3 : l === 'vtotal' ? -0.4 : l === 'VHM0' ? (t === Date.UTC(2026, 11, 30, 9) ? 1 : 1.6) : -0.6))
    const m = (await fetchMarine(41.35, 2.25, { now: NOW }))!
    expect(m.currentMS[0]).toBeCloseTo(0.5)
    expect(m.currentToDeg[0]).toBeCloseTo(143.13, 1)
    expect(m.waveHsM[0]).toBeCloseTo(1.2)
    expect(m.seaLevelM[0]).toBe(-0.6)
    expect(m.times).toEqual([10, 11, 12].map((h) => Date.UTC(2026, 11, 30, h)))
    // Kept an hour, and still with a value at its end.
    const n = asked.length
    expect(await fetchMarine(41.35, 2.25, { now: NOW + 0.9 * HOUR })).toEqual(m)
    expect(asked).toHaveLength(n)
    expect(marineAt(m, NOW + HOUR)!.currentMS).toBeCloseTo(0.5)
    for (const u of asked) expect(Math.abs(placeOf(u).lat - 41.35)).toBeLessThan(0.05)
  })
  it('a harbour on a land cell takes the nearest sea and says how far', async () => {
    serve((l, at) => (at.lat < 48.7 ? null : l === 'VHM0' ? 0.9 : 0.2))
    const m = (await fetchMarine(48.65, -2.01, { now: NOW }))!
    expect(m.cell.lat).toBeCloseTo(48.75, 2)
    expect(m.cell.distanceKm).toBeGreaterThan(10)
  })
  it('waves from the next cell when the shore’s has none, and the distance is that one’s', async () => {
    serve((l, at) => (l === 'VHM0' ? (at.lat < 41.3 ? 0.7 : null) : 0.1))
    const m = (await fetchMarine(41.35, 2.25, { now: NOW }))!
    expect(m.waveHsM[0]).toBeCloseTo(0.7)
    expect(m.cell.lat).toBeCloseTo(41.33, 1)
    expect(m.cell.distanceKm).toBeGreaterThan(8)
  })
  it('nothing inland; a failure is said, but not for want of waves', async () => {
    serve(() => null)
    expect(await fetchMarine(41.5, 1.5, { now: NOW })).toBeNull()
    expect(asked).toHaveLength(25)
    serve((l) => (l === 'VHM0' || l === 'total_sea_level' ? new Error('down') : 0.1))
    const m = (await fetchMarine(41.35, 2.25, { now: NOW }))!
    expect(Number.isNaN(m.waveHsM[0])).toBe(true)
    localStorage.clear()
    serve(() => new Error('down'))
    await expect(fetchMarine(41.35, 2.25, { now: NOW })).rejects.toThrow('HTTP 500')
    expect(() => parseMarineValue({ error: 'x' })).toThrow()
  })
  it('interpolates as a vector through north and holds within the hours', () => {
    const m: MarineNow = { cell: { lat: 0, lon: 0, distanceKm: 0 }, times: [0, HOUR], currentMS: [1, 1], currentToDeg: [350, 10], waveHsM: [1, 1], seaLevelM: [0, 0], fetchedAt: 0, source: 'copernicus-marine' }
    const mid = marineAt(m, HOUR / 2)!
    expect(mid.currentToDeg < 1 || mid.currentToDeg > 359).toBe(true)
    expect(mid.currentMS).toBeCloseTo(Math.cos((10 * Math.PI) / 180), 2)
    expect(marineAt(m, -1)).toBeNull()
  })
})
