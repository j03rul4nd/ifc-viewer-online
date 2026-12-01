// ─── elevation/patch-merge ────────────────────────────────────────────────────
// Merge a partial DEM (a user file or an IGN tile smaller than the terrain
// patch) with a full-coverage fill (Terrarium). Pure, worker-safe.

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

/**
 * NaN cells take the fill, shifted by the mean (source − fill) over the seam
 * so both surfaces meet; valid cells within `band` cells of a hole ease
 * linearly into the shifted fill. In place. Returns the shift, metres.
 */
export function blendWithFill(g: Float32Array, fill: Float32Array, W: number, band: number): number {
  // Chamfer distance (cells) from every valid cell to the nearest hole.
  const d = new Float32Array(g.length)
  for (let k = 0; k < g.length; k++) d[k] = Number.isNaN(g[k]) ? 0 : 1e9
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x
    if (x > 0) d[k] = Math.min(d[k], d[k - 1] + 1)
    if (y > 0) d[k] = Math.min(d[k], d[k - W] + 1)
  }
  for (let y = W - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const k = y * W + x
    if (x < W - 1) d[k] = Math.min(d[k], d[k + 1] + 1)
    if (y < W - 1) d[k] = Math.min(d[k], d[k + W] + 1)
  }
  let sum = 0
  let cnt = 0
  for (let k = 0; k < g.length; k++) {
    if (d[k] > 0 && d[k] <= band && !Number.isNaN(fill[k])) { sum += g[k] - fill[k]; cnt++ }
  }
  const offset = cnt ? sum / cnt : 0
  for (let k = 0; k < g.length; k++) {
    const f = fill[k] + offset
    if (d[k] === 0) g[k] = f
    else if (d[k] < band) { const w = d[k] / band; g[k] = g[k] * w + f * (1 - w) }
  }
  return offset
}
