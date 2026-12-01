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
 *  - source cells within band/4 of a hole ease into the corrected fill.
 *
 * Returns the mean offset (source − fill along the seam), metres.
 */
export function blendWithFill(g: Float32Array, fill: Float32Array, W: number, band: number): number {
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
  boxBlur(rm, W, rad)
  boxBlur(m, W, rad)
  // The spread residual is smooth, so it only approximately equals the
  // source at the seam: ease the source into it over band/4 cells.
  const inner = Math.max(2, band / 4)
  for (let k = 0; k < N; k++) {
    const local = m[k] > 1e-6 ? rm[k] / m[k] : offset
    if (isHole[k]) {
      const t = Math.min(1, dToSource[k] / band)
      g[k] = fill[k] + local * (1 - t) + offset * t
    } else if (dToHole[k] < inner) {
      const w = dToHole[k] / inner
      g[k] = g[k] * w + (fill[k] + local) * (1 - w)
    }
  }
  return offset
}
