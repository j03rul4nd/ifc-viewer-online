import { describe, expect, it, beforeEach } from 'vitest'
import {
  axisBracket, rateExposure, rateGust, sampleLevel, terrainSpeedFactor, timeBracket, verticalBlend, windAt, windColor,
  WIND_EXPOSURE_THRESHOLDS, type WindVec,
} from './ski-wind'
import {
  clearWindCache, gridAxes, loadWindGrid, openMeteoWindUrl, parseOpenMeteoWind, parseServerWind, resolveWindProvider, windComponents,
  type WindGrid, type WindLevel,
} from './ski-wind-grid'

const H = 3_600_000

/** 2×2 grid, 2 hours; speed = value function of (t, i, j). */
function grid(f: (t: number, i: number, j: number) => number, levels: string[] = ['10m']): WindGrid {
  const lv = (): WindLevel => {
    const n = 2 * 2 * 2
    const L = { u: new Float32Array(n), v: new Float32Array(n), speed: new Float32Array(n), gust: new Float32Array(n) }
    for (let t = 0; t < 2; t++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const k = (t * 2 + j) * 2 + i; const s = f(t, i, j)
      L.u[k] = s; L.v[k] = 0; L.speed[k] = s; L.gust[k] = s * 1.5
    }
    return L
  }
  return { times: [0, H], lats: [42, 43], lons: [1, 2], elev: null, levels: Object.fromEntries(levels.map((l) => [l, lv()])), attribution: 'x' }
}

const vec = (speed: number, gust = speed): WindVec => ({ u: speed, v: 0, speed, gust })

describe('interpolation', () => {
  it('brackets time and axes, clamped', () => {
    expect(timeBracket([0, 10, 20], 15)).toEqual({ i0: 1, i1: 2, f: 0.5 })
    expect(timeBracket([0, 10], -5)).toEqual({ i0: 0, i1: 0, f: 0 })
    expect(timeBracket([0, 10], 50)).toEqual({ i0: 1, i1: 1, f: 0 })
    expect(axisBracket([0, 1, 2], 1.25)).toEqual({ i0: 1, i1: 2, f: 0.25 })
  })
  it('is bilinear in space', () => {
    const g = grid((_t, i, j) => i * 10 + j * 20)
    expect(sampleLevel(g, '10m', 1.5, 42.5, 0)!.speed).toBeCloseTo(15)
    expect(sampleLevel(g, '10m', 2, 43, 0)!.speed).toBeCloseTo(30)
    expect(sampleLevel(g, '10m', 1.25, 42, 0)!.speed).toBeCloseTo(2.5)
  })
  it('is linear in time', () => {
    const g = grid((t) => (t ? 40 : 20))
    expect(sampleLevel(g, '10m', 1.3, 42.7, H / 4)!.speed).toBeCloseTo(25)
    expect(sampleLevel(g, '10m', 1.3, 42.7, H / 4)!.gust).toBeCloseTo(37.5)
    expect(sampleLevel(g, '80m', 1, 42, 0)).toBeNull()
  })
})

describe('vertical blend', () => {
  const lv = { '10m': vec(10, 20), '80m': vec(20), '120m': vec(24), '850hPa': vec(40), '700hPa': vec(80) }
  it('follows the near-ground levels above the model ground', () => {
    expect(verticalBlend(1010, 1000, lv)!.speed).toBeCloseTo(10)
    expect(verticalBlend(1045, 1000, lv)!.speed).toBeCloseTo(15)
    expect(verticalBlend(1100, 1000, lv)!.speed).toBeCloseTo(22)
  })
  it('blends into 850 / 700 hPa by altitude and clamps above', () => {
    expect(verticalBlend(2250, 1000, lv)!.speed).toBeCloseTo(60)
    expect(verticalBlend(3500, 1000, lv)!.speed).toBeCloseTo(80)
    // Peak terrain: higher altitude = more wind.
    expect(verticalBlend(2700, 1000, lv)!.speed).toBeGreaterThan(verticalBlend(1900, 1000, lv)!.speed)
  })
  it('drops pressure levels inside the mountain', () => {
    // Model ground 1600 m: 850 hPa (1500 m) is below it and ignored.
    expect(verticalBlend(1720, 1600, lv)!.speed).toBeCloseTo(24)
    expect(verticalBlend(2360, 1600, lv)!.speed).toBeCloseTo(24 + (80 - 24) * ((2360 - 1720) / (3000 - 1720)))
  })
  it('carries the 10 m gust factor', () => {
    expect(verticalBlend(2250, 1000, lv)!.gust).toBeCloseTo(120)
  })
  it('windAt combines space, time and height', () => {
    const g = grid(() => 30, ['10m', '700hPa'])
    expect(windAt(g, 1.5, 42.5, 0, 1010, 1000)!.speed).toBeCloseTo(30)
  })
})

