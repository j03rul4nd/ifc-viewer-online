// ─── water-bed ────────────────────────────────────────────────────────────────
// Where the drawn ground has to be to lie UNDER the water.
//
// Elevation over water is not the water: the tiles are a surface model, and over
// a harbour or a big river they carry ships, bridges and radar noise — two metres
// above the Huangpu's own level at the median, twelve at the worst. The water is
// drawn at its level, so the relief came out through it in islands of painted
// map, streets and green that grew as the camera came down.
//
// Only what is DRAWN is lowered. The ground everything else asks for — buildings,
// the walk, the flood grid, the exposure report — is the same as before.

import * as THREE from 'three'
import type { GroundFrame } from './ground-frame'
import type { OsmFeature } from './osm-features'
import { latLonToNormalized } from './geo-math'
import { POND_BED_DEPTH_M, ringTester, type P } from './pond-carve'
import type { ShoreBody } from './shoreline'
import { WATER_EDGE } from './water-kind'

/** The level the water is drawn at over a normalized point, or null on land. */
export type WaterLevelAt = (nx: number, ny: number) => number | null

/** The bodies whose extent meets a rectangle: which they are, and their level alone. */
export interface WaterNear { key: string; levelAt: WaterLevelAt }

/** `waterLevelAt` that can also answer for one rectangle (a map tile's). */
export interface MappedWater extends WaterLevelAt {
  near(minNx: number, minNy: number, maxNx: number, maxNy: number): WaterNear | null
  /** Changes with any of the bodies, their level included. */
  key: string
  /** The bodies themselves in metres from (ox, oy), for the line of their shore. */
  shore: { bodies: ShoreBody[]; ox: number; oy: number; mToN: number }
}

/**
 * A body whose banks stand higher than this over its drawn level, at the median,
 * is a river coming down a valley, drawn level at its lowest reach. Up the valley
 * the ground really is higher: cutting it to that level would dig a trench.
 */
const LEVEL_BODY_M = 4

/** How far under the water's level the drawn ground is held, metres. */
export const WATER_BED_DEPTH_M = POND_BED_DEPTH_M

/**
 * The same for the last vertex before a shore: only just under. Left at its own
 * height it held a row of ground teeth over the water all along the bank; at the
 * bed's depth it would pull the bank down with it.
 */
export const WATER_EDGE_DEPTH_M = 0.1

/**
 * The level of the mapped water AREAS (sea, lakes, river polygons), islands left
 * out. Null when the scene has none. `levelOf` is the scene's own rule
 * (osm-scene waterLevelM), so ground and water can never disagree.
 */
export function waterLevelAt(
  features: ReadonlyArray<OsmFeature>, frame: GroundFrame,
  levelOf: (ring: ReadonlyArray<THREE.Vector2>, isSea: boolean) => number,
  /** The rivers with a fall of their own (osm-scene riverSurfacesFor), by feature id. */
  surfaces?: ReadonlyMap<string, (nx: number, ny: number) => number>,
): MappedWater | null {
  const bodies: Array<{
    key: string; x0: number; x1: number; y0: number; y1: number; levelM: number; at?: (nx: number, ny: number) => number
    on: (x: number, y: number) => boolean; islands: Array<(x: number, y: number) => boolean>
  }> = []
  let o: P | null = null
  const shores: ShoreBody[] = []
  for (const f of features) {
    if (f.kind !== 'water' || !f.ring || f.ring.length < 3 || f.waterCourse || f.waterJoin) continue
    const ring = f.ring.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return new THREE.Vector2(n.nx, n.ny) })
    const levelM = levelOf(ring, f.isSea === true), at = surfaces?.get(f.id)
    if (!f.isSea) {
      const banks = ring.map((p) => frame.surveyM(p.x, p.y) - (at?.(p.x, p.y) ?? levelM)).sort((a, b) => a - b)
      if (banks[banks.length >> 1] > LEVEL_BODY_M) continue
    }
    const from = o ??= { x: ring[0].x, y: ring[0].y }
    // Local metres: the ring test compares differences a normalized unit is too small for.
    const local = (p: P): P => ({ x: (p.x - from.x) / frame.mToN, y: (p.y - from.y) / frame.mToN })
    const r = ring.map(local)
    const isles = (f.holes ?? []).filter((h) => h.length >= 3)
      .map((h) => h.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return local({ x: n.nx, y: n.ny }) }))
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of r) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    bodies.push({
      key: `${f.id}:${ring.length}:${f.holes?.length ?? 0}:${levelM.toFixed(2)}${at ? `:${at(ring[0].x, ring[0].y).toFixed(2)}` : ''}`,
      x0, x1, y0, y1, levelM, at, on: ringTester(r),
      islands: isles.map((h) => ringTester(h)),
    })
    shores.push({ rings: [r, ...isles], levelM, isSea: f.isSea === true, ...(f.style.waterBody && WATER_EDGE[f.style.waterBody] ? { edge: WATER_EDGE[f.style.waterBody] } : {}), levelAt: at && ((x, y) => at(from.x + x * frame.mToN, from.y + y * frame.mToN)) })
  }
  if (bodies.length === 0) return null
  const toX = (nx: number): number => (nx - o!.x) / frame.mToN, toY = (ny: number): number => (ny - o!.y) / frame.mToN
  const over = (some: typeof bodies): WaterLevelAt => (nx, ny) => {
    const x = toX(nx), y = toY(ny)
    let level: number | null = null
    for (const b of some) {
      if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1 || (level !== null && !b.at && b.levelM >= level)) continue
      const here = b.at?.(nx, ny) ?? b.levelM
      if ((level === null || here < level) && b.on(x, y) && !b.islands.some((isle) => isle(x, y))) level = here
    }
    return level
  }
  return Object.assign(over(bodies), {
    key: bodies.map((w) => w.key).join('|'),
    shore: { bodies: shores, ox: o!.x, oy: o!.y, mToN: frame.mToN },
    near(minNx: number, minNy: number, maxNx: number, maxNy: number): WaterNear | null {
      const a = toX(minNx), b = toX(maxNx), c = toY(minNy), d = toY(maxNy)
      const some = bodies.filter((w) => w.x1 > a && w.x0 < b && w.y1 > c && w.y0 < d)
      return some.length === 0 ? null : { key: some.map((w) => w.key).join('|'), levelAt: over(some) }
    },
  })
}

