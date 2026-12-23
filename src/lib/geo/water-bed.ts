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

/** The level the water is drawn at over a normalized point, or null on land. */
export type WaterLevelAt = (nx: number, ny: number) => number | null

/**
 * A body whose banks stand higher than this over its drawn level, at the median,
 * is a river coming down a valley, drawn level at its lowest reach. Up the valley
 * the ground really is higher: cutting it to that level would dig a trench.
 */
const LEVEL_BODY_M = 4

/** How far under the water's level the drawn ground is held, metres. */
export const WATER_BED_DEPTH_M = POND_BED_DEPTH_M

/**
 * The level of the mapped water AREAS (sea, lakes, river polygons), islands left
 * out. Null when the scene has none. `levelOf` is the scene's own rule
 * (osm-scene waterLevelM), so ground and water can never disagree.
 */
export function waterLevelAt(
  features: ReadonlyArray<OsmFeature>, frame: GroundFrame,
  levelOf: (ring: ReadonlyArray<THREE.Vector2>, isSea: boolean) => number,
): WaterLevelAt | null {
  const bodies: Array<{
    x0: number; x1: number; y0: number; y1: number; levelM: number
    on: (x: number, y: number) => boolean; islands: Array<(x: number, y: number) => boolean>
  }> = []
  let o: P | null = null
  for (const f of features) {
    if (f.kind !== 'water' || !f.ring || f.ring.length < 3 || f.waterCourse || f.waterJoin) continue
    const ring = f.ring.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return new THREE.Vector2(n.nx, n.ny) })
    const levelM = levelOf(ring, f.isSea === true)
    if (!f.isSea) {
      const banks = ring.map((p) => frame.groundM(p.x, p.y)).sort((a, b) => a - b)
      if (banks[banks.length >> 1] - levelM > LEVEL_BODY_M) continue
    }
    const from = o ??= { x: ring[0].x, y: ring[0].y }
    // Local metres: the ring test compares differences a normalized unit is too small for.
    const local = (p: P): P => ({ x: (p.x - from.x) / frame.mToN, y: (p.y - from.y) / frame.mToN })
    const r = ring.map(local)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of r) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    bodies.push({
      x0, x1, y0, y1, levelM, on: ringTester(r),
      islands: (f.holes ?? []).filter((h) => h.length >= 3)
        .map((h) => ringTester(h.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return local({ x: n.nx, y: n.ny }) }))),
    })
  }
  if (bodies.length === 0) return null
  return (nx, ny) => {
    const x = (nx - o!.x) / frame.mToN, y = (ny - o!.y) / frame.mToN
    let level: number | null = null
    for (const b of bodies) {
      if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1 || (level !== null && b.levelM >= level)) continue
      if (b.on(x, y) && !b.islands.some((isle) => isle(x, y))) level = b.levelM
    }
    return level
  }
}

/**
 * The same, but only where the water also reaches `marginM` to every side. The
 * drawn ground is a grid of about that step: lowering its last vertex before the
 * shore would tilt the bank itself into the water.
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