describe('terrain effect', () => {
  it('speeds up ridges and shelters lee and forest', () => {
    const flat = terrainSpeedFactor({ relHeightM: 0, downwindSlope: 0 })
    expect(flat).toBe(1)
    expect(terrainSpeedFactor({ relHeightM: 300, downwindSlope: 0 })).toBeCloseTo(1.35)
    expect(terrainSpeedFactor({ relHeightM: -300, downwindSlope: 0 })).toBeCloseTo(0.65)
    expect(terrainSpeedFactor({ relHeightM: 0, downwindSlope: -0.5 })).toBeCloseTo(0.6)
    expect(terrainSpeedFactor({ relHeightM: 0, downwindSlope: 0, forest: 1 })).toBeCloseTo(0.5)
    expect(terrainSpeedFactor({ relHeightM: -1000, downwindSlope: -5, forest: 1 })).toBe(0.3)
  })
})

describe('exposure rating', () => {
  it('rates by gust thresholds per kind', () => {
    expect(rateGust(30, 'lift')).toBe('good')
    expect(rateGust(WIND_EXPOSURE_THRESHOLDS.lift.moderateGust, 'lift')).toBe('moderate')
    expect(rateGust(70, 'lift')).toBe('poor')
    expect(rateGust(70, 'run')).toBe('moderate')
  })
  it('uses the worse of the top gust and the line p90', () => {
    expect(rateExposure('lift', 70, [10, 20])).toEqual({ rating: 'poor', gustKmh: 70 })
    const line = [10, 10, 10, 10, 10, 10, 10, 10, 10, 50]
    expect(rateExposure('lift', 20, line).rating).toBe('moderate')
    // One noisy sample in a long line does not decide.
    expect(rateExposure('lift', 20, [...Array(30).fill(10), 90]).rating).toBe('good')
  })
  it('colour scale runs calm → gusty', () => {
    const calm = windColor(0); const gusty = windColor(100)
    expect(calm.b).toBeGreaterThan(calm.r)
    expect(gusty.r).toBeGreaterThan(gusty.b)
  })
})

describe('grid providers', () => {
  beforeEach(() => clearWindCache())
  it('converts meteorological direction to u/v', () => {
    const n = windComponents(10, 0) // from the north → blows south
    expect(n.u).toBeCloseTo(0); expect(n.v).toBeCloseTo(-10)
    const w = windComponents(10, 270) // from the west → blows east
    expect(w.u).toBeCloseTo(10)
  })
  it('builds one batched URL for the 12×10 grid', () => {
    const u = new URL(openMeteoWindUrl())
    expect(u.searchParams.get('latitude')!.split(',')).toHaveLength(120)
    expect(u.searchParams.get('hourly')).toContain('wind_speed_850hPa')
    expect(u.searchParams.get('hourly')).toContain('wind_gusts_10m')
    expect(u.searchParams.get('past_days')).toBe('2')
  })
  it('parses the batched answer', () => {
    const { lats, lons } = gridAxes(undefined, 2, 2)
    const pt = (s: number) => ({ elevation: 2000, hourly: { time: ['2026-12-05T00:00', '2026-12-05T01:00'], wind_speed_10m: [s, s], wind_direction_10m: [270, 270], wind_gusts_10m: [s * 2, null] } })
    const g = parseOpenMeteoWind([pt(10), pt(20), pt(30), pt(40)], lats, lons)
    expect(g.times[1] - g.times[0]).toBe(H)
    expect(g.levels['10m']!.u[3]).toBeCloseTo(40)
    expect(g.levels['10m']!.gust[0]).toBe(20)
    expect(g.levels['10m']!.gust[4]).toBe(10) // missing gust → speed
    expect(g.levels['850hPa']).toBeUndefined()
    expect(g.elev![0]).toBe(2000)
    expect(() => parseOpenMeteoWind([pt(1)], lats, lons)).toThrow()
  })
  it('parses the server grid and rejects bad axes', () => {
    const g = parseServerWind({ times: ['2026-12-05T00:00Z'], lats: [42], lons: [1, 2], levels: { '10m': { u: [3, 0], v: [4, 1] } } })
    expect(g.levels['10m']!.speed[0]).toBeCloseTo(5)
    expect(() => parseServerWind({ times: [], lats: [], lons: [] })).toThrow()
  })
  it('free path only in the demo scene / dev; server for Pro', () => {
    expect(resolveWindProvider({ plan: 'free', scene: 'grandvalira', dev: true })!.id).toBe('open-meteo-wind')
    expect(resolveWindProvider({ plan: 'free', scene: 'grandvalira' })).toBeNull()
    expect(resolveWindProvider({ plan: 'free', scene: null })).toBeNull()
    expect(resolveWindProvider({ plan: 'free', scene: null, serverUrl: 'http://x' })).toBeNull()
    expect(resolveWindProvider({ plan: 'pro', scene: null, serverUrl: 'http://x/' })!.id).toBe('ski-server:http://x/ski/wx/grid')
  })
  it('caches a load per session', async () => {
    let calls = 0
    const p = { id: 't', attribution: '', load: async () => { calls++; return grid(() => 1) } }
    await loadWindGrid(p); await loadWindGrid(p)
    expect(calls).toBe(1)
  })
})
