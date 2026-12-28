// ─── elevation/patch-merge ────────────────────────────────────────────────────
// Merge a partial DEM (a user file or an IGN tile smaller than the terrain
// patch) with a full-coverage fill (Terrarium). Pure, worker-safe.

import { clampHeightGrid, despeckleHeightGrid } from '../height-grid-clamp'
import { lowerEnvelope } from '../lower-envelope'

/** Share of non-NaN cells of a W×W grid in a disc (centre in cell units). */
export function coverageInDisc(g: Float32Array, W: number, c: { x: number; y: number }, rCells: number): number {
  const r = Math.max(1, rCells)
  let n = 0
  let ok = 0
  for (let y = Math.floor(c.y - r); y <= Math.ceil(c.y + r); y++) {
    for (let x = Math.floor(c.x - r); x <= Math.ceil(c.x + r); x++) {
      if ((x + 0.5 - c.x) ** 2 + (y + 0.5 - c.y) ** 2 > r * r) continue
      n++
      if (x >= 0 && y >= 0 && x < W && y < W && !Number.isNaN(g[y * W + x])) ok++
    }
  }
  return n ? ok / n : 0
}

/** Two-pass chamfer distance (cells) to the nearest cell where `seed` is true. */
function chamfer(W: number, seed: (k: number) => boolean): Float32Array {
  const d = new Float32Array(W * W)
  for (let k = 0; k < d.length; k++) d[k] = seed(k) ? 0 : 1e9
  const D = Math.SQRT2
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x
    if (x > 0) d[k] = Math.min(d[k], d[k - 1] + 1)
    if (y > 0) {
      d[k] = Math.min(d[k], d[k - W] + 1)
      if (x > 0) d[k] = Math.min(d[k], d[k - W - 1] + D)
      if (x < W - 1) d[k] = Math.min(d[k], d[k - W + 1] + D)
    }
  }
  for (let y = W - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const k = y * W + x
    if (x < W - 1) d[k] = Math.min(d[k], d[k + 1] + 1)
    if (y < W - 1) {
      d[k] = Math.min(d[k], d[k + W] + 1)
      if (x < W - 1) d[k] = Math.min(d[k], d[k + W + 1] + D)
      if (x > 0) d[k] = Math.min(d[k], d[k + W - 1] + D)
    }
  }
  return d
}

/** In-place separable box blur of radius r (prefix sums, edges clamped). */
function boxBlur(a: Float32Array, W: number, r: number): void {
  const line = new Float64Array(W + 1)
  const tmp = new Float32Array(W)
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < W; j++) {
      const at = (i: number): number => (pass === 0 ? j * W + i : i * W + j)
      line[0] = 0
      for (let i = 0; i < W; i++) line[i + 1] = line[i] + a[at(i)]
      for (let i = 0; i < W; i++) {
        const lo = Math.max(0, i - r)
        const hi = Math.min(W, i + r + 1)
        tmp[i] = (line[hi] - line[lo]) / (hi - lo)
      }
      for (let i = 0; i < W; i++) a[at(i)] = tmp[i]
    }
  }
}

/**
 * Fill the holes (NaN) of `g` from `fill`, in place, so the two surfaces meet
 * without a step even on steep ground:
 *
 *  - residual R = source − fill on the source cells next to a hole;
 *  - R is spread smoothly into the holes (normalized box convolution, radius
 *    band/2), so each stretch of the seam gets its OWN correction rather than
 *    one constant for the whole border (a constant leaves metres of step
 *    where the two DEMs disagree locally, i.e. on cliffs);
 *  - with distance into the hole the correction eases from that local R to
 *    the mean offset over `band` cells, so the far fill stays one surface;
 *  - source cells within band/4 of a hole ease into the corrected fill
 *    (unless `easeSource` is false: then the source's samples stay bit-exact
 *    and the whole seam correction lives on the filling side — the mosaic).
 *
 * With `shiftFar: false` the far fill keeps its own heights: for two models of
 * one survey office, on one datum, where neither is off as a whole.
 *
 * Returns the mean offset (source − fill along the seam), metres.
 */
