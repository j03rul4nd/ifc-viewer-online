// ─── ski-wind-grid ────────────────────────────────────────────────────────────
// The hourly wind grid over the Grandvalira resort, behind a provider
// abstraction:
//   • Open-Meteo free tier: ONE batched request for a 12×10 grid (non-commercial,
//     so only our own demo scene `?scene=grandvalira` and dev may use it; the
//     rule is the same as weather-sector.ts).
//   • Our ski server (Pro, outside the demo): GET {VITE_SKI_SERVER_URL}/ski/wx/grid
//     answering {times[], lats[], lons[], elev?[], levels{name:{u[],v[],speed[],gust[]}}}.
// Grids are cached in memory for the session (15 min per provider).
//
// Layout: every level array is flat, index = (t * lats.length + j) * lons.length + i,
// lats ascending (south → north), lons ascending (west → east). Speeds in km/h,
// u = eastward and v = northward components (km/h).

import { planIncludes } from '../plans/plans'
import type { PlanKey } from '../plans/types'
import { DEMO_SCENE } from '../layers/connectors/weather-sector'

export type WindLevelName = '10m' | '80m' | '120m' | '850hPa' | '700hPa'
export const WIND_LEVELS: WindLevelName[] = ['10m', '80m', '120m', '850hPa', '700hPa']

export interface WindLevel {
  u: Float32Array
  v: Float32Array
  speed: Float32Array
  gust: Float32Array
}

export interface WindGrid {
  /** Hour stamps, epoch ms ascending. */
  times: number[]
  lats: number[]
  lons: number[]
  /** Reference ground elevation of each grid node (m a.s.l., j*nx+i); the 10 m wind sits 10 m above it. */
  elev: Float32Array | null
  levels: Partial<Record<WindLevelName, WindLevel>>
  attribution: string
}

export interface WindGridProvider {
  id: string
  attribution: string
  load(): Promise<WindGrid>
}

/** Resort bounding box (WGS84). */
export const GRANDVALIRA_WIND_BBOX = { west: 1.55, east: 1.80, south: 42.48, north: 42.60 }
export const WIND_GRID_NX = 12
export const WIND_GRID_NY = 10
/** History and forecast the timeline spans (ski-time.ts uses the same numbers). */
export const WIND_PAST_HOURS = 48
export const WIND_FORECAST_HOURS = 72

export function gridAxes(bbox = GRANDVALIRA_WIND_BBOX, nx = WIND_GRID_NX, ny = WIND_GRID_NY): { lats: number[]; lons: number[] } {
  const lons = Array.from({ length: nx }, (_, i) => bbox.west + (bbox.east - bbox.west) * (i / (nx - 1)))
  const lats = Array.from({ length: ny }, (_, j) => bbox.south + (bbox.north - bbox.south) * (j / (ny - 1)))
  return { lats, lons }
}

/** Meteorological direction (where the wind comes FROM, degrees) → u/v (where it goes). */
export function windComponents(speed: number, fromDeg: number): { u: number; v: number } {
  const r = (fromDeg * Math.PI) / 180
  return { u: -speed * Math.sin(r), v: -speed * Math.cos(r) }
}

// ── Open-Meteo ────────────────────────────────────────────────────────────────

export const OPEN_METEO_WIND_URL = 'https://api.open-meteo.com/v1/forecast'
/** Open-Meteo variable stems per level; 10 m also has gusts. */
const OM_VARS: Record<WindLevelName, string> = {
  '10m': '10m', '80m': '80m', '120m': '120m', '850hPa': '850hPa', '700hPa': '700hPa',
}

