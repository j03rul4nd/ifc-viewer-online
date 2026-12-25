// ─── What is covered, and what is seen from there ────────────────────────────
// Pure, over the pixels of a whole turn. A cover goes into the picture that is
// given away as one flat colour: nothing of what was under it is in the file.

import type { Gaze } from './sphere'

/** Degrees from the middle of the picture, over its horizon, and how wide. So it stays in its place if the direction of the picture is corrected. `proof` null: in all the walk, as the one that carries the camera. */
export interface Cover { proof: string | null; deg: number; up: number; r: number }
/** What is shown to somebody else: some pictures, with which way they look at first and what is said of them. */
export interface Show { picks: Array<{ proof: string; deg: number; up: number; field: number; text: string }>; covers: Cover[] }
export const NO_SHOW: Show = { picks: [], covers: [] }
export const MOST_PICKS = 20

const R = Math.PI / 180
export const coversOf = (l: readonly Cover[], proof: string): Cover[] => l.filter((c) => c.proof === null || c.proof === proof)
/** Degrees between two directions. */
export const angle = (a: { deg: number; up: number }, b: { deg: number; up: number }): number => Math.acos(Math.max(-1, Math.min(1, Math.sin(a.up * R) * Math.sin(b.up * R) + Math.cos(a.up * R) * Math.cos(b.up * R) * Math.cos((a.deg - b.deg) * R)))) / R

export function cover(px: Uint8ClampedArray, w: number, h: number, covers: readonly Cover[]): void {
  for (const c of covers) {
    const y0 = Math.max(0, Math.floor((0.5 - (c.up + c.r) / 180) * h)), y1 = Math.min(h - 1, Math.ceil((0.5 - (c.up - c.r) / 180) * h)), sum = [0, 0, 0], at: number[] = []
    for (let y = y0; y <= y1; y++) for (let x = 0; x < w; x++) {
      if (angle({ deg: ((x + 0.5) / w - 0.5) * 360, up: (0.5 - (y + 0.5) / h) * 180 }, c) > c.r) continue
      const i = (y * w + x) * 4; at.push(i); for (let k = 0; k < 3; k++) sum[k] += px[i + k]
    }
    for (const i of at) for (let k = 0; k < 3; k++) px[i + k] = sum[k] / at.length
  }
}

/** The part that is seen looking that way, as a plain picture. `g.deg`: from the middle of the picture. */
export function seenFrom(px: Uint8ClampedArray, w: number, h: number, g: Gaze, out: { w: number; h: number }): Uint8ClampedArray<ArrayBuffer> {
  const r = new Uint8ClampedArray(out.w * out.h * 4), k = Math.tan((g.field * R) / 2), c = Math.cos(g.up * R), s = Math.sin(g.up * R), shape = out.w / out.h
  for (let j = 0; j < out.h; j++) for (let i = 0; i < out.w; i++) {
    const a = ((i + 0.5) / out.w - 0.5) * 2 * k * shape, b = (0.5 - (j + 0.5) / out.h) * 2 * k, up = b * c + s, z = c - b * s
    const u = ((((0.5 + (Math.atan2(a, z) + g.deg * R) / (2 * Math.PI)) % 1) + 1) % 1) * w - 0.5, v = Math.max(0, Math.min(h - 1, (0.5 - Math.atan2(up, Math.hypot(a, z)) / Math.PI) * h - 0.5))
    const x0 = Math.floor(u), y0 = Math.floor(v), fx = u - x0, fy = v - y0, xa = ((x0 % w) + w) % w, xb = (xa + 1) % w, y1 = Math.min(h - 1, y0 + 1), o = (j * out.w + i) * 4
    for (let q = 0; q < 3; q++) r[o + q] = (px[(y0 * w + xa) * 4 + q] * (1 - fx) + px[(y0 * w + xb) * 4 + q] * fx) * (1 - fy) + (px[(y1 * w + xa) * 4 + q] * (1 - fx) + px[(y1 * w + xb) * 4 + q] * fx) * fy
    r[o + 3] = 255
  }
  return r
}

/** Half of what is kept is thrown away before trusting it: another version may have written it. */
export function showOf(v: unknown): Show {
  const s = v as Partial<Show> | undefined, n = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
  return { picks: (Array.isArray(s?.picks) ? s.picks : []).filter((p) => p && typeof p.proof === 'string' && n(p.deg) && n(p.up) && n(p.field)).map((p) => ({ ...p, text: typeof p.text === 'string' ? p.text : '' })).slice(0, MOST_PICKS), covers: (Array.isArray(s?.covers) ? s.covers : []).filter((c) => c && (c.proof === null || typeof c.proof === 'string') && n(c.deg) && n(c.up) && n(c.r)) }
}
