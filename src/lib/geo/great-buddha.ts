// ─── great-buddha ─────────────────────────────────────────────────────────────
// THE GREAT SEATED FIGURE of a temple: a Buddha or a Kannon many metres high, on a hall or a
// terrace of its own. The map gives where, how high, of what and which way it looks; the
// figure is a TYPICAL one of its kind and no portrait of that statue.
//
// Its front is −y, its foot on the ground, like everything of japanese-kit.

import type { RGB } from './building-soup'
import { Kit, TONE, type P3 } from './japanese-kit'

export type GreatFigure = 'kannon' | 'buddha'
const WHITE: RGB = [0.60, 0.585, 0.54], BRONZE: RGB = [0.150, 0.215, 0.175]
const shade = (t: RGB, k: number): RGB => [t[0] * k, t[1] * k, t[2] * k]

/** One level of the figure: height, half width, half depth, how far forward (−y), folds. Shares of the height. */
type Ring = readonly [z: number, rx: number, ry: number, y: number, fold?: number]

function loft(k: Kit, H: number, rings: ReadonlyArray<Ring>, n: number, t: RGB, x0 = 0): void {
  const at = (r: Ring, i: number): P3 => { const a = (i / n) * 2 * Math.PI, f = 1 + (r[4] ?? 0) * Math.cos(a * 11); return [(x0 + Math.cos(a) * r[1] * f) * H, (r[3] + Math.sin(a) * r[2] * f) * H, r[0] * H] }
  const normal = (j: number, i: number): P3 => {
    const lo = rings[Math.max(0, j - 1)], hi = rings[Math.min(rings.length - 1, j + 1)], r = rings[j], a = at(r, i - 1), b = at(r, i + 1), c = at(lo, i), d = at(hi, i)
    const u: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v: P3 = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], q: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q) || 1
    return [q[0] / l, q[1] / l, q[2] / l]
  }
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) {
    const a = at(rings[j], i), b = at(rings[j], i + 1), c = at(rings[j + 1], i + 1), d = at(rings[j + 1], i), na = normal(j, i), nb = normal(j, i + 1), nc = normal(j + 1, i + 1), nd = normal(j + 1, i)
    k.smooth(a, b, c, na, nb, nc, t); k.smooth(a, c, d, na, nc, nd, t)
  }
}

