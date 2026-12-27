// ─── room-indoors ─────────────────────────────────────────────────────────────
// Which cells of a house are indoors, so that its lamps light the stair and the corridor
// and leave the street front to the sun.
//
// A station under the ground is all indoors. A house is not: its volume holds the street
// in front, the balconies, the light wells. Outdoors is what the sky reaches, and a few
// metres on under a roof or a gallery; walls, slabs, windows and doors stop it. What is
// left is indoors, and the more so the farther it lies from a window.
//
// PURE. Cells are x + nx · (y + ny · z), y up, as in room-light-bake.

/** Under a roof without walls the daylight goes this far whole, and this far at all, metres. */
export const OPEN_M = 3, FADE_M = 8
/** By a window half of the light is still the day's; this far from one hardly any is. */
export const BY_WINDOW = 0.5, WINDOW_M = 7

/** 0 outdoors to 255 well inside, for every cell. `shell`: windows and doors, which light passes and the open air does not. */
export function markIndoors(solid: Uint8Array, shell: Uint8Array, cells: readonly [number, number, number], cellM: number): Uint8Array {
  const [nx, ny, nz] = cells, nxy = nx * ny, n = nxy * nz
  const far = 65535, out = new Uint16Array(n).fill(far), queue = new Int32Array(n)
  let end = 0
  const shut = (i: number): boolean => solid[i] !== 0 || shell[i] !== 0
  // The sky comes straight down until something stops it, and in from the sides of the volume.
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    for (let y = ny - 1; y >= 0; y--) {
      const i = x + nx * y + nxy * z
      if (shut(i)) { if (x > 0 && z > 0 && x < nx - 1 && z < nz - 1) break; continue }
      out[i] = 0; queue[end++] = i
    }
  }
  const spread = (dist: Uint16Array, from: number, limit: number, stops: (i: number) => boolean): void => {
    let last = from
    for (let q = 0; q < last; q++) {
      const i = queue[q], d = dist[i] + 1
      if (d > limit) continue
      const x = i % nx, y = ((i - x) / nx) % ny, z = Math.floor(i / nxy)
      for (let k = 0; k < 6; k++) {
        const j = k === 0 ? (x + 1 < nx ? i + 1 : -1) : k === 1 ? (x > 0 ? i - 1 : -1) : k === 2 ? (y + 1 < ny ? i + nx : -1) : k === 3 ? (y > 0 ? i - nx : -1) : k === 4 ? (z + 1 < nz ? i + nxy : -1) : (z > 0 ? i - nxy : -1)
        if (j < 0 || dist[j] !== far || stops(j)) continue
        dist[j] = d; queue[last++] = j
      }
    }
  }
  spread(out, end, Math.ceil(FADE_M / cellM), shut)
  // Through the windows, from every cell the open air reaches.
  const day = new Uint16Array(n).fill(far)
  let seeds = 0
  for (let i = 0; i < n; i++) if (out[i] !== far) { day[i] = 0; queue[seeds++] = i }
  spread(day, seeds, Math.ceil(WINDOW_M / cellM), (i) => solid[i] !== 0)
  const r = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    if (out[i] !== far) r[i] = Math.round(255 * Math.min(1, Math.max(0, (out[i] * cellM - OPEN_M) / (FADE_M - OPEN_M))))
    else if (!solid[i]) r[i] = day[i] === far ? 255 : Math.round(255 * (BY_WINDOW + (1 - BY_WINDOW) * Math.min(1, (day[i] * cellM) / WINDOW_M)))
  }
  return r
}
