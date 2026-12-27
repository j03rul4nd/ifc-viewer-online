// ─── gsi-laser ────────────────────────────────────────────────────────────────
// The ground of Japan from its 5 m laser survey (GSI 標高タイル DEM5A) where the
// site is, and from the 10 m model of the 1:25 000 map (DEM10B) round it.
//
// Why: DEM10B is read off contour lines. Compared on 27 December 2026 over the
// nine tiles round each place, it stands 2 to 5 m off the laser at the Kamo in
// Kyoto and in Shinjuku and up to 10 m at Hakuba, and it draws a river between
// walls level with the streets beside it.
//
// NOT MORE REQUESTS THAN BEFORE. The patch is 3 × 3 tiles of z14; a laser tile is
// z15 and covers a quarter of one. So the four of them round the site, some two
// kilometres across, and the rest from the four z13 tiles that cover the patch:
// eight instead of nine. A z13 sample is as wide as a step of the relief's mesh,
// so nothing is lost there. Only where a laser tile does not exist is one more
// asked for, the z14 tile it would have replaced, and what does not exist is
// remembered. Where none exists the patch is the nine tiles it always was.
//
// The laser has no data over water, nor beyond the survey: there the 10 m model is
// taken, shifted to meet the laser at the edge and eased back over BLEND_M.
//
// PURE but for the two functions that remember.

import { blendWithFill } from './elevation/patch-merge'

export const GSI_DEM5A_URL = 'https://cyberjapandata.gsi.go.jp/xyz/dem5a_png/{z}/{x}/{y}.png'
export const LASER_ZOOM = 15
/** The patch is of this zoom, and three tiles a side. */
export const LASER_PATCH_ZOOM = 14
const DIM = 256, W = 3 * DIM
/** From the laser's edge until the 10 m model is itself again. */
const BLEND_M = 250

export interface Tile { x: number; y: number }
export const laserKey = (t: Tile): string => `${t.x}/${t.y}`

/** The four laser tiles round a site (its fractional z14 tile), at least half a tile clear of it on every side. */
export function laserTiles(fx14: number, fy14: number): Tile[] {
  const x = Math.round(fx14 * 2) - 1, y = Math.round(fy14 * 2) - 1
  return [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }]
}

/** The z13 tiles under the 3 × 3 patch round (cx, cy). */
export function wideTiles(cx: number, cy: number): Tile[] {
  const x = (cx - 1) >> 1, y = (cy - 1) >> 1
  return [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }]
}

/** Metres, or NaN where the survey has nothing: water, or land it did not fly over. */
export function decodeLaser(r: number, g: number, b: number, a: number): number {
  const v = r * 65536 + g * 256 + b
  return a === 0 || v === 0x800000 ? NaN : (v < 0x800000 ? v : v - 0x1000000) * 0.01
}

/** The four wide tiles, in `wideTiles` order, brought to the patch's own samples. */
export function layWide(out: Float32Array, tiles: ReadonlyArray<Float32Array>, cx: number, cy: number): void {
  const ox = ((cx - 1) & 1) * DIM, oy = ((cy - 1) & 1) * DIM, side = 2 * DIM
  const at = (x: number, y: number): number => tiles[(y >= DIM ? 2 : 0) + (x >= DIM ? 1 : 0)][(y % DIM) * DIM + (x % DIM)]
  for (let j = 0; j < W; j++) {
    const v = Math.min(side - 1, Math.max(0, (oy + j + 0.5) / 2 - 0.5)), y0 = Math.floor(v), y1 = Math.min(side - 1, y0 + 1), ty = v - y0
    for (let i = 0; i < W; i++) {
      const u = Math.min(side - 1, Math.max(0, (ox + i + 0.5) / 2 - 0.5)), x0 = Math.floor(u), x1 = Math.min(side - 1, x0 + 1), tx = u - x0
      out[j * W + i] = (at(x0, y0) * (1 - tx) + at(x1, y0) * tx) * (1 - ty) + (at(x0, y1) * (1 - tx) + at(x1, y1) * tx) * ty
    }
  }
}

/** Where a laser tile lies in the patch. */
const place = (t: Tile, cx: number, cy: number): { ox: number; oy: number } => ({ ox: (t.x - (cx - 1) * 2) * (DIM / 2), oy: (t.y - (cy - 1) * 2) * (DIM / 2) })