export function openMeteoWindUrl(bbox = GRANDVALIRA_WIND_BBOX, nx = WIND_GRID_NX, ny = WIND_GRID_NY, base = OPEN_METEO_WIND_URL): string {
  const { lats, lons } = gridAxes(bbox, nx, ny)
  const la: string[] = []; const lo: string[] = []
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { la.push(lats[j].toFixed(4)); lo.push(lons[i].toFixed(4)) }
  const hourly = ['wind_gusts_10m']
  for (const l of WIND_LEVELS) hourly.push(`wind_speed_${OM_VARS[l]}`, `wind_direction_${OM_VARS[l]}`)
  const p = new URLSearchParams({
    latitude: la.join(','),
    longitude: lo.join(','),
    hourly: hourly.join(','),
    // best_match picks AROME HD (1.3 km) for the 10 m wind over Andorra and
    // fills 80/120 m and the pressure levels from ICON / ECMWF (T-390).
    models: 'best_match',
    wind_speed_unit: 'kmh',
    timezone: 'UTC',
    past_days: String(Math.ceil(WIND_PAST_HOURS / 24)),
    forecast_days: String(Math.ceil(WIND_FORECAST_HOURS / 24) + 1),
  })
  return `${base}?${p.toString()}`
}

const finite = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null)
const isoMs = (t: unknown): number => Date.parse(String(t).endsWith('Z') || /[+-]\d\d:?\d\d$/.test(String(t)) ? String(t) : `${String(t)}Z`)

/** Parse the batched answer (one entry per grid node, row by row south → north). */
export function parseOpenMeteoWind(json: unknown, lats: number[], lons: number[]): WindGrid {
  const list = (Array.isArray(json) ? json : [json]) as Array<{ elevation?: unknown; hourly?: Record<string, unknown[]> }>
  const nx = lons.length; const ny = lats.length
  if (list.length !== nx * ny) throw new Error(`open-meteo wind: ${list.length} points, expected ${nx * ny}`)
  const times = (list[0]?.hourly?.time ?? []).map(isoMs).filter(Number.isFinite)
  const nt = times.length
  if (!nt) throw new Error('open-meteo wind: no hourly data')
  const elev = new Float32Array(nx * ny)
  const levels: Partial<Record<WindLevelName, WindLevel>> = {}
  for (const name of WIND_LEVELS) {
    const lv: WindLevel = { u: new Float32Array(nt * nx * ny), v: new Float32Array(nt * nx * ny), speed: new Float32Array(nt * nx * ny), gust: new Float32Array(nt * nx * ny) }
    let any = false
    for (let k = 0; k < nx * ny; k++) {
      const h = list[k]?.hourly ?? {}
      const sp = h[`wind_speed_${OM_VARS[name]}`]; const dir = h[`wind_direction_${OM_VARS[name]}`]
      const gu = name === '10m' ? h.wind_gusts_10m : null
      let last = { u: 0, v: 0, s: 0, g: 0 }
      for (let t = 0; t < nt; t++) {
        const s = finite(sp?.[t]); const d = finite(dir?.[t])
        const idx = t * nx * ny + k
        if (s !== null && d !== null) {
          const c = windComponents(s, d)
          const g = finite(gu?.[t]) ?? s
          last = { u: c.u, v: c.v, s, g: Math.max(g, s) }
          any = true
        }
        // A missing hour holds the previous value (models end at different hours).
        lv.u[idx] = last.u; lv.v[idx] = last.v; lv.speed[idx] = last.s; lv.gust[idx] = last.g
      }
    }
    if (any) levels[name] = lv
  }
  for (let k = 0; k < nx * ny; k++) elev[k] = finite(list[k]?.elevation) ?? 0
  return { times, lats, lons, elev, levels, attribution: 'Weather data by Open-Meteo.com (CC BY 4.0)' }
}

export function createOpenMeteoWindProvider(fetchImpl?: typeof fetch): WindGridProvider {
  const attribution = 'Weather data by Open-Meteo.com (CC BY 4.0)'
  return {
    id: 'open-meteo-wind', attribution,
    async load() {
      const { lats, lons } = gridAxes()
      const res = await (fetchImpl ?? fetch)(openMeteoWindUrl())
      if (!res.ok) throw new Error(`open-meteo wind: HTTP ${res.status}`)
      return parseOpenMeteoWind(await res.json(), lats, lons)
    },
  }
}

