// ─── mountain-picture ─────────────────────────────────────────────────────────
// The relief of the mountains as two pictures: which way every spot faces and whether
// it is a ridge or a gully, and where the sun reaches past the other mountains.
//
// Pure, no three.js: the first is made in the terrain worker (mountain-relief shows them).

/** Radii of the two scales a ridge and a gully are told apart at, metres. */
const FORM_NEAR_M = 70, FORM_FAR_M = 420

/** Climb inside the fine patch, a few kilometres wide, from which a site stands among mountains, metres. */
export const MONTANE_CLIMB_M = 280

/** Does the land round a site climb like a mountain's? A tower block's roof in a sample does not make one. */
export function isMontane(heights: ArrayLike<number>): boolean {
  let lo = Infinity, hi = -Infinity
  for (let i = 0; i < heights.length; i += 3) { const h = heights[i]; if (h < lo) lo = h; if (h > hi) hi = h }
  return hi - lo >= MONTANE_CLIMB_M
}

/** Mean over a square of ±r cells, by running sums: the cost does not grow with r. */
function boxMean(src: Float32Array, size: number, r: number): Float32Array {
  const mid = new Float32Array(src.length), out = new Float32Array(src.length)
  const cl = (v: number): number => (v < 0 ? 0 : v > size - 1 ? size - 1 : v)
  for (let y = 0; y < size; y++) {
    const o = y * size
    let sum = 0
    for (let k = -r; k <= r; k++) sum += src[o + cl(k)]
    for (let x = 0; x < size; x++) { mid[o + x] = sum / (2 * r + 1); sum += src[o + cl(x + r + 1)] - src[o + cl(x - r)] }
  }
  // Down the columns a whole row at a time: one column at a time misses the cache on every step.
  const sums = new Float64Array(size), n = 2 * r + 1
  for (let k = -r; k <= r; k++) { const o = cl(k) * size; for (let x = 0; x < size; x++) sums[x] += mid[o + x] }
  for (let y = 0; y < size; y++) {
    const o = y * size, add = cl(y + r + 1) * size, drop = cl(y - r) * size
    for (let x = 0; x < size; x++) { out[o + x] = sums[x] / n; sums[x] += mid[add + x] - mid[drop + x] }
  }
  return out
}

/**
 * RGBA per sample, row 0 north: normal east, normal north (0..255 = −1..1), form at the
 * near scale and at the far one (128 = even ground, more = ridge, less = gully).
 */
export function reliefPicture(heights: Float32Array, size: number, cellM: number): Uint8Array {
  const near = boxMean(heights, size, Math.max(1, Math.round(FORM_NEAR_M / cellM)))
  const far = boxMean(heights, size, Math.max(2, Math.round(FORM_FAR_M / cellM)))
  const out = new Uint8Array(size * size * 4)
  const byte = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v))
  for (let y = 0; y < size; y++) {
    const up = Math.max(0, y - 1) * size, dn = Math.min(size - 1, y + 1) * size, o = y * size
    for (let x = 0; x < size; x++) {
      const l = Math.max(0, x - 1), r = Math.min(size - 1, x + 1)
      const east = -(heights[o + r] - heights[o + l]) / (2 * cellM), north = -(heights[up + x] - heights[dn + x]) / (2 * cellM)
      const len = Math.sqrt(east * east + north * north + 1), k = (o + x) * 4, h = heights[o + x]
      out[k] = byte((east / len) * 127.5 + 127.5)
      out[k + 1] = byte((north / len) * 127.5 + 127.5)
      out[k + 2] = byte(128 + (h - near[o + x]) * 9)
      out[k + 3] = byte(128 + (h - far[o + x]) * 1.5)
    }
  }
  return out
}

/** Direction TO the sun: east, north, up. */
export interface SunEnu { e: number; n: number; u: number }

/**
 * Where the sun reaches, 0 (in another mountain's shade) to 255. One sweep away from the
 * sun: the height of the shadow over each cell is that of the cell before it, less what
 * the ray falls on the way. The edge is soft over a few metres of height, as the sun's
 * own width makes it at such distances.
 */
export function castShade(heights: Float32Array, size: number, cellM: number, sun: SunEnu): Uint8Array {
  const out = new Uint8Array(size * size)
  const flat = Math.hypot(sun.e, sun.n)
  if (sun.u <= 0.01) return out
  if (flat < 1e-3) return out.fill(255)
  // The ray goes on by one row or one column a step, along its longer axis. Rows run south.
  const dx = -sun.e / flat, dy = sun.n / flat, alongY = Math.abs(dy) >= Math.abs(dx)
  const main = alongY ? dy : dx, side = (alongY ? dx : dy) / Math.abs(main)
  const fall = (cellM / Math.abs(main)) * (sun.u / flat)
  const step = main > 0 ? 1 : -1
  let prev = new Float32Array(size).fill(-Infinity), next = new Float32Array(size)
  const shift = Math.floor(-side), f = -side - shift
  for (let i = 0, a = step > 0 ? 0 : size - 1; i < size; i++, a += step) {
    for (let b = 0; b < size; b++) {
      const k = alongY ? a * size + b : b * size + a, h = heights[k]
      const p = b + shift, q = p + 1
      const sp = p >= 0 && p < size ? prev[p] : -Infinity, sq = q >= 0 && q < size ? prev[q] : -Infinity
      const over = (sp === -Infinity ? sq : sq === -Infinity ? sp : sp * (1 - f) + sq * f) - fall
      const under = (over - h) / 22
      out[k] = under <= -0.25 ? 255 : under >= 1 ? 0 : Math.round(255 * (1 - (under + 0.25) / 1.25))
      next[b] = over > h ? over : h
    }
    const t = prev; prev = next; next = t
  }
  return out
}
