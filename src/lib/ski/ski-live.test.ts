import { afterEach, describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { gridHeightAt } from './ski-ground'
import { fitSnowScale, scaledDepth, SNOW_SCALE_MAX_CM, snowRgb } from './ski-snow'
import { snowCellRgba } from './ski-snow-layer'
import { nearestFrameIndex, radarForTime, RADAR_STALE_MS, type RadarFrame } from './ski-radar'
import { HOUR_MS, NOW_SLACK_MS, timePhase } from './ski-time'
import { SkiLiveSource } from './ski-live-source'
import { SkiWindLayer, WIND_AGL_M, type WindGeo } from './ski-wind'
import type { WindGrid, WindLevel } from './ski-wind-grid'
import { sampleAt } from '../../components/ski/SkiConditionsPanel'

describe('timeline phase', () => {
  const now = Date.UTC(2026, 11, 5, 12)
  it('splits now / past / forecast with a slack', () => {
    expect(timePhase(now, now)).toBe('now')
    expect(timePhase(now + NOW_SLACK_MS, now)).toBe('now')
    expect(timePhase(now - 24 * HOUR_MS, now)).toBe('past')
    expect(timePhase(now + 30 * HOUR_MS, now)).toBe('forecast')
    expect(timePhase(now + 30 * HOUR_MS, now, true)).toBe('now')
  })
})

describe('radar on the timeline', () => {
  const t0 = Date.UTC(2026, 11, 5, 10)
  const frames: RadarFrame[] = [0, 10, 20, 30].map((m) => ({ time: new Date(t0 + m * 60_000), kind: 'tile', url: `u${m}` }))
  it('picks the nearest frame on either side', () => {
    expect(nearestFrameIndex(frames, new Date(t0 + 14 * 60_000))).toBe(1)
    expect(nearestFrameIndex(frames, new Date(t0 + 16 * 60_000))).toBe(2)
    expect(nearestFrameIndex([], new Date(t0))).toBe(-1)
  })
  it('hides on forecast hours and flags a far frame', () => {
    expect(radarForTime(frames, t0 + 30 * HOUR_MS, 'forecast')).toEqual({ hidden: 'forecast' })
    expect(radarForTime([], t0, 'now')).toEqual({ hidden: 'none' })
    expect(radarForTime(frames, t0 + 5 * 60_000, 'now')).toMatchObject({ index: 0, stale: false })
    const past = radarForTime(frames, t0 - 24 * HOUR_MS, 'past')
    expect(past).toMatchObject({ index: 0, stale: true })
    expect((past as { gapMs: number }).gapMs).toBeGreaterThan(RADAR_STALE_MS)
  })
})

describe('snow scale fitted to model data', () => {
  const profile = [{ elevM: 1300, depthCm: 4 }, { elevM: 2100, depthCm: 22 }, { elevM: 2900, depthCm: 48 }]
  it('fits the range of the profile', () => {
    const f = fitSnowScale(profile)!
    expect(f.minCm).toBeLessThanOrEqual(4)
    expect(f.maxCm).toBeGreaterThanOrEqual(48)
    expect(f.maxCm).toBeLessThan(100)
    expect(fitSnowScale([])).toBeNull()
    expect(fitSnowScale(null)).toBeNull()
    const flat = fitSnowScale([{ elevM: 2000, depthCm: 30 }])!
    expect(flat.maxCm - flat.minCm).toBeGreaterThanOrEqual(20)
  })
  it('maps the fitted range onto the full colour scale', () => {
    const f = { minCm: 0, maxCm: 50 }
    expect(scaledDepth(0, f)).toBe(0)
    expect(scaledDepth(50, f)).toBe(SNOW_SCALE_MAX_CM)
    expect(scaledDepth(25, f)).toBe(SNOW_SCALE_MAX_CM / 2)
    expect(scaledDepth(80, null)).toBe(80)
  })
  it('a thin model no longer paints the whole area one colour', () => {
    const fit = fitSnowScale(profile)
    const base = { mode: 'depth' as const, station: null, profile, fresh24hCm: 0 }
    const lowFixed = snowCellRgba(1300, null, base); const highFixed = snowCellRgba(2900, null, base)
    const lowFit = snowCellRgba(1300, null, { ...base, fit }); const highFit = snowCellRgba(2900, null, { ...base, fit })
    const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
    expect(dist(lowFit, highFit)).toBeGreaterThan(dist(lowFixed, highFixed) * 1.2)
    expect(highFit.slice(0, 3)).toEqual(snowRgb(scaledDepth(48, fit)))
  })
})

describe('drape height lookup', () => {
  // 2×2 cells, x 0..200, z 0..100, y = x + z.
  const cols = 2; const rows = 2
  const pos: number[] = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const x = i * 100; const z = j * 50; pos.push(x, x + z, z) }
  it('interpolates inside and is null outside', () => {
    expect(gridHeightAt(pos, cols, rows, 50, 25)).toBeCloseTo(75)
    expect(gridHeightAt(pos, cols, rows, 200, 100)).toBeCloseTo(300)
    expect(gridHeightAt(pos, cols, rows, 250, 25)).toBeNull()
    expect(gridHeightAt(pos, cols, rows, -1, 25)).toBeNull()
  })
})