/**
 * The same, but only where the water also reaches `marginM` to every side: for a
 * park or a beach mapped past its shore, whose last step before the bank stays on
 * the ground. The ground's own grid has its rule for that step (WATER_EDGE_DEPTH_M).
 */
export function openWaterLevelAt(level: WaterLevelAt, frame: GroundFrame, marginM: number): WaterLevelAt {
  const d = marginM * frame.mToN
  return (nx, ny) => {
    const l = level(nx, ny)
    if (l === null) return null
    return level(nx - d, ny) !== null && level(nx + d, ny) !== null
      && level(nx, ny - d) !== null && level(nx, ny + d) !== null ? l : null
  }
}

/** Below this the elevation agrees with mean sea level and 0 stands. */
const SEA_DATUM_MIN_M = 6
/** Most the middle half of the samples may spread for them to be a water surface. */
const SEA_SPREAD_M = 5

/**
 * Mean sea level in the elevation's own datum, metres.
 *
 * It is 0 in most of the world. Part of the northern data is measured from the
 * ellipsoid instead, some 17 m lower in Helsinki, and there the sea was drawn 17 m
 * under its own harbour. The elevation says so itself: read over the mapped
 * sea, it is flat and nowhere near 0. A low percentile, because what stands on
 * the water stands above it; and only a large, even difference counts, or a port
 * full of ships would lift the sea.
 */
export function seaDatumM(
  features: ReadonlyArray<OsmFeature>, frame: GroundFrame,
): number {
  if (!frame.hasTerrain) return 0
  const samples: number[] = []
  for (const f of features) {
    if (f.kind !== 'water' || !f.isSea || !f.ring || f.ring.length < 3) continue
    const toN = (p: { lat: number; lon: number }): P => { const n = latLonToNormalized(p.lat, p.lon); return { x: n.nx, y: n.ny } }
    const ring = f.ring.map(toN), o = ring[0]
    const local = (p: P): P => ({ x: (p.x - o.x) / frame.mToN, y: (p.y - o.y) / frame.mToN })
    const r = ring.map(local)
    const on = ringTester(r), isles = (f.holes ?? []).map((h) => ringTester(h.map((p) => local(toN(p)))))
    const xs = r.map((p) => p.x), ys = r.map((p) => p.y)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const step = Math.max(20, Math.max(x1 - x0, y1 - y0) / 40)
    for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) {
      if (on(x, y) && !isles.some((i) => i(x, y))) samples.push(frame.groundM(o.x + x * frame.mToN, o.y + y * frame.mToN))
    }
  }
  if (samples.length < 20) return 0
  samples.sort((a, b) => a - b)
  const q = (k: number): number => samples[Math.floor(k * (samples.length - 1))]
  return q(0.1) >= SEA_DATUM_MIN_M && q(0.75) - q(0.25) <= SEA_SPREAD_M ? q(0.1) : 0
}
