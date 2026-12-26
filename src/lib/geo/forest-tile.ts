// ─── forest-tile ──────────────────────────────────────────────────────────────
// A square of fir wood seen from above, as a height map that repeats without a seam:
// what forest-shader walks a line of sight through. Invented (an estimate of how such a
// wood looks), the same every time.
//
// Pure: no three, no DOM.

/** Side of the square, metres. */
export const FOREST_TILE_M = 96
/** Height a full red channel stands for, metres. */
export const FOREST_TOP_M = 18
export const FOREST_TILE_PX = 512
/** Trees along a side: one every 4.4 m, a dense subalpine wood. */
const ROWS = 22

function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Side of the broadleaf wood's lattice: wider crowns, further apart. */
const PALE_ROWS = 17

/**
 * The same square as a wood of birches: round crowns that touch, some with two or three
 * heads. Same channels as `forestTile`, so one shader walks through either.
 */
export function birchTile(px = FOREST_TILE_PX): Uint8Array {
  const out = new Uint8Array(px * px * 4), top = new Float32Array(px * px)
  for (let i = 0; i < px * px; i++) { out[i * 4 + 2] = 128; out[i * 4 + 3] = 128 }
  const rnd = random(4711), cell = FOREST_TILE_M / PALE_ROWS, m = FOREST_TILE_M / px
  for (let j = 0; j < PALE_ROWS; j++) for (let i = 0; i < PALE_ROWS; i++) {
    const x0 = (i + 0.5 + (rnd() - 0.5) * 0.9) * cell, y0 = (j + 0.5 + (rnd() - 0.5) * 0.9) * cell
    const tall = 6.5 + 7 * Math.sqrt(rnd()), id = 1 + Math.floor(rnd() * 254), heads = 1 + Math.floor(rnd() * 3)
    for (let q = 0; q < heads; q++) {
      const a = rnd() * 6.283, out1 = q === 0 ? 0 : 1.3 + rnd() * 1.1
      const cx = x0 + Math.cos(a) * out1, cy = y0 + Math.sin(a) * out1, high = tall * (q === 0 ? 1 : 0.78 + 0.16 * rnd()), wide = tall * (0.17 + 0.08 * rnd()), turn = rnd() * 6.283
      const r = Math.ceil((wide * 1.25) / m)
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        const px0 = Math.floor(cx / m) + x, py0 = Math.floor(cy / m) + y
        const dx = (px0 + 0.5) * m - cx, dy = (py0 + 0.5) * m - cy, d = Math.hypot(dx, dy), w = Math.atan2(dy, dx)
        const t = d / (wide * (1 + 0.12 * Math.sin(w * 3 + turn) + 0.07 * Math.sin(w * 8 - turn)))
        if (t >= 1) continue
        const h = high * (1 - 0.5 * t * t + 0.03 * Math.sin(t * 17 + w * 5 + turn))
        const k = ((py0 % px) + px) % px * px + ((px0 % px) + px) % px
        if (h <= top[k]) continue
        top[k] = h
        const s = d > 1e-3 ? (t * 0.95) / d : 0
        out[k * 4] = Math.round(Math.min(1, h / FOREST_TOP_M) * 255); out[k * 4 + 1] = id
        out[k * 4 + 2] = Math.round(128 + dx * s * 126); out[k * 4 + 3] = Math.round(128 + dy * s * 126)
      }
    }
  }
  return out
}

/**
 * RGBA, `px` a side: height, which tree it is (0..1, for its colour and for thinning a
 * wood towards its edge), and which way the tree's side looks there (128 = straight up).
 */
export function forestTile(px = FOREST_TILE_PX): Uint8Array {
  const out = new Uint8Array(px * px * 4), top = new Float32Array(px * px)
  for (let i = 0; i < px * px; i++) { out[i * 4 + 2] = 128; out[i * 4 + 3] = 128 }
  const rnd = random(20261), cell = FOREST_TILE_M / ROWS, m = FOREST_TILE_M / px
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < ROWS; i++) {
    const cx = (i + 0.5 + (rnd() - 0.5) * 0.95) * cell, cy = (j + 0.5 + (rnd() - 0.5) * 0.95) * cell
    // Mostly grown trees, some young ones under them.
    const tall = 7 + 10.5 * Math.sqrt(rnd()), wide = tall * (0.145 + 0.05 * rnd()), id = 1 + Math.floor(rnd() * 254), turn = rnd() * 6.283
    const r = Math.ceil(wide * 1.2 / m)
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const px0 = Math.floor(cx / m) + x, py0 = Math.floor(cy / m) + y
      const dx = (px0 + 0.5) * m - cx, dy = (py0 + 0.5) * m - cy, d = Math.hypot(dx, dy)
      // Boughs stick out in a few directions, and lie in tiers.
      const ragged = 1 + 0.16 * Math.sin(Math.atan2(dy, dx) * 5 + turn), t = d / (wide * ragged)
      if (t >= 1) continue
      const tier = 0.035 * Math.sin(t * 26 + turn), h = tall * Math.min(1, Math.max(0.12, 1 - t * 0.86 + tier))
      const k = ((py0 % px) + px) % px * px + ((px0 % px) + px) % px
      if (h <= top[k]) continue
      top[k] = h
      const s = d > 1e-3 ? Math.min(1, 0.35 + t * 0.9) / d : 0
      out[k * 4] = Math.round(Math.min(1, h / FOREST_TOP_M) * 255); out[k * 4 + 1] = id
      out[k * 4 + 2] = Math.round(128 + dx * s * 126); out[k * 4 + 3] = Math.round(128 + dy * s * 126)
    }
  }
  return out
}
