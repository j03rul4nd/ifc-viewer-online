// ─── dutch-gable ──────────────────────────────────────────────────────────────
// The wall a narrow Dutch house raises before its roof: a spout, steps, a neck or a bell,
// edged in pale stone, with the loft door in it and the beam the furniture is hoisted by.
//
// Which one a house has is nowhere mapped: seeded by its id, an ESTIMATE.
//
// PURE: metres round the building's centre, up from its ground.

import type { P2, RGB, Soup } from './building-soup'
import { faceTriangles, type P3 } from './roof-form'

export type DutchGable = 'spout' | 'step' | 'neck' | 'bell'
export const DUTCH_GABLES: ReadonlyArray<DutchGable> = ['neck', 'spout', 'bell', 'step', 'neck', 'bell']

/** Right half of the outline from the eaves up, as (metres from the axis, metres over the eaves). It always hides the roof behind. */
export function gableOutline(kind: DutchGable, wide: number, rise: number): Array<[number, number]> {
  const w = wide / 2
  if (kind === 'step') {
    const n = Math.max(3, Math.min(5, Math.round(rise / 0.75))), top = Math.max(0.42, w / (n + 1)), out: Array<[number, number]> = [[w, 0]]
    for (let k = 0; k < n; k++) {
      const x = w + ((top - w) * k) / (n - 1), next = w + ((top - w) * (k + 1)) / (n - 1), y = k === n - 1 ? rise + 0.55 : Math.max(0.3, rise * (1 - next / w)) + 0.28
      out.push([x, y]); if (k < n - 1) out.push([next, y])
    }
    return out
  }
  if (kind === 'spout') {
    const t = Math.min(0.42, w * 0.25)
    return [[w, 0], [w, 0.22], [t, rise * (1 - t / w) + 0.24], [t, rise + 0.5]]
  }
  if (kind === 'neck') {
    const t = Math.max(0.85, w * 0.46), up = rise * 0.86, out: Array<[number, number]> = [[w, 0], [w, 0.34]]
    // The scrolls that fill the corners, hollow side up.
    const y0 = 0.34, y1 = Math.max(rise * (1 - t / w) + 0.3, up * 0.62)
    for (let k = 1; k <= 5; k++) { const a = (k / 5) * (Math.PI / 2); out.push([w + (t - w) * Math.sin(a), Math.max(rise * (1 - (w + (t - w) * Math.sin(a)) / w) + 0.12, y0 + (y1 - y0) * (1 - Math.cos(a)))]) }
    out.push([t, up + 0.35], [t + 0.14, up + 0.35], [t + 0.14, up + 0.5], [0.12, rise + 0.75])
    return out
  }
  const t = Math.max(0.7, w * 0.36), out: Array<[number, number]> = [[w, 0], [w, 0.3]]
  for (let k = 1; k <= 7; k++) {
    // Hollow at the foot, round at the shoulder.
    const s = k / 7, x = w + (t - w) * Math.sin((s * Math.PI) / 2) ** 0.8
    out.push([x, Math.max(rise * (1 - x / w) + 0.14, 0.3 + (rise * 0.92 - 0.3) * s * s)])
  }
  for (const a of [0.35, 0.7, 1.05, 1.4]) out.push([t * Math.cos(a), rise * 0.92 + 0.62 * Math.sin(a)])
  return out
}

/** Raise it on the wall from `a` to `b` (outside on the right hand). */
export function dutchGable(s: Soup, a: P2, b: P2, eaveM: number, rise: number, kind: DutchGable, wall: RGB, trim: RGB): void {
  const l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = { x: u.y, y: -u.x }
  const half = gableOutline(kind, l, rise)
  const line: Array<[number, number]> = [...half, ...half.slice().reverse().map(([x, y]): [number, number] => [-x, y])]
  const P = (x: number, out: number, z: number): P3 => [a.x + u.x * (l / 2 + x) + n.x * out, a.y + u.y * (l / 2 + x) + n.y * out, eaveM + z]
  const f = 0.05, k = -0.27, poly = line.map(([x, y]): P3 => [x, y, 0])
  const face = (out: number, back: boolean, t: RGB): void => {
    for (const [i, j, m] of faceTriangles(poly)) {
      const [p, q, r] = [poly[i], poly[j], poly[m]].map(([x, y]) => P(x, out, y))
      const v: P3 = back ? [-n.x, -n.y, 0] : [n.x, n.y, 0]
      if (back) s.tri(p, r, q, v, t); else s.tri(p, q, r, v, t)
    }
  }
  face(f, false, wall); face(k, true, wall)
  // Stone along the edge, standing out a little on both faces.
  const e = 0.13
  for (let i = 0; i + 1 < line.length; i++) {
    const [x0, y0] = line[i], [x1, y1] = line[i + 1]
    const d = Math.hypot(x1 - x0, y1 - y0)
    if (d < 0.02) continue
    s.quad(P(x0, f + 0.05, y0), P(x0, k - 0.02, y0), P(x1, k - 0.02, y1), P(x1, f + 0.05, y1), trim)
    if (i === 0 || i === line.length - 2) continue
    const ix = -(y1 - y0) / d * e, iy = ((x1 - x0) / d) * e
    s.quad(P(x0, f + 0.05, y0), P(x1, f + 0.05, y1), P(x1 + ix, f + 0.05, y1 + iy), P(x0 + ix, f + 0.05, y0 + iy), trim)
  }
  // The loft: a door, and the beam over it.
  const dw = Math.min(0.55, l * 0.11), z0 = 0.25, z1 = Math.min(z0 + 1.7, rise * 0.72)
  if (z1 - z0 < 0.8) return
  const pane: RGB = [0.028, 0.034, 0.04]
  const rect = (w: number, lo: number, hi: number, out: number, t: RGB): void => s.quad(P(-w, out, lo), P(w, out, lo), P(w, out, hi), P(-w, out, hi), t)
  rect(dw + 0.12, z0 - 0.1, z1 + 0.12, f + 0.03, trim); rect(dw, z0, z1, f + 0.045, pane)
  rect(0.03, z0, z1, f + 0.055, trim); s.quad(P(-dw, f + 0.055, (z0 + z1) / 2 - 0.03), P(dw, f + 0.055, (z0 + z1) / 2 - 0.03), P(dw, f + 0.055, (z0 + z1) / 2 + 0.03), P(-dw, f + 0.055, (z0 + z1) / 2 + 0.03), trim)
  const m = P(0, 0.4, 0)
  s.box({ x: m[0], y: m[1] }, n, 0.5, 0.07, eaveM + z1 + 0.24, eaveM + z1 + 0.42, [0.09, 0.075, 0.06])
}
