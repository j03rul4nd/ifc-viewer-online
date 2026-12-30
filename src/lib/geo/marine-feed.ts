// ─── marine-feed ──────────────────────────────────────────────────────────────
// The sea as it is RIGHT NOW off the site: surface current (speed and the way
// it flows, tide included), waves and sea level, from the global models of the
// E.U. Copernicus Marine Service, read point by point from its public map
// service (WMTS GetFeatureInfo): no account, no key, CORS-enabled, free for any
// use with its credit, so the browser asks for it directly and nothing goes
// through a server of ours.
//
// The request carries only a place rounded to the model's grid (~8 km) and is
// made after the map's consent, like the climate of the solar analysis. Answers
// are cached on the device for an hour per rounded place.
//
// A cell on land has no value, and a harbour is often one: the cells around it
// are asked next, two rings (~20 km), and the nearest with sea is kept. Its
// distance is kept and shown: a value for the open water off the coast, not for
// the inside of a dock. Inland (a river, a lake) there is none and the feed
// says so.
import { gatedFetch } from './net-gate'

export interface MarineNow {
  /** Where the model's value is from, and how far that is from the site, km. */
  cell: { lat: number; lon: number; distanceKm: number }
  /** UTC epoch ms, one an hour. */
  times: number[]
  /** Surface current speed, m/s (NaN where missing). */
  currentMS: number[]
  /** Direction the current flows TOWARDS, degrees from north. */
  currentToDeg: number[]
  /** Significant wave height, m. */
  waveHsM: number[]
  /** Sea surface height above mean sea level, m (tide + surge + the model's mean dynamic topography). */
  seaLevelM: number[]
  /** When it was fetched, epoch ms. */
  fetchedAt: number
  source: 'copernicus-marine'
}

const HOUR = 60 * 60_000
const TTL_MS = HOUR
const KEY = (lat: number, lon: number) => `ifc.marine.v2.${lat.toFixed(2)},${lon.toFixed(2)}`

const SERVICE = 'https://wmts.marine.copernicus.eu/teroWmts'
const PHY = 'GLOBAL_ANALYSISFORECAST_PHY_001_024'
/** Each value: its layer, and the hours between two of its maps. */
export const MARINE_LAYERS = {
  east: { id: `${PHY}/cmems_mod_glo_phy_anfc_merged-uv_PT1H-i_202211/utotal`, every: 1 },
  north: { id: `${PHY}/cmems_mod_glo_phy_anfc_merged-uv_PT1H-i_202211/vtotal`, every: 1 },
  level: { id: `${PHY}/cmems_mod_glo_phy_anfc_merged-sl_PT1H-i_202411/total_sea_level`, every: 1 },
  waves: { id: 'GLOBAL_ANALYSISFORECAST_WAV_001_027/cmems_mod_glo_wav_anfc_0.083deg_PT3H-i_202411/VHM0', every: 3 },
} as const
type MarineLayer = keyof typeof MARINE_LAYERS

/** The models' grid: twelve cells a degree. */
const GRID = 12
const ZOOM = 7
const TILE = 256

/** The request for one value at one place and hour. */
export function marineUrl(layer: MarineLayer, lat: number, lon: number, tMs: number): string {
  const rows = 2 ** ZOOM
  const x = (((((lon + 180) % 360) + 360) % 360) / 180) * rows
  const y = Math.min(rows - 1e-6, Math.max(0, ((90 - lat) / 180) * rows))
  const q = new URLSearchParams({
    SERVICE: 'WMTS', REQUEST: 'GetFeatureInfo', VERSION: '1.0.0', LAYER: MARINE_LAYERS[layer].id, STYLE: '',
    TILEMATRIXSET: 'EPSG:4326', TILEMATRIX: String(ZOOM), TILEROW: String(Math.floor(y)), TILECOL: String(Math.floor(x)),
    I: String(Math.floor((x % 1) * TILE)), J: String(Math.floor((y % 1) * TILE)),
    INFOFORMAT: 'application/json', time: new Date(tMs).toISOString(),
  })
  return `${SERVICE}?${q}`
}

/** The number in an answer; null on land. Throws when it is not an answer of the service. */
export function parseMarineValue(json: unknown): number | null {
  const p = (json as { features?: { properties?: { value?: number | null } }[] } | null)?.features?.[0]?.properties
  if (!p || !('value' in p)) throw new Error('marine feed: unexpected answer')
  return typeof p.value === 'number' && Number.isFinite(p.value) ? p.value : null
}

function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const k = Math.cos(((aLat + bLat) / 2) * Math.PI / 180)
  return Math.hypot((aLat - bLat) * 111.132, (aLon - bLon) * 111.32 * k)
}

/** The model's cells around a place, by rings (its own, the 8 beside it, the 16 beyond), each nearest first. */
export function marineCells(lat: number, lon: number): { lat: number; lon: number; distanceKm: number }[][] {
  const r = Math.round(lat * GRID), c = Math.round(lon * GRID)
  return [0, 1, 2].map((ring) => {
    const out: { lat: number; lon: number; distanceKm: number }[] = []
    for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue
      const at = { lat: (r + i) / GRID, lon: (c + j) / GRID }
      out.push({ ...at, distanceKm: km(lat, lon, at.lat, at.lon) })
    }
    return out.sort((a, b) => a.distanceKm - b.distanceKm)
  })
}

