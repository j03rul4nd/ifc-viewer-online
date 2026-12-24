// ─── The world on the plan of a model ────────────────────────────────────────
// From latitude and longitude to the metres of the project, the inverse of what
// the map does to place a model (lib/geo/placement.ts). Null when the file does
// not say where it is: then a photo has a place in the world and none here.

import { gridToWgs84, normalizeEpsgCode, resolveCrs, wgs84ToGrid } from '../geo/crs'
import type { GeorefExtraction } from '../geo/geo-types'
import type { PlanPoint } from './types'

/**
 * Degrees that the compass of a phone may be off inside a building. The only
 * study found gives 18° on average: with 20° one of every three photos would be
 * outside; with 40° nine of every ten are inside. A hint, never a measure.
 */
export const SLOPPY_COMPASS = 40
/** The same when it is of the magnetic north, or does not say of which: up to 25° more where people build (Cape Town, Auckland). */
export const UNTURNED_COMPASS = 60
/** The camera of a drone, outside and away from iron. */
export const DRONE_COMPASS = 10

export interface Frame {
  /** Null when it falls outside of where its map is good. */
  toPlan(lat: number, lon: number): PlanPoint | null
  /** The way back: which place of the world a point of the plan is. */
  toWorld(p: PlanPoint): { lat: number; lon: number } | null
  /** Where the true north points on the plan, in degrees clockwise from the y of the project. */
  northDeg: number
  /** How far off the model itself may be on the map. Null: only the place of the site is written, and nobody says how good it is. */
  margin: number | null
}

const DEG = Math.PI / 180
/** Metres in a degree of latitude and of longitude there, on the ellipsoid. */
export function degreeAt(lat: number): { n: number; e: number } {
  const p = lat * DEG
  return { n: 111132.92 - 559.82 * Math.cos(2 * p) + 1.175 * Math.cos(4 * p), e: 111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p) }
}

/** Metres between two places of the world, on a ball: right to half a per cent at any distance. The plan is flat, and thousands of kilometres on it are not true. */
export function groundBetween(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const h = Math.sin(((b.lat - a.lat) * DEG) / 2) ** 2 + Math.cos(a.lat * DEG) * Math.cos(b.lat * DEG) * Math.sin(((b.lon - a.lon) * DEG) / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)))
}
/** Farther than this, in metres, a distance is not taken from the plan. */
export const FLAT_M = 20_000

/** From one point that is known on both sides, and how the project is turned there. */
export function frameAt(lat0: number, lon0: number, rotationDeg: number, o: PlanPoint, margin: number | null): Frame {
  const m = degreeAt(lat0), cos = Math.cos(rotationDeg * DEG), sin = Math.sin(rotationDeg * DEG)
  return {
    toPlan: (lat, lon) => { const e = (((lon - lon0 + 540) % 360) - 180) * m.e, n = (lat - lat0) * m.n; return { x: e * cos + n * sin + o.x, y: n * cos - e * sin + o.y } },
    toWorld: (p) => { const x = p.x - o.x, y = p.y - o.y; return { lat: lat0 + (x * sin + y * cos) / m.n, lon: ((lon0 + (x * cos - y * sin) / m.e + 540) % 360) - 180 } },
    northDeg: rotationDeg, margin,
  }
}

/** `centre`: middle of the model in the metres of the project, for the files that give the place of their middle. */
export function frameOf(g: GeorefExtraction | null | undefined, centre: PlanPoint | null = null): Frame | null {
  if (!g || g.status === 'none' || g.status === 'invalid' || g.status === 'extracting') return null
  const cos = Math.cos(g.rotationDeg * DEG), sin = Math.sin(g.rotationDeg * DEG)
  /** The axes of the project are turned `rotationDeg` against the clock from east and north. */
  const back = (e: number, n: number, k: number): PlanPoint => ({ x: (e * cos + n * sin) / k, y: (n * cos - e * sin) / k })
  /** From the axes of the project to east and north. */
  const out = (p: PlanPoint, k: number): { e: number; n: number } => ({ e: (p.x * cos - p.y * sin) * k, n: (p.x * sin + p.y * cos) * k })
  if (g.lat !== null && g.lon !== null) {
    return frameAt(g.lat, g.lon, g.rotationDeg, g.siteIsCentre && centre ? centre : { x: 0, y: 0 }, null)
  }
  if (g.eastings === null || g.northings === null) return null
  const code = normalizeEpsgCode(g.epsgCode) ?? g.epsgCode, def = code ? resolveCrs(code) : null
  if (!def?.ok) return null
  const E = g.eastings, N = g.northings, k = g.scale || 1
  const toPlan = (lat: number, lon: number): PlanPoint | null => { const r = wgs84ToGrid(def.value, lat, lon); return r.ok ? back(r.value.eastings - E, r.value.northings - N, k) : null }
  // The north of a grid is not the true one away from its middle: measured, and not from a formula.
  const at = gridToWgs84(def.value, E, N)
  if (!at.ok || !at.value.inDomain) return null
  const a = toPlan(at.value.lat, at.value.lon), b = toPlan(at.value.lat + 0.001, at.value.lon)
  if (!a || !b) return null
  const toWorld = (p: PlanPoint): { lat: number; lon: number } | null => { const v = out(p, k), r = gridToWgs84(def.value, E + v.e, N + v.n); return r.ok && r.value.inDomain ? { lat: r.value.lat, lon: r.value.lon } : null }
  return { toPlan, toWorld, northDeg: Math.atan2(b.x - a.x, b.y - a.y) / DEG, margin: 1 }
}