export function blendWithFill(g: Float32Array, fill: Float32Array, W: number, band: number, opts: { easeSource?: boolean; shiftFar?: boolean } = {}): number {
  const easeSource = opts.easeSource !== false
  const N = W * W
  const isHole = new Uint8Array(N)
  for (let k = 0; k < N; k++) isHole[k] = Number.isNaN(g[k]) ? 1 : 0
  const dToHole = chamfer(W, (k) => isHole[k] === 1)
  const dToSource = chamfer(W, (k) => isHole[k] === 0)
  // Residual on the seam ring (source cells within ~2 cells of a hole).
  const rm = new Float32Array(N)
  const m = new Float32Array(N)
  let sum = 0
  let cnt = 0
  for (let k = 0; k < N; k++) {
    if (!isHole[k] && dToHole[k] <= 2 && !Number.isNaN(fill[k])) {
      const r = g[k] - fill[k]
      rm[k] = r
      m[k] = 1
      sum += r
      cnt++
    }
  }
  const offset = cnt ? sum / cnt : 0
  const rad = Math.max(2, Math.round(band / 2))
  // Three box passes ≈ a Gaussian: a single box has hard edges, so a seam
  // cell with a very different residual entering the window made a step.
  const r3 = Math.max(1, Math.round(rad / 2))
  for (let i = 0; i < 3; i++) { boxBlur(rm, W, r3); boxBlur(m, W, r3) }
  // The spread residual is smooth, so it only approximately equals the
  // source at the seam: ease the source into it over band/4 cells.
  const inner = Math.max(2, band / 4)
  for (let k = 0; k < N; k++) {
    const local = m[k] > 1e-6 ? rm[k] / m[k] : offset
    if (isHole[k]) {
      const t = Math.min(1, dToSource[k] / band)
      g[k] = fill[k] + local * (1 - t) + (opts.shiftFar === false ? 0 : offset * t)
    } else if (easeSource && dToHole[k] < inner) {
      const w = dToHole[k] / inner
      g[k] = g[k] * w + (fill[k] + local) * (1 - w)
    }
  }
  return offset
}

/** Per-cell source index value for "no source yet". */
export const NO_SOURCE = 255

/**
 * One layer of a ranked mosaic (T-356): `layer` fills ONLY the cells of `g`
 * that are still NaN; cells already set (higher-ranked sources) are never
 * altered. The seam blend runs on the filling side only. `index` records the
 * layer number of each newly filled cell. Returns the cells filled and the
 * mean seam offset (metres).
 */
export function mergeLayer(
  g: Float32Array, index: Uint8Array, layer: Float32Array, layerNo: number, W: number, band: number,
): { filled: number; offset: number } {
  let holes = 0
  let real = 0
  for (let k = 0; k < g.length; k++) {
    if (Number.isNaN(g[k])) holes++
    else real++
  }
  if (holes === 0) return { filled: 0, offset: 0 }
  let offset = 0
  if (real === 0) g.set(layer)
  else offset = blendWithFill(g, layer, W, band, { easeSource: false })
  let filled = 0
  for (let k = 0; k < g.length; k++) {
    if (index[k] === NO_SOURCE && !Number.isNaN(g[k])) { index[k] = layerNo; filled++ }
  }
  return { filled, offset }
}

/** Share of the assigned cells per layer number (sums to 1 over the assigned cells). */
export function layerShares(index: Uint8Array, layers: number): number[] {
  const counts = new Array<number>(layers).fill(0)
  let total = 0
  for (let k = 0; k < index.length; k++) {
    const v = index[k]
    if (v !== NO_SOURCE && v < layers) { counts[v]++; total++ }
  }
  return counts.map((c) => (total ? c / total : 0))
}

/** Put saved samples back after a clean-up pass (NaN = leave). In place. */
export function restoreKept(grid: Float32Array, keep: Float32Array): number {
  let n = 0
  for (let k = 0; k < grid.length; k++) if (!Number.isNaN(keep[k])) { grid[k] = keep[k]; n++ }
  return n
}

/**
 * The surface-mosaic clean-up (despeckle, outlier clamp, lower envelope) for
 * the Terrarium FILL of a merge, run before blending so the chosen source's
 * samples are never touched by it.
 */
export function cleanFill(fill: Float32Array, W: number, metresPerPixel: number, envelope = true): void {
  despeckleHeightGrid(fill, W, W)
  clampHeightGrid(fill)
  if (envelope) lowerEnvelope(fill, W, W, metresPerPixel)
  // Terrarium is ~30 m data stretched over a finer grid: its tile pixels and
  // the envelope's plateaus show as stair-steps of several metres. Smooth
  // over its native cell, which removes no relief it really resolves.
  boxBlur(fill, W, Math.max(1, Math.round(FILL_NATIVE_M / metresPerPixel)))
}

/** Native resolution of the Terrarium fill, metres. */
const FILL_NATIVE_M = 30
