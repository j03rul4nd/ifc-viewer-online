// ─── weather-sector ───────────────────────────────────────────────────────────
// Base / top weather per Grandvalira sector (PAID, built dark). Provider is
// swappable: the product path requires a configured provider on a paid plan;
// the free Open-Meteo path is only allowed for our own demo scene
// (`scene=grandvalira`) and in dev, because its free tier is non-commercial.

import { planIncludes } from '../../plans/plans'
import type { PlanKey } from '../../plans/types'
import { createOpenMeteoProvider } from './open-meteo'
import type { WeatherProvider, WeatherSample } from './weather-provider'

export interface SkiSector {
  id: string
  name: string
  base: { lat: number; lon: number; elevation: number }
  top: { lat: number; lon: number; elevation: number }
}

/** Approximate base station / top lift arrival per sector (WGS84, m a.s.l.). */
export const GRANDVALIRA_SECTORS: SkiSector[] = [
  { id: 'encamp', name: 'Encamp', base: { lat: 42.5347, lon: 1.5832, elevation: 1300 }, top: { lat: 42.5480, lon: 1.6230, elevation: 2510 } },
  { id: 'canillo', name: 'Canillo', base: { lat: 42.5668, lon: 1.5994, elevation: 1550 }, top: { lat: 42.5530, lon: 1.6300, elevation: 2500 } },
  { id: 'el-tarter', name: 'El Tarter', base: { lat: 42.5790, lon: 1.6500, elevation: 1710 }, top: { lat: 42.5610, lon: 1.6560, elevation: 2560 } },
  { id: 'soldeu', name: 'Soldeu', base: { lat: 42.5770, lon: 1.6670, elevation: 1800 }, top: { lat: 42.5580, lon: 1.6700, elevation: 2560 } },
  { id: 'grau-roig', name: 'Grau Roig', base: { lat: 42.5320, lon: 1.7000, elevation: 2100 }, top: { lat: 42.5180, lon: 1.6880, elevation: 2640 } },
  { id: 'pas-de-la-casa', name: 'Pas de la Casa', base: { lat: 42.5420, lon: 1.7330, elevation: 2050 }, top: { lat: 42.5260, lon: 1.7150, elevation: 2600 } },
]

export interface WeatherAccess {
  plan: PlanKey
  /** Customer-configured provider (commercial key or other source). */
  provider?: WeatherProvider | null
  /** Active `scene` URL param. */
  scene?: string | null
  /** True in a dev build. */
  dev?: boolean
}

export const DEMO_SCENE = 'grandvalira'

/**
 * Pick the provider allowed in this context, or null when the feature is not
 * available. The free Open-Meteo path is for non-commercial use,
 * so never on a site that sells: only in a dev build.
 */
export function resolveWeatherProvider(a: WeatherAccess, fetchImpl?: typeof fetch): WeatherProvider | null {
  if (a.provider && planIncludes(a.plan, 'pro')) return a.provider
  if (a.dev) return createOpenMeteoProvider({ fetchImpl })
  return null
}

export interface SectorWeather {
  sector: SkiSector
  base: WeatherSample[]
  top: WeatherSample[]
}

/** Forecasts are reused for this long within a session. */
export const WEATHER_CACHE_MS = 15 * 60_000
const cache = new Map<string, { at: number; value: Promise<SectorWeather[]> }>()

/** Tests only. */
export function clearSectorWeatherCache(): void { cache.clear() }

/**
 * Base + top forecasts for each sector: ONE batched request when the provider
 * can (Open-Meteo takes coordinate lists), else 2 per sector. Cached 15 min.
 */
export function fetchSectorWeather(
  provider: WeatherProvider,
  sectors: SkiSector[] = GRANDVALIRA_SECTORS,
  hours = 48,
  now = Date.now(),
): Promise<SectorWeather[]> {
  const key = `${provider.id}|${hours}|${sectors.map((s) => s.id).join(',')}`
  const hit = cache.get(key)
  if (hit && now - hit.at < WEATHER_CACHE_MS) return hit.value
  const value = loadSectorWeather(provider, sectors, hours)
  cache.set(key, { at: now, value })
  value.catch(() => { if (cache.get(key)?.value === value) cache.delete(key) })
  return value
}

async function loadSectorWeather(provider: WeatherProvider, sectors: SkiSector[], hours: number): Promise<SectorWeather[]> {
  if (provider.forecastMany) {
    const qs = sectors.flatMap((s) => [s.base, s.top])
    const r = await provider.forecastMany(qs, hours)
    return sectors.map((sector, i) => ({ sector, base: r[2 * i] ?? [], top: r[2 * i + 1] ?? [] }))
  }
  return Promise.all(sectors.map(async (sector) => {
    const [base, top] = await Promise.all([provider.forecast(sector.base, hours), provider.forecast(sector.top, hours)])
    return { sector, base, top }
  }))
}
