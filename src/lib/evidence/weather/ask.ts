// The forecast of MET Norway for a place, asked only when somebody presses. By
// its terms: not asked again before the moment that it writes, and its name beside
// what it says. The place goes with two decimals, about 1 km: the weather is the
// same, and it does not say where the building is. Before many people use it, a
// server of ours has to go in the middle. docs/OWN_RESOURCES.md.

import { fetchTimeout } from '../own-net'
import type { World } from '../world'
import { readForecast, type WeatherDay } from './days'

export const CREDIT = 'MET Norway', CREDIT_AT = 'https://www.met.no/en', LICENCE_AT = 'https://creativecommons.org/licenses/by/4.0/'
const HOST = 'https://api.met.no/weatherapi/locationforecast/2.0/complete', KEY = 'ifc:workspace-weather:v1', MOST = 40
export interface Forecast { /** When it was asked, ISO. */ at: string; /** Not asked again before. */ until: string; zone: string; days: WeatherDay[] }
export type NoForecast = 'offline' | 'silent' | 'refused' | 'strange'

export const spotOf = (w: World): string => `${w.lat.toFixed(2)},${w.lon.toFixed(2)}`
const all = (): Record<string, Forecast> => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, Forecast> : {} } catch { return {} } }
/** What was said last of that place, old or not: it says when. */
export function keptForecast(w: World): Forecast | null { const f = all()[spotOf(w)]; return f && Array.isArray(f.days) && Number.isFinite(Date.parse(f.at)) ? f : null }
function keep(k: string, f: Forecast): void {
  const l = Object.entries({ ...all(), [k]: f }).sort(([, a], [, b]) => (a.at < b.at ? 1 : -1)).slice(0, MOST)
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(l))) } catch { /* It is asked again another time. */ }
}
export async function askForecast(w: World, now = Date.now()): Promise<Forecast | NoForecast> {
  const had = keptForecast(w); if (had && Date.parse(had.until) > now) return had
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline'
  const [lat, lon] = spotOf(w).split(',')
  let r: Response; try { r = await fetchTimeout(`${HOST}?lat=${lat}&lon=${lon}`, { credentials: 'omit' }) } catch { return 'silent' }
  if (!r.ok) return r.status === 403 || r.status === 429 ? 'refused' : 'silent'
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, days = readForecast(await r.json().catch(() => null), zone); if (!days?.length) return 'strange'
  // Without a moment of its own, half an hour: never at each press.
  const until = Date.parse(r.headers.get('expires') ?? ''), f: Forecast = { at: new Date(now).toISOString(), until: new Date(Number.isFinite(until) && until > now ? until : now + 1_800_000).toISOString(), zone, days }
  keep(spotOf(w), f); return f
}