describe('wind ribbons on the drawn surface', () => {
  function windGrid(): WindGrid {
    const n = 2 * 2 * 2
    const L: WindLevel = { u: new Float32Array(n).fill(5), v: new Float32Array(n), speed: new Float32Array(n).fill(5), gust: new Float32Array(n).fill(8) }
    const now = Date.now()
    return { times: [now - HOUR_MS, now + HOUR_MS], lats: [42, 42.1], lons: [1, 1.1], elev: null, levels: { '10m': L }, attribution: 'x' }
  }
  const geo: WindGeo = {
    groundAtWorld: () => 1000,
    sceneOfLatLon: (lat, lon) => new THREE.Vector3((lon - 1) * 80_000, 0, -(lat - 42) * 110_000),
    geoOfScenePoint: (p) => ({ lon: 1 + p.x / 80_000, lat: 42 - p.z / 110_000, elevationM: 2000 + (p.y - 1000) }),
  }
  afterEach(() => vi.restoreAllMocks())

  it('floats WIND_AGL_M above the drape, not 55 m above the coarse ground', () => {
    vi.spyOn(globalThis, 'requestAnimationFrame').mockReturnValue(0)
    const host = { scene: new THREE.Scene(), requestRender: () => {} }
    const w = new SkiWindLayer(geo, host, windGrid(), { capScale: 0.1, groundLiftM: 3, surfaceAt: () => 1040 })
    expect(w.build()).toBe(true)
    const trail = (w as unknown as { trail: Float32Array }).trail
    expect(trail[1]).toBeCloseTo(1040 + WIND_AGL_M, 3)
    expect(WIND_AGL_M).toBeGreaterThanOrEqual(8)
    expect(WIND_AGL_M).toBeLessThanOrEqual(15)
    // Finer terrain under the drape: refreshHeights re-reads it.
    ;(w as unknown as { opts: { surfaceAt: () => number } }).opts.surfaceAt = () => 1100
    w.refreshHeights()
    ;(w as unknown as { respawn(p: number, i: boolean): void }).respawn(0, true)
    expect(trail[1]).toBeCloseTo(1100 + WIND_AGL_M, 3)
    w.dispose()
  })
})

describe('live source on the timeline', () => {
  const okJson = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as unknown as Response

  it('demo: scrubbing reuses one fixture and one model fetch', async () => {
    const hourly = { time: Array.from({ length: 96 }, (_, i) => new Date(Date.now() - 48 * HOUR_MS + i * HOUR_MS).toISOString().slice(0, 16)), snow_depth: Array(96).fill(0.3), snowfall: Array(96).fill(0) }
    const f = vi.fn(async (url: string) => (String(url).includes('open-meteo') ? okJson([{ elevation: 2000, hourly }]) : okJson({ resortId: 'grandvalira', updatedAt: '2026-12-04T08:00:00Z', lifts: [], runs: [] })))
    const s = new SkiLiveSource({ mode: 'demo', openMeteo: true, fetchImpl: f as unknown as typeof fetch })
    for (const h of [-24, -10, 0, 20]) {
      const t = new Date(Date.now() + h * HOUR_MS)
      await s.status(t)
      const snow = await s.snow(t)
      expect(snow.data.profile?.[0]?.depthCm).toBeCloseTo(30)
    }
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('demo on the live site: no snow model, and nothing asked to Open-Meteo', async () => {
    const f = vi.fn()
    const r = await new SkiLiveSource({ mode: 'demo', openMeteo: false, fetchImpl: f as unknown as typeof fetch }).snow()
    expect(r.data.profile).toBeUndefined()
    expect(f).not.toHaveBeenCalled()
  })

  it('server: a past hour reads the stored status history', async () => {
    const f = vi.fn(async (_url: string) => okJson({ items: [{ resortId: 'grandvalira', updatedAt: '2026-12-04T08:00:00Z', lifts: [], runs: [] }] }))
    const s = new SkiLiveSource({ mode: 'server', serverUrl: 'https://x.test', fetchImpl: f as unknown as typeof fetch })
    const r = await s.status(new Date(Date.now() - 24 * HOUR_MS))
    expect(String(f.mock.calls[0][0])).toContain('/ski/live/status/history?from=')
    expect(r.snapshot).toBe(true)
  })
})

describe('sector samples', () => {
  const xs = [{ time: '2026-12-05T10:00:00Z', temperatureC: -3 }, { time: '2026-12-05T11:00:00Z', temperatureC: -2 }] as never
  it('takes the nearest sample but not one hours away', () => {
    expect(sampleAt(xs, Date.parse('2026-12-05T10:40:00Z'))).toMatchObject({ temperatureC: -2 })
    expect(sampleAt(xs, Date.parse('2026-12-04T10:00:00Z'))).toBeNull()
  })
})

describe('radar loop and tab visibility', () => {
  it('stops the interval while hidden, resumes when visible, clears on dispose', async () => {
    const { SkiRadarLayer } = await import('./ski-radar')
    const l = new SkiRadarLayer({ scene: new THREE.Scene(), requestRender: () => {} })
    const priv = l as unknown as { frames: RadarFrame[]; timer: unknown }
    priv.frames = [0, 1].map((m) => ({ time: new Date(m * 600_000), kind: 'tile', url: `u${m}` }))
    const setHidden = (h: boolean) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    l.play(100)
    expect(priv.timer).not.toBeNull()
    setHidden(true)
    expect(priv.timer).toBeNull()
    expect(l.playing).toBe(true)
    setHidden(false)
    expect(priv.timer).not.toBeNull()
    l.dispose()
    expect(priv.timer).toBeNull()
    setHidden(false)
    expect(priv.timer).toBeNull()
  })
})
