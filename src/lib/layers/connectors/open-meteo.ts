// ─── open-meteo ───────────────────────────────────────────────────────────────
// Open-Meteo forecast provider. The FREE endpoint is non-commercial: it is only
// used for our own demo scene and in dev (see weather-sector.ts). The product
// path uses the commercial endpoint with a customer-configured API key.
// Data: CC-BY 4.0, attribution "Weather data by Open-Meteo.com".

import type { WeatherProvider, WeatherQuery, WeatherSample } from './weather-provider'

export const OPEN_METEO_FREE_URL = 'https://api.open-meteo.com/v1/forecast'
export const OPEN_METEO_COMMERCIAL_URL = 'https://customer-api.open-meteo.com/v1/forecast'
const HOURLY = 'snow_depth,snowfall,freezing_level_height,wind_speed_80m,temperature_2m'

export interface OpenMeteoOptions {
  /** Commercial API key; when set the customer endpoint is used. */
  apiKey?: string
  /** Override the endpoint (tests, self-hosted). */
  baseUrl?: string
  fetchImpl?: typeof fetch
}

export function openMeteoUrl(q: WeatherQuery, hours: number, opts: OpenMeteoOptions = {}): string {
  const base = opts.baseUrl ?? (opts.apiKey ? OPEN_METEO_COMMERCIAL_URL : OPEN_METEO_FREE_URL)
  const p = new URLSearchParams({
    latitude: q.lat.toFixed(4),
    longitude: q.lon.toFixed(4),
    elevation: String(Math.round(q.elevation)),
    hourly: HOURLY,
    wind_speed_unit: 'kmh',
    timezone: 'UTC',
    forecast_hours: String(hours),
  })
  if (opts.apiKey) p.set('apikey', opts.apiKey)
  return `${base}?${p.toString()}`
}

function num(arr: unknown, i: number): number | null {
  if (!Array.isArray(arr)) return null
  const v = arr[i]
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** Parse an Open-Meteo hourly response into samples. */
export function parseOpenMeteo(json: unknown): WeatherSample[] {
  const h = (json as { hourly?: Record<string, unknown> } | null)?.hourly
  if (!h || !Array.isArray(h.time)) return []
  return (h.time as unknown[]).map((t, i) => ({
    time: String(t).endsWith('Z') ? String(t) : `${String(t)}Z`,
    snowDepthM: num(h.snow_depth, i),
    snowfallCm: num(h.snowfall, i),
    freezingLevelM: num(h.freezing_level_height, i),
    windKmh: num(h.wind_speed_80m, i),
    temperatureC: num(h.temperature_2m, i),
  }))
}

export function createOpenMeteoProvider(opts: OpenMeteoOptions = {}): WeatherProvider {
  return {
    id: opts.apiKey ? 'open-meteo-commercial' : 'open-meteo',
    attribution: 'Weather data by Open-Meteo.com (CC BY 4.0)',
    async forecast(q, hours = 48) {
      const f = opts.fetchImpl ?? fetch
      const res = await f(openMeteoUrl(q, hours, opts))
      if (!res.ok) throw new Error(`open-meteo: HTTP ${res.status}`)
      return parseOpenMeteo(await res.json())
    },
  }
}
