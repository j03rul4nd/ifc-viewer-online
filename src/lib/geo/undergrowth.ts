// ─── undergrowth ─────────────────────────────────────────────────────────────
// Shrubs and grass clumps standing in 3D near the model (T-365).
//
// The painted ground already carries tufts and scrub mottle; up close that
// still reads as a carpet with trees pinned to it. A few thousand small
// instanced shapes — bushes at the foot of the woods, grass clumps across the
// open ground — are what make the hillside look grown rather than printed.
//
// Presentation only, and bounded: placement stops at UNDERGROWTH_RADIUS_M from
// the model and at fixed caps, so the cost is two draw calls and well under
// 0.1 M triangles whatever the site. Pure planar geometry in metres; the mesh
// builder lives in osm-scene with the trees.

import { variate } from './feature-variation'
import type { Vec2 } from './surface-tessellation'

export const MAX_SHRUBS = 2200
export const MAX_GRASS_CLUMPS = 3200
/** Extra fine tussocks close to the model (T-367): a sward, not dots. */
export const MAX_NEAR_GRASS = 12000
export const NEAR_GRASS_RADIUS_M = 55
const NEAR_CELL_M = 0.9
/** Shrubs are placed around trees this close to the model. */
export const UNDERGROWTH_RADIUS_M = 420
/** Grass clumps cover open ground this close to the model. */
export const GRASS_RADIUS_M = 260
const GRASS_CELL_M = 5

export interface UndergrowthTree { id: string; x: number; y: number; radiusM: number }
export interface UndergrowthPlant { id: string; x: number; y: number; radiusM: number; heightM: number }

export interface UndergrowthInput {
  /** Trees (metres from the focus) whose feet get shrubs. */
  trees: ReadonlyArray<UndergrowthTree>
  /** Green polygons (metres) where grass clumps may grow. */
  greens: ReadonlyArray<ReadonlyArray<Vec2>>
  /** Open ground everywhere grows grass (mountain sites), not only inside green polygons. */
  openGround: boolean
  /** True where nothing may grow: buildings, roads, the model. */
  blocked: (x: number, y: number) => boolean
  /** Where grass may not grow; defaults to `blocked`. */
  grassBlocked?: (x: number, y: number) => boolean
}

function inside(x: number, y: number, ring: ReadonlyArray<Vec2>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

export function seedUndergrowth(input: UndergrowthInput): { shrubs: UndergrowthPlant[]; grass: UndergrowthPlant[] } {
  const grassBlocked = input.grassBlocked ?? input.blocked
  const shrubs: UndergrowthPlant[] = []
  // Nearest trees first, so the caps cut the far edge and never the foreground.
  const near = input.trees
    .map((t) => ({ t, d: Math.hypot(t.x, t.y) }))
    .filter((e) => e.d < UNDERGROWTH_RADIUS_M)
    .sort((a, b) => a.d - b.d || a.t.id.localeCompare(b.t.id))
  for (const { t } of near) {
    if (shrubs.length >= MAX_SHRUBS) break
    const n = variate(t.id, 51) < 0.45 ? 0 : variate(t.id, 52) < 0.6 ? 1 : 2
    for (let k = 0; k < n && shrubs.length < MAX_SHRUBS; k++) {
      const id = `${t.id}~s${k}`
      const a = variate(id, 53) * Math.PI * 2
      const r = t.radiusM * (0.9 + variate(id, 54) * 1.1)
      const x = t.x + Math.cos(a) * r, y = t.y + Math.sin(a) * r
      if (input.blocked(x, y)) continue
      const size = 0.55 + variate(id, 55) * 0.9
      shrubs.push({ id, x, y, radiusM: size, heightM: size * (0.75 + variate(id, 56) * 0.6) })
    }
  }

  const grass: UndergrowthPlant[] = []
  const steps = Math.ceil(GRASS_RADIUS_M / GRASS_CELL_M)
  // Ring order (nearest cells first) for the same reason as the shrubs.
  const cells: Array<[number, number, number]> = []
  for (let iy = -steps; iy <= steps; iy++) for (let ix = -steps; ix <= steps; ix++) {
    const d = Math.hypot(ix, iy) * GRASS_CELL_M
    if (d <= GRASS_RADIUS_M) cells.push([d, ix, iy])
  }
  cells.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
  for (const [, ix, iy] of cells) {
    if (grass.length >= MAX_GRASS_CLUMPS) break
    const id = `g${ix},${iy}`
    // Patchy, not a lawn: a clump in a bit over half the cells.
    if (variate(id, 61) > 0.58) continue
    const x = (ix + variate(id, 62) - 0.5) * GRASS_CELL_M
    const y = (iy + variate(id, 63) - 0.5) * GRASS_CELL_M
    if (!input.openGround && !input.greens.some((g) => inside(x, y, g))) continue
    if (input.blocked(x, y)) continue
    // One open-ground cell in fourteen holds a lone bush instead: scattered
    // scrub on the meadow, not only at the foot of the woods.
    if (variate(id, 67) < 0.07 && shrubs.length < MAX_SHRUBS) {
      const size = 0.5 + variate(id, 68) * 0.7
      shrubs.push({ id: `${id}~s`, x, y, radiusM: size, heightM: size * (0.7 + variate(id, 69) * 0.5) })
      continue
    }
    const size = 0.4 + variate(id, 64) * 0.55
    // Tall grass near the model (T-366): up to 1.8× within ~80 m, where the
    // camera is close enough to see it sway, tapering to plain tussocks.
    const tall = 1 + 0.8 * Math.max(0, 1 - Math.hypot(x, y) / 80)
    grass.push({ id, x, y, radiusM: size, heightM: size * tall * (0.9 + variate(id, 65) * 0.8) })
  }
  // Near sward (T-367): a fine jittered field of tussocks around the model,
  // thinning outward so it hands over to the coarse field and the shader.
  const ns = Math.ceil(NEAR_GRASS_RADIUS_M / NEAR_CELL_M)
  const sward: Array<[number, number, number]> = []
  for (let iy = -ns; iy <= ns; iy++) for (let ix = -ns; ix <= ns; ix++) {
    const d = Math.hypot(ix, iy) * NEAR_CELL_M
    if (d <= NEAR_GRASS_RADIUS_M) sward.push([d, ix, iy])
  }
  sward.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
  let added = 0
  for (const [d, ix, iy] of sward) {
    if (added >= MAX_NEAR_GRASS) break
    const id = `n${ix},${iy}`
    if (variate(id, 81) > 0.95 - 0.5 * (d / NEAR_GRASS_RADIUS_M)) continue
    const x = (ix + variate(id, 82) - 0.5) * NEAR_CELL_M
    const y = (iy + variate(id, 83) - 0.5) * NEAR_CELL_M
    if (!input.openGround && !input.greens.some((g) => inside(x, y, g))) continue
    if (grassBlocked(x, y)) continue
    const size = 0.35 + variate(id, 84) * 0.4
    grass.push({ id, x, y, radiusM: size, heightM: 0.35 + variate(id, 85) * 0.55 })
    added++
  }
  return { shrubs, grass }
}