/** One laser tile into the patch, two by two samples to one: their mean, so a wall does not come and go between them. */
export function layLaser(out: Float32Array, data: ArrayLike<number>, t: Tile, cx: number, cy: number): void {
  const { ox, oy } = place(t, cx, cy)
  for (let j = 0; j < DIM / 2; j++) for (let i = 0; i < DIM / 2; i++) {
    if (ox + i < 0 || oy + j < 0 || ox + i >= W || oy + j >= W) continue
    let sum = 0, n = 0
    for (let q = 0; q < 4; q++) {
      const o = ((j * 2 + (q >> 1)) * DIM + i * 2 + (q & 1)) * 4, h = decodeLaser(data[o], data[o + 1], data[o + 2], data[o + 3])
      if (h === h) { sum += h; n++ }
    }
    if (n >= 2) out[(oy + j) * W + ox + i] = sum / n
  }
}

/** A tile at the rim of the survey holds a corner of ground and nothing else: less than this is no tile. */
const ENOUGH = 0.2
export function worthLaying(data: ArrayLike<number>): boolean {
  let n = 0, all = 0
  for (let o = 0; o < data.length; o += 4 * 37) { all++; if (!Number.isNaN(decodeLaser(data[o], data[o + 1], data[o + 2], data[o + 3]))) n++ }
  return n >= all * ENOUGH
}

/** The laser (NaN where it has nothing; `tiles` are those laid) over the 10 m model, in place, without a step between them. */
export function joinLaser(laser: Float32Array, wide: Float32Array, pxM: number, tiles: ReadonlyArray<Tile>, cx: number, cy: number): void {
  // The sea is nothing in both: it stays at 0 up to the quay instead of taking the quay's height.
  for (let k = 0; k < laser.length; k++) if (laser[k] !== laser[k] && Math.abs(wide[k]) < 0.3) laser[k] = 0
  const band = Math.max(4, Math.round(BLEND_M / pxM))
  // Water inside the survey first, by itself: it goes down with its banks, all the way across.
  const inside = Float32Array.from(wide)
  for (const t of tiles) {
    const { ox, oy } = place(t, cx, cy)
    for (let y = Math.max(0, oy); y < Math.min(W, oy + DIM / 2); y++) inside.set(laser.subarray(y * W + ox, y * W + Math.min(W, ox + DIM / 2)), y * W + ox)
  }
  blendWithFill(inside, wide, W, band, { easeSource: false })
  for (const t of tiles) {
    const { ox, oy } = place(t, cx, cy)
    for (let y = Math.max(0, oy); y < Math.min(W, oy + DIM / 2); y++) laser.set(inside.subarray(y * W + ox, y * W + Math.min(W, ox + DIM / 2)), y * W + ox)
  }
  blendWithFill(laser, wide, W, band, { easeSource: false, shiftFar: false })
}

// ── What does not exist ───────────────────────────────────────────────────────

const STORE = 'ifc-geo-no-laser', KEEP_MS = 90 * 86_400_000, MOST = 400
let missing: Map<string, number> | null = null
/** Laser tiles known not to exist. The survey grows, so they are asked for again after three months. */
export function missingLaser(now = Date.now()): string[] {
  if (!missing) {
    missing = new Map()
    try { for (const [k, at] of JSON.parse(localStorage.getItem(STORE) ?? '[]') as Array<[string, number]>) missing.set(k, at) } catch { /* no store, or not ours: asked once more */ }
  }
  return [...missing].filter(([, at]) => now - at < KEEP_MS).map(([k]) => k)
}
export function rememberMissingLaser(keys: ReadonlyArray<string>, now = Date.now()): void {
  if (keys.length === 0) return
  const kept = new Set(missingLaser(now))
  for (const k of [...missing!.keys()]) if (!kept.has(k)) missing!.delete(k)
  for (const k of keys) missing!.set(k, now)
  try { localStorage.setItem(STORE, JSON.stringify([...missing!].slice(-MOST))) } catch { /* for this visit only */ }
}
/** For tests. */
export function forgetMissingLaser(): void { missing = null }
