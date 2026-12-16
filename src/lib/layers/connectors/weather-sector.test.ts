import { describe, expect, it, vi } from 'vitest'
import { createOpenMeteoProvider, openMeteoUrl, parseOpenMeteo } from './open-meteo'
import { clearSectorWeatherCache, fetchSectorWeather, GRANDVALIRA_SECTORS, resolveWeatherProvider, WEATHER_CACHE_MS } from './weather-sector'
import type { WeatherProvider } from './weather-provider'

const body = {
  hourly: {
    time: ['2026-12-04T00:00', '2026-12-04T01:00'],
    snow_depth: [0.42, 0.45],
    snowfall: [0.7, null],
    freezing_level_height: [1650, 1700],
    wind_speed_80m: [22.5, 30],
    temperature_2m: [-4.1, -4.5],
  },
}

describe('open-meteo', () => {
  it('builds free and commercial URLs', () => {
    const q = { lat: 42.5432, lon: 1.7333, elevation: 2400 }
    const free = openMeteoUrl(q, 24)
    expect(free).toContain('api.open-meteo.com')
    expect(free).toContain('elevation=2400')
    expect(free).toContain('freezing_level_height')
    expect(free).not.toContain('apikey')
    expect(openMeteoUrl(q, 24, { apiKey: 'k' })).toMatch(/customer-api\.open-meteo\.com.*apikey=k/)
  })
  it('parses hourly samples', () => {
    const s = parseOpenMeteo(body)
    expect(s).toHaveLength(2)
    expect(s[0]).toEqual({ time: '2026-12-04T00:00Z', snowDepthM: 0.42, snowfallCm: 0.7, freezingLevelM: 1650, windKmh: 22.5, temperatureC: -4.1 })
    expect(s[1].snowfallCm).toBeNull()
    expect(parseOpenMeteo(null)).toEqual([])
  })
  it('fetches via mocked fetch', async () => {
    const f = vi.fn(async () => new Response(JSON.stringify(body)))
    const p = createOpenMeteoProvider({ fetchImpl: f as unknown as typeof fetch })
    expect((await p.forecast({ lat: 1, lon: 2, elevation: 3 })).length).toBe(2)
    const bad = createOpenMeteoProvider({ fetchImpl: (async () => new Response('x', { status: 429 })) as unknown as typeof fetch })
    await expect(bad.forecast({ lat: 1, lon: 2, elevation: 3 })).rejects.toThrow('429')
  })
})

describe('weather-sector', () => {
  it('lists six sectors with top above base', () => {
    expect(GRANDVALIRA_SECTORS.map((s) => s.id)).toEqual(['encamp', 'canillo', 'el-tarter', 'soldeu', 'grau-roig', 'pas-de-la-casa'])
    for (const s of GRANDVALIRA_SECTORS) expect(s.top.elevation).toBeGreaterThan(s.base.elevation)
  })
  it('gates the free path to the demo scene and dev', () => {
    const custom: WeatherProvider = { id: 'custom', attribution: 'x', forecast: async () => [] }
    expect(resolveWeatherProvider({ plan: 'free' })).toBeNull()
    expect(resolveWeatherProvider({ plan: 'pro' })).toBeNull()
    expect(resolveWeatherProvider({ plan: 'free', provider: custom })).toBeNull()
    expect(resolveWeatherProvider({ plan: 'pro', provider: custom })?.id).toBe('custom')
    expect(resolveWeatherProvider({ plan: 'free', scene: 'grandvalira' })?.id).toBe('open-meteo')
    expect(resolveWeatherProvider({ plan: 'free', dev: true })?.id).toBe('open-meteo')
    expect(resolveWeatherProvider({ plan: 'free', scene: 'other' })).toBeNull()
  })
  it('fetches base and top per sector', async () => {
    const forecast = vi.fn(async () => parseOpenMeteo(body))
    const r = await fetchSectorWeather({ id: 'm', attribution: '', forecast }, GRANDVALIRA_SECTORS.slice(0, 2), 12)
    expect(r).toHaveLength(2)
    expect(forecast).toHaveBeenCalledTimes(4)
    expect(forecast).toHaveBeenCalledWith(GRANDVALIRA_SECTORS[0].top, 12)
    expect(r[1].top[0].snowDepthM).toBe(0.42)
  })
})

describe('batched sector weather', () => {
  it('sends all 12 points in ONE Open-Meteo request and caches it for 15 min', async () => {
    clearSectorWeatherCache()
    const f = vi.fn(async (url: string) => {
      const n = new URL(url).searchParams.get('latitude')!.split(',').length
      return new Response(JSON.stringify(Array.from({ length: n }, () => body)), { status: 200 })
    })
    const p = createOpenMeteoProvider({ fetchImpl: f as unknown as typeof fetch })
    const t0 = 1_000_000
    const r = await fetchSectorWeather(p, GRANDVALIRA_SECTORS, 24, t0)
    expect(f).toHaveBeenCalledTimes(1)
    expect(new URL(f.mock.calls[0][0]).searchParams.get('elevation')!.split(',')).toHaveLength(12)
    expect(r).toHaveLength(6)
    expect(r[5].top[0].snowDepthM).toBe(0.42)
    await fetchSectorWeather(p, GRANDVALIRA_SECTORS, 24, t0 + 14 * 60_000)
    expect(f).toHaveBeenCalledTimes(1)
    await fetchSectorWeather(p, GRANDVALIRA_SECTORS, 24, t0 + WEATHER_CACHE_MS + 1)
    expect(f).toHaveBeenCalledTimes(2)
  })
})