/** The values at an instant, interpolated between hours (directions on the circle). */
export function marineAt(m: MarineNow, tMs: number): { currentMS: number; currentToDeg: number; waveHsM: number; seaLevelM: number } | null {
  const n = m.times.length
  if (n === 0 || tMs < m.times[0] || tMs > m.times[n - 1]) return null
  let i = 0
  while (i < n - 2 && m.times[i + 1] <= tMs) i++
  const f = Math.min(1, Math.max(0, (tMs - m.times[i]) / Math.max(1, m.times[i + 1] - m.times[i])))
  const lerp = (a: number, b: number) => (Number.isFinite(a) && Number.isFinite(b) ? a + (b - a) * f : Number.isFinite(a) ? a : b)
  // A current as a vector, so 350° → 10° goes through north, not round by south.
  const vx = (k: number) => m.currentMS[k] * Math.sin((m.currentToDeg[k] * Math.PI) / 180)
  const vy = (k: number) => m.currentMS[k] * Math.cos((m.currentToDeg[k] * Math.PI) / 180)
  const x = lerp(vx(i), vx(i + 1)), y = lerp(vy(i), vy(i + 1))
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null
  return {
    currentMS: Math.hypot(x, y),
    currentToDeg: ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360,
    waveHsM: lerp(m.waveHsM[i], m.waveHsM[i + 1]),
    seaLevelM: lerp(m.seaLevelM[i], m.seaLevelM[i + 1]),
  }
}

function cached(lat: number, lon: number, now: number): MarineNow | null {
  try {
    const raw = localStorage.getItem(KEY(lat, lon))
    if (!raw) return null
    const m = JSON.parse(raw) as MarineNow
    return now - m.fetchedAt < TTL_MS ? m : null
  } catch { return null }
}

/**
 * The marine feed for a place: from the device's cache when it is less than an
 * hour old, else from the network: this hour and the next two, so the hour it is
 * kept for has values on both sides. Resolves null when the model has no sea
 * there; rejects on a network or HTTP error.
 */
export async function fetchMarine(lat: number, lon: number, o: { signal?: AbortSignal; now?: number } = {}): Promise<MarineNow | null> {
  const now = o.now ?? Date.now()
  const hit = cached(lat, lon, now)
  if (hit) return hit
  const asked = new Map<string, Promise<number | null>>()
  const value = (layer: MarineLayer, at: { lat: number; lon: number }, t: number): Promise<number | null> => {
    const url = marineUrl(layer, at.lat, at.lon, t)
    let p = asked.get(url)
    if (!p) {
      p = gatedFetch(url, { signal: o.signal }).then(async (res) => {
        if (!res.ok) throw new Error(`marine feed: HTTP ${res.status}`)
        return parseMarineValue(await res.json())
      })
      asked.set(url, p)
    }
    return p
  }
  const t0 = Math.floor(now / HOUR) * HOUR
  const rings = marineCells(lat, lon)
  const nearest = async (from: typeof rings, has: (c: MarineNow['cell']) => Promise<number | null>): Promise<MarineNow['cell'] | null> => {
    for (const ring of from) {
      const sea = await Promise.all(ring.map(has))
      const i = sea.findIndex((v) => v !== null)
      if (i >= 0) return ring[i]
    }
    return null
  }
  const at = await nearest(rings, (c) => value('east', c, t0))
  if (!at) return null
  const times = [t0, t0 + HOUR, t0 + 2 * HOUR]
  // Waves and level are extras: without them the current still shows.
  const extra = (layer: MarineLayer, t: number, where = at) => value(layer, where, t).catch(() => null)
  // The wave model starts further from the shore than the current's: its own nearest cell.
  const step = MARINE_LAYERS.waves.every * HOUR
  const wavesAt = await nearest(rings.slice(0, 2), (c) => extra('waves', Math.floor(t0 / step) * step, c)) ?? at
  const waveAt = async (t: number): Promise<number | null> => {
    const a = Math.floor(t / step) * step, f = (t - a) / step
    const [p, q] = await Promise.all([extra('waves', a, wavesAt), f > 0 ? extra('waves', a + step, wavesAt) : null])
    return p !== null && q !== null ? p + (q - p) * f : p ?? q
  }
  const [east, north, level, waves] = await Promise.all([
    Promise.all(times.map((t) => value('east', at, t))), Promise.all(times.map((t) => value('north', at, t))),
    Promise.all(times.map((t) => extra('level', t))), Promise.all(times.map(waveAt)),
  ])
  const both = times.map((_, i) => { const u = east[i], v = north[i]; return u !== null && v !== null ? { u, v } : null })
  if (!both.some(Boolean)) return null
  const m: MarineNow = {
    // The further of the two, so the distance said is never short.
    cell: { ...at, distanceKm: Math.max(at.distanceKm, wavesAt.distanceKm) }, times,
    currentMS: both.map((c) => (c ? Math.hypot(c.u, c.v) : NaN)),
    currentToDeg: both.map((c) => (c ? ((Math.atan2(c.u, c.v) * 180) / Math.PI + 360) % 360 : NaN)),
    waveHsM: waves.map((v) => v ?? NaN), seaLevelM: level.map((v) => v ?? NaN),
    fetchedAt: now, source: 'copernicus-marine',
  }
  try { localStorage.setItem(KEY(lat, lon), JSON.stringify(m)) } catch { /* private mode or full: fine */ }
  return m
}