/** `heightM` in all; `w`, `d` the outline the map gives it. */
export function greatBuddha(figure: GreatFigure, heightM: number, w: number, d: number, bronze: boolean, skirtM: number, fine: boolean): Kit {
  const k = new Kit(), H = heightM, t = bronze ? BRONZE : WHITE, n = fine ? 36 : 16, folds = fine ? 0.018 : 0, low = shade(t, 0.80)
  // What it sits on: a hall of its own under the great ones, else a stone terrace.
  const base = H > 16 ? 0.17 : 0.09, hw = Math.min(w / 2, H * 0.42), hd = Math.min(d / 2, H * 0.40)
  k.beam(0, 0, hw, hd, -skirtM, base * H * 0.86, bronze ? TONE.stone : shade(WHITE, 0.92))
  k.beam(0, 0, hw * 1.04, hd * 1.04, base * H * 0.86, base * H, bronze ? TONE.stoneDark : shade(WHITE, 0.82))
  if (H > 16) {
    // The way in, and pilasters round the hall.
    k.beam(0, -hd - 0.12, hw * 0.24, 0.14, 0, base * H * 0.66, TONE.inside)
    for (const e of [-1, 1]) k.beam(e * hw * 0.27, -hd - 0.2, hw * 0.035, 0.22, 0, base * H * 0.72, shade(WHITE, 0.86))
    k.beam(0, -hd - 0.35, hw * 0.34, 0.5, base * H * 0.70, base * H * 0.78, shade(WHITE, 0.8))
    if (fine) for (const e of [-1, 1]) for (const x of [0.5, 0.74, 0.97]) k.beam(e * hw * x, -hd - 0.06, hw * 0.022, 0.08, 0, base * H * 0.86, shade(WHITE, 0.82))
  }
  // The lotus: two rows of petals.
  const L = Math.min(hw, hd * 1.15) / H
  loft(k, H, [[base, L * 0.70, L * 0.60, 0], [base + 0.018, L * 0.92, L * 0.80, 0, 0.045], [base + 0.036, L * 0.98, L * 0.86, 0, 0.07], [base + 0.045, L * 0.86, L * 0.74, 0]], n, low)
  const z = base + 0.04, s = 1 - z, at = (v: number): number => z + v * s
  // Crossed legs under the robe, then the body, a little back from them.
  loft(k, H, [[at(0), 0.285, 0.205, -0.03, folds], [at(0.045), 0.315, 0.225, -0.035, folds * 1.6], [at(0.10), 0.300, 0.210, -0.03, folds * 2], [at(0.155), 0.245, 0.170, -0.01, folds], [at(0.19), 0.180, 0.130, 0.01], [at(0.20), 0.02, 0.02, 0.01]], n, t)
  loft(k, H, [[at(0.12), 0.170, 0.130, 0.025, folds], [at(0.26), 0.150, 0.112, 0.03, folds], [at(0.40), 0.158, 0.108, 0.032, folds * 0.6], [at(0.50), 0.178, 0.104, 0.035], [at(0.56), 0.172, 0.092, 0.036], [at(0.60), 0.112, 0.070, 0.034], [at(0.625), 0.056, 0.052, 0.028], [at(0.66), 0.050, 0.048, 0.022]], n, t)
  // The arms: down from the shoulders, the hands in the lap.
  for (const e of [-1, 1]) {
    const p = (x: number, y: number, v: number): P3 => [e * x * H, y * H, at(v) * H]
    const limb = (a: P3, b: P3, r0: number, r1: number): void => { const m = 6; for (let i = 0; i < m; i++) { const f = i / m, g = (i + 1) / m; k.bar([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f], [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g, a[2] + (b[2] - a[2]) * g], (r0 + (r1 - r0) * f) * H, (r0 + (r1 - r0) * f) * H, t) } }
    loft(k, H, [[at(0.20), 0.062, 0.080, -0.02, folds], [at(0.32), 0.058, 0.068, 0.012, folds], [at(0.46), 0.050, 0.058, 0.032], [at(0.55), 0.036, 0.046, 0.036], [at(0.575), 0.006, 0.010, 0.036]], Math.max(10, n >> 1), t, e * 0.168)
    limb(p(0.175, -0.03, 0.235), p(0.035, -0.150, 0.215), 0.062, 0.040)
  }
  k.beam(0, -0.155 * H, 0.055 * H, 0.030 * H, at(0.185) * H, at(0.222) * H, t)
  // The head: the face looks a little down.
  const head: Ring[] = [[at(0.645), 0.030, 0.036, -0.002], [at(0.665), 0.056, 0.060, 0.000], [at(0.70), 0.072, 0.074, 0.004], [at(0.755), 0.079, 0.080, 0.008], [at(0.80), 0.074, 0.076, 0.012], [at(0.835), 0.052, 0.056, 0.014], [at(0.85), 0.006, 0.006, 0.014]]
  loft(k, H, head, Math.max(14, n >> 1), t)
  for (const e of [-1, 1]) k.beam(e * 0.081 * H, 0.012 * H, 0.008 * H, 0.013 * H, at(0.675) * H, at(0.765) * H, low)
  if (fine) {
    const y = -0.073 * H, f = (v: number): number => at(v) * H
    k.beam(0, y - 0.003 * H, 0.008 * H, 0.010 * H, f(0.715), f(0.750), t) // nose
    for (const e of [-1, 1]) k.beam(e * 0.030 * H, y + 0.004 * H, 0.015 * H, 0.006 * H, f(0.745), f(0.7495), shade(t, 0.45)) // eyes, half shut
    k.beam(0, y + 0.002 * H, 0.014 * H, 0.006 * H, f(0.698), f(0.7015), shade(t, 0.55))
  }
  if (figure === 'kannon') {
    // A veil over a high crown, falling behind the shoulders.
    loft(k, H, [[at(0.40), 0.145, 0.050, 0.110, folds * 1.5], [at(0.55), 0.150, 0.056, 0.095, folds * 1.5], [at(0.66), 0.112, 0.066, 0.055, folds], [at(0.76), 0.095, 0.072, 0.036], [at(0.86), 0.076, 0.070, 0.026], [at(0.955), 0.040, 0.042, 0.022], [at(0.985), 0.004, 0.004, 0.022]], n, shade(t, 1.03))
    loft(k, H, [[at(0.815), 0.076, 0.074, 0.008], [at(0.85), 0.070, 0.068, 0.006, 0.03], [at(0.90), 0.046, 0.046, 0.008, 0.05], [at(0.935), 0.004, 0.004, 0.010]], Math.max(14, n >> 1), low)
  } else loft(k, H, [[at(0.80), 0.081, 0.083, 0.014, fine ? 0.03 : 0], [at(0.84), 0.062, 0.064, 0.016, fine ? 0.03 : 0], [at(0.875), 0.044, 0.046, 0.018], [at(0.93), 0.038, 0.040, 0.018], [at(0.965), 0.004, 0.004, 0.018]], Math.max(14, n >> 1), low)
  return k
}