// ── Our ski server (Pro) ─────────────────────────────────────────────────────

/** Validate and pack the server's grid JSON. */
export function parseServerWind(json: unknown): WindGrid {
  const o = (json ?? {}) as Record<string, unknown>
  const times = Array.isArray(o.times) ? o.times.map((t) => (typeof t === 'number' ? t : isoMs(t))) : []
  const lats = Array.isArray(o.lats) ? o.lats.map(Number) : []
  const lons = Array.isArray(o.lons) ? o.lons.map(Number) : []
  const n = times.length * lats.length * lons.length
  if (!n || ![...times, ...lats, ...lons].every(Number.isFinite)) throw new Error('ski wind grid: bad axes')
  const levels: Partial<Record<WindLevelName, WindLevel>> = {}
  const src = (o.levels ?? {}) as Record<string, Record<string, unknown>>
  for (const name of WIND_LEVELS) {
    const l = src[name]
    if (!l) continue
    const arr = (k: string): Float32Array | null => (Array.isArray(l[k]) && (l[k] as unknown[]).length === n ? Float32Array.from(l[k] as number[], (x) => (Number.isFinite(x) ? x : 0)) : null)
    const u = arr('u'); const v = arr('v')
    if (!u || !v) continue
    const speed = arr('speed') ?? Float32Array.from(u, (x, i) => Math.hypot(x, v[i]))
    const gust = arr('gust') ?? Float32Array.from(speed)
    levels[name] = { u, v, speed, gust }
  }
  if (!Object.keys(levels).length) throw new Error('ski wind grid: no levels')
  const elev = Array.isArray(o.elev) && o.elev.length === lats.length * lons.length ? Float32Array.from(o.elev as number[]) : null
  return { times, lats, lons, elev, levels, attribution: typeof o.attribution === 'string' ? o.attribution : 'Wind: ski server' }
}

export function createServerWindProvider(baseUrl: string, fetchImpl?: typeof fetch): WindGridProvider {
  const url = `${baseUrl.replace(/\/+$/, '')}/ski/wx/grid`
  return {
    id: `ski-server:${url}`, attribution: 'Wind: ski server',
    async load() {
      const res = await (fetchImpl ?? fetch)(url)
      if (!res.ok) throw new Error(`ski wind grid: HTTP ${res.status}`)
      return parseServerWind(await res.json())
    },
  }
}

export interface WindAccess {
  plan: PlanKey
  scene?: string | null
  dev?: boolean
  /** VITE_SKI_SERVER_URL */
  serverUrl?: string | null
}

/** The paid server for Pro users; the free Open-Meteo path only in our demo scene or dev; else null. */
export function resolveWindProvider(a: WindAccess, fetchImpl?: typeof fetch): WindGridProvider | null {
  if (a.serverUrl && planIncludes(a.plan, 'pro') && a.scene !== DEMO_SCENE) return createServerWindProvider(a.serverUrl, fetchImpl)
  if (a.dev || a.scene === DEMO_SCENE) return createOpenMeteoWindProvider(fetchImpl)
  return null
}

export const WIND_CACHE_MS = 15 * 60_000
const cache = new Map<string, { at: number; value: Promise<WindGrid> }>()

/** Tests only. */
export function clearWindCache(): void { cache.clear() }

/** One load per provider per 15 min in this session; failures are not cached. */
export function loadWindGrid(p: WindGridProvider, now = Date.now()): Promise<WindGrid> {
  const hit = cache.get(p.id)
  if (hit && now - hit.at < WIND_CACHE_MS) return hit.value
  const value = p.load()
  cache.set(p.id, { at: now, value })
  value.catch(() => { if (cache.get(p.id)?.value === value) cache.delete(p.id) })
  return value
}
