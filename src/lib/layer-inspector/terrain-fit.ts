// ─── terrain-fit ──────────────────────────────────────────────────────────────
// How far a scan's ground sits from the map's terrain, measured the way a
// surveyor would check it: the lowest points of each patch of the scan (its
// ground) against the terrain height under that patch, median over patches.
//
// Why: a georeferenced scan whose heights are on a different vertical datum
// than the DEM (ellipsoidal vs orthometric, a local site datum, a missing
// geoid) lands metres below the relief, and all you see is "half my scan is
// gone". The median of the per-patch gaps is robust to roofs, trees and the
// odd patch the DEM gets wrong.

export interface GroundGap {
  /** Median of (scan ground − terrain), metres. Negative = buried. */
  median: number
  /** Patches that had both scan ground and terrain under them. */
  patches: number
  /** Patches with enough scan points (with or without terrain under them). */
  cells?: number
  /** Highest minus lowest terrain height read under the patches (0 = a flat plane). */
  terrainSpread?: number
}

/**
 * `positions` are world xyz triplets (Y up). `groundAt` returns the terrain's
 * scene Y under (x, z), null where there is none. Null when too few patches
 * could be compared to say anything.
 */
export function measureGroundGap(
  positions: ArrayLike<number>,
  groundAt: (x: number, z: number) => number | null,
  grid = 16,
  minPerPatch = 4,
): GroundGap | null {
  const n = Math.floor(positions.length / 3)
  if (n < minPerPatch) return null
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3], z = positions[i * 3 + 2]
    if (x < x0) x0 = x; if (x > x1) x1 = x
    if (z < z0) z0 = z; if (z > z1) z1 = z
  }
  const sx = Math.max((x1 - x0) / grid, 1e-6), sz = Math.max((z1 - z0) / grid, 1e-6)
  // Per patch: the two lowest Y values (the 2nd lowest ignores one stray point).
  const cells = new Map<number, { lo: number; lo2: number; n: number }>()
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2]
    if (!Number.isFinite(y)) continue
    const cx = Math.min(grid - 1, Math.floor((x - x0) / sx)), cz = Math.min(grid - 1, Math.floor((z - z0) / sz))
    const k = cx * grid + cz
    const c = cells.get(k)
    if (!c) { cells.set(k, { lo: y, lo2: Infinity, n: 1 }); continue }
    c.n++
    if (y < c.lo) { c.lo2 = c.lo; c.lo = y } else if (y < c.lo2) c.lo2 = y
  }
  const gaps: number[] = []
  let dense = 0
  let gLo = Infinity, gHi = -Infinity
  for (const [k, c] of cells) {
    if (c.n < minPerPatch) continue
    dense++
    const cx = Math.floor(k / grid), cz = k % grid
    const g = groundAt(x0 + (cx + 0.5) * sx, z0 + (cz + 0.5) * sz)
    if (g === null || !Number.isFinite(g)) continue
    if (g < gLo) gLo = g
    if (g > gHi) gHi = g
    gaps.push(c.lo2 - g)
  }
  if (gaps.length < 3) return null
  gaps.sort((a, b) => a - b)
  const m = gaps.length >> 1
  const median = gaps.length % 2 ? gaps[m] : (gaps[m - 1] + gaps[m]) / 2
  return { median, patches: gaps.length, cells: dense, terrainSpread: gHi - gLo }
}

/** Below this spread the terrain under a scan is still the flat placeholder the relief replaces. */
export const PLACEHOLDER_SPREAD_M = 0.05

/**
 * Whether a reading can be fitted to: the relief is off (the flat map is the
 * real ground), or the terrain under the scan already has some relief. A
 * reading taken on the flat placeholder plane, before the elevation tiles
 * arrive, is stable too, and fitting to it buried scans by metres.
 */
export function isFittableGround(gap: GroundGap | null, reliefOn: boolean): boolean {
  if (!gap) return false
  if (!reliefOn) return true
  return (gap.terrainSpread ?? Infinity) > PLACEHOLDER_SPREAD_M
}

/** Below this the scan is "on the ground" (DEM noise, kerbs, grass). */
export const BURIED_TOLERANCE_M = 0.5

/** Metres to lift a scan so its ground meets the terrain; 0 when it is not buried. */
export function terrainLift(gap: GroundGap | null, tolerance = BURIED_TOLERANCE_M): number {
  if (!gap || !(gap.median < -tolerance)) return 0
  return Math.round(-gap.median * 100) / 100
}

/** Past this, a scan's ground and the model's floor visibly disagree. */
export const FLOOR_TOLERANCE_M = 2

/**
 * Rungs that put the scan's floor on the model's floor from the file HEADER's
 * min Z. Airborne LiDAR's header includes multipath noise far below the ground,
 * so the real ground ended up 150-200 m above the model. Re-seat on the
 * measured ground instead. Returns metres to move (signed), 0 when fine.
 */
export function floorReseat(rung: string | null, offsetY: number, groundY: number | null, modelFloor: number): number {
  if (rung !== 'manual' && rung !== 'geographic') return 0
  if (offsetY !== 0 || groundY === null) return 0 // the user placed it: theirs
  const d = modelFloor - groundY
  return Math.abs(d) > FLOOR_TOLERANCE_M ? Math.round(d * 100) / 100 : 0
}

/** Rungs whose heights come from a real CRS against the map. */
export function isGeoreferencedRung(rung: string | null): boolean {
  return rung === 'map-conversion' || rung === 'shared-crs' || rung === 'geographic'
}

/** At least this share of the scan's patches must lie over loaded terrain. */
export const MIN_TERRAIN_COVERAGE = 0.6
/**
 * A scan placed by the scene/IFC anchor (not by its own heights) is only set on
 * the ground when it is near it: deeper than this it is misplaced, not on
 * another datum, and moving it would hide the real problem.
 */
export const MAX_ANCHORED_FIT_M = 25

/**
 * Metres to move a scan so its ground meets the map's terrain (signed; 0 =
 * leave it). Only when most of the scan sits over loaded terrain. A
 * georeferenced scan keeps its own heights and is only ever lifted (a datum
 * gap buries it). A scan placed by an anchor (scene / IFC) has no trustworthy
 * height of its own — a noisy header floor leaves it floating — so it is set
 * on the ground either way, but only within MAX_ANCHORED_FIT_M.
 */
export function terrainFitLift(rung: string | null, gap: GroundGap | null, tolerance = BURIED_TOLERANCE_M): number {
  if (!gap) return 0
  if (gap.cells !== undefined && gap.cells > 0 && gap.patches / gap.cells < MIN_TERRAIN_COVERAGE) return 0
  if (isGeoreferencedRung(rung)) return terrainLift(gap, tolerance)
  if (!(Math.abs(gap.median) > tolerance) || Math.abs(gap.median) > MAX_ANCHORED_FIT_M) return 0
  return Math.round(-gap.median * 100) / 100
}
