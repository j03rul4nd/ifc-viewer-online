// ─── hall-roof ────────────────────────────────────────────────────────────────
// THE ROOF OF A SHOPPING CENTRE IS WHAT THE MAP SHOWS MOST OF IT. A hectare of
// one grey says "box"; a real one has its light over the mall (a ridge, a vault,
// a row of domes or north lights), machines in groups with the ducts that leave
// them, sheets welded in strips, paths to walk on, hatches, and often panels.
//
// Which of them a centre has is a GUESS off its number, the same every time; how
// much fits is measured on its own outline.
//
// PURE: metres in, triangles out.

import type { P2, RGB } from './building-soup'
import type { SkinSoup } from './skin-soup'

const GLASS: RGB = [0.050, 0.070, 0.088], GLASS_HIGH: RGB = [0.095, 0.140, 0.175], BAR: RGB = [0.50, 0.51, 0.52], KERB: RGB = [0.44, 0.44, 0.43]
const PLANT: RGB = [0.37, 0.38, 0.38], DARK: RGB = [0.09, 0.095, 0.10], DUCT: RGB = [0.47, 0.48, 0.49], PATH: RGB = [0.30, 0.30, 0.295], CELL: RGB = [0.028, 0.036, 0.062], CELL_HIGH: RGB = [0.050, 0.066, 0.105]
const dice = (seed: number, k: number): number => { const v = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }

/** The roof as its own axes see it: `at` is a point of it, `on` whether a square round one is all roof. */
export interface RoofPlan {
  u: P2
  at(a: number, b: number): P2
  on(a: number, b: number, r: number): boolean
  /** Where the light over the mall runs, and how long; `run` 0 without one. */
  light: { t: number; mid: number; run: number }
  s: readonly [number, number]
  t: readonly [number, number]
  z: number
  seed: number
  fine: boolean
}
type V = readonly [number, number, number]

/** Half the width of the light, by kind, so that machines keep clear of it. */
export const LIGHT_HALF_M = 3.2

export function hallLight(out: SkinSoup, r: RoofPlan): void {
  const { u, at, z, light } = r, { t, mid, run } = light
  if (run <= 0) return
  const kind = Math.floor(dice(r.seed, 71) * 4), v = (a: number, b: number, h: number): V => { const p = at(a, b); return [p.x, p.y, z + h] }
  const from = mid - run / 2, to = mid + run / 2
  if (kind === 2) {
    // Domes, each on its kerb.
    const n = Math.max(2, Math.floor(run / 7.6)), step = run / n, turns = r.fine ? 24 : 12, rows = r.fine ? 4 : 2, R = 2.55
    for (let i = 0; i < n; i++) {
      const c = from + (i + 0.5) * step, p = (k: number, q: number): V => { const w = (k * 2 * Math.PI) / turns, e = (q * Math.PI) / 2 / rows; return v(c + Math.cos(w) * R * Math.cos(e), t + Math.sin(w) * R * Math.cos(e), 0.55 + 1.25 * Math.sin(e)) }
      for (let k = 0; k < turns; k++) {
        const w = (j: number): P2 => at(c + Math.cos((j * 2 * Math.PI) / turns) * (R + 0.18), t + Math.sin((j * 2 * Math.PI) / turns) * (R + 0.18))
        out.wall(w(k), w(k + 1), z, z + 0.55, KERB)
        const [e, f] = [w(k), w(k + 1)]
        out.quad([e.x, e.y, z + 0.55], [f.x, f.y, z + 0.55], p(k + 1, 0), p(k, 0), BAR)
        for (let q = 0; q < rows; q++) out.quad(p(k, q), p(k + 1, q), p(k + 1, q + 1), p(k, q + 1), k % 2 ? GLASS : GLASS_HIGH, GLASS_HIGH)
      }
    }
    return
  }
  const parts = Math.max(3, Math.round(run / 3)), w = run / parts, half = kind === 1 ? 3 : 2.6
  out.box(at(mid, t), u, run / 2 + 0.2, half + 0.15, z, z + 0.5, KERB, DARK)
  if (kind === 3) {
    // North lights: glass that stands up, and a sheet that slopes away from it.
    for (let i = 0; i < parts; i++) {
      const a = from + i * w, b = a + w
      out.quad(v(a, t + half, 0.5), v(a, t - half, 0.5), v(a, t - half, 2.1), v(a, t + half, 2.1), GLASS, GLASS_HIGH)
      out.quad(v(a, t - half, 2.1), v(b, t - half, 0.5), v(b, t + half, 0.5), v(a, t + half, 2.1), DUCT)
      out.tri(v(a, t - half, 0.5), v(b, t - half, 0.5), v(a, t - half, 2.1), [-at(0, 1).x, -at(0, 1).y, 0], KERB)
      out.tri(v(b, t + half, 0.5), v(a, t + half, 0.5), v(a, t + half, 2.1), [at(0, 1).x, at(0, 1).y, 0], KERB)
      if (r.fine) for (const k of [-0.5, 0, 0.5]) out.box(at(a - 0.03, t + k * half), u, 0.03, 0.04, z + 0.5, z + 2.12, BAR)
      if (r.fine) out.box(at(a, t), u, 0.08, half, z + 2.06, z + 2.16, BAR)
    }
    return
  }
  // A ridge, or a vault: the same bays over another line.
  const steps = kind === 1 ? (r.fine ? 12 : 6) : 2, line = (k: number): readonly [number, number] => { const e = Math.PI * (k / steps); return kind === 1 ? [-Math.cos(e) * half, 0.5 + Math.sin(e) * 1.9] : [half * (k - 1), k === 1 ? 2 : 0.5] }
  for (let i = 0; i < parts; i++) for (let k = 0; k < steps; k++) {
    const a = from + i * w, b = a + w, [p, h0] = line(k), [q, h1] = line(k + 1)
    out.quad(v(a, t + q, h1), v(a, t + p, h0), v(b, t + p, h0), v(b, t + q, h1), i % 2 ? GLASS_HIGH : GLASS, GLASS_HIGH)
  }
  // The bars between the panes, which make it glass and not paint.
  for (let i = 0; i <= parts; i++) for (let k = 0; k < steps; k++) {
    const a = from + i * w, [p, h0] = line(k), [q, h1] = line(k + 1), e = 0.055
    out.quad(v(a - e, t + q, h1 + 0.05), v(a - e, t + p, h0 + 0.05), v(a + e, t + p, h0 + 0.05), v(a + e, t + q, h1 + 0.05), BAR)
  }
  for (const [e, o] of [[from, -1], [to, 1]] as const) for (let k = 0; k < steps; k++) { const [p, h0] = line(k), [q, h1] = line(k + 1); out.tri(v(e, t + p, h0), v(e, t + q, h1), v(e, t, 0.5), [u.x * o, u.y * o, 0], GLASS_HIGH) }
}

/** What stands beside the light: machines, their ducts, the panels, the paths and the hatches. */
export function hallPlant(out: SkinSoup, r: RoofPlan): void {
  const { u, at, on, z, light, seed } = r, side = light.t - r.t[0] > r.t[1] - light.t ? -1 : 1, run = Math.max(light.run, (r.s[1] - r.s[0]) * 0.5), from = light.mid - run / 2, v = { x: -u.y, y: u.x }
  const taken: Array<[number, number, number]> = []
  const free = (a: number, b: number, h: number): boolean => on(a, b, h) && taken.every(([c, d, e]) => Math.max(Math.abs(a - c), Math.abs(b - d)) > h + e)
  // Two or three groups of machines, each on its own frame with a duct out of it.
  const groups = 2 + Math.floor(dice(seed, 80) * 2)
  let made = 0
  for (let g = 0; g < groups; g++) for (let k = 0; k < 4 && made < 11; k++) {
    const a = from + (run * (g + 0.5)) / groups + (k % 2 ? 3 : -3) + (dice(seed, 90 + g) - 0.5) * 5, b = light.t + side * (LIGHT_HALF_M + 4.6 + Math.floor(k / 2) * 5.2)
    if (!free(a, b, 2.4)) continue
    made++; taken.push([a, b, 2.5])
    const big = dice(seed, 100 + g) < 0.4, h = big ? 2.5 : 1.8, c = at(a, b)
    out.box(c, u, 2.3, 1.1, z + 0.28, z + 0.28 + h, PLANT, PLANT)
    out.box(c, u, 2.2, 1.0, z, z + 0.28, DARK)
    if (r.fine) out.face(at(a - 2.2, b - side * 1.12), at(a + 2.2, b - side * 1.12), z + 0.6, z + h - 0.1, { kind: 'louvres', tone: DUCT, p: 0.14, q: 0.5, seed })
    for (const q of [-1.1, 1.1]) {
      if (!r.fine) { out.box(at(a + q, b), u, 0.7, 0.7, z + 0.28 + h, z + 0.5 + h, DARK); continue }
      // The fan in its ring.
      const m = at(a + q, b), top = z + 0.46 + h, rim = (j: number): P2 => { const w = (j * Math.PI) / 8; return { x: m.x + Math.cos(w) * 0.74, y: m.y + Math.sin(w) * 0.74 } }
      for (let j = 0; j < 16; j++) { out.wall(rim(j), rim(j + 1), z + 0.28 + h, top, BAR); out.tri([m.x, m.y, top - 0.06], [rim(j).x, rim(j).y, top], [rim(j + 1).x, rim(j + 1).y, top], [0, 0, 1], DARK) }
    }
    // The duct, down into the roof by the light.
    if (k < 2) out.box(at(a + 1.5, b - side * 2.4), v, 1.4, 0.32, z + 0.5, z + 1.15, DUCT)
  }
  // Panels on the wide side of a large roof: rows that lean to the sun, and stop where the roof does.
  if (dice(seed, 110) < 0.55) {
    const lean = v.y < 0 ? 1 : -1, first = light.t - side * (LIGHT_HALF_M + 3.5)
    let cells = 0
    for (let row = 0; row < 7 && cells < 90; row++) for (let a = from; a < from + run && cells < 90; a += 4.1) {
      const b = first - side * row * 2.7
      if (!free(a + 2, b, 2.1)) continue
      cells++
      const p = (i: number, j: number): V => { const q = at(a + i * 3.9, b + j * lean); return [q.x, q.y, z + (j > 0 ? 0.32 : 0.95)] }
      const f = [p(0, 0.9), p(0, -0.9), p(1, -0.9), p(1, 0.9)]
      if (lean > 0) out.quad(f[3], f[2], f[1], f[0], CELL, CELL_HIGH); else out.quad(f[0], f[1], f[2], f[3], CELL, CELL_HIGH)
      if (r.fine) out.box(at(a + 1.95, b - 0.92 * lean), u, 1.95, 0.03, z + 0.1, z + 0.93, KERB)
    }
    if (cells) for (let row = 0; row < 7; row++) taken.push([light.mid, first - side * row * 2.7, 0])
  }
  // A path of slabs along the light and off to a hatch.
  const way = light.t + side * (LIGHT_HALF_M + 1.2)
  for (let a = r.s[0] + 2; a < r.s[1] - 2; a += 6) if (on(a + 3, way, 3)) out.quad(...strip(at, a, way - 0.4, a + 6, way + 0.4, z + 0.03), PATH)
  // Hatches for smoke in two rows, small and many.
  if (r.fine) for (const b of [light.t + side * 21, light.t - side * 24]) for (let a = r.s[0] + 9; a < r.s[1] - 6; a += 14) if (free(a, b, 1.6)) { out.box(at(a, b), u, 0.85, 0.85, z, z + 0.42, KERB); out.box(at(a, b), u, 0.74, 0.74, z + 0.42, z + 0.56, GLASS_HIGH) }
}

type Deck = { u: P2; at(a: number, b: number): P2; on(a: number, b: number, ha: number, hb: number): boolean; s0: number; s1: number; t0: number; t1: number }

/** The small things of a large flat roof, round what stands on it already: hatches, a duct on legs, and the slabs one walks on to reach them. */
export function deckBits(out: SkinSoup, d: Deck, used: ReadonlyArray<readonly [number, number, number, number]>, z: number, seed: number): void {
  const W = d.s1 - d.s0, D = d.t1 - d.t0, free = (a: number, b: number, ha: number, hb: number): boolean => d.on(a, b, ha, hb) && !used.some(([x, y, p, q]) => Math.abs(x - a) < p + ha + 0.6 && Math.abs(y - b) < q + hb + 0.6)
  if (W * D < 1500) return
  const v = { x: -d.u.y, y: d.u.x }, path = d.t0 + D * (0.3 + 0.4 * dice(seed, 140))
  for (let a = d.s0 + 3; a < d.s1 - 3; a += 5) if (free(a, path, 2.5, 0.7)) out.quad(...strip(d.at, a - 2.5, path - 0.4, a + 2.5, path + 0.4, z + 0.03), PATH)
  let made = 0
  for (let a = d.s0 + 8; a < d.s1 - 6 && made < 28; a += 13) for (let b = d.t0 + 8; b < d.t1 - 6; b += 15) {
    const x = a + (dice(seed, 150 + a) - 0.5) * 2, r = dice(seed + a, 160 + b)
    if (r < 0.25 || Math.abs(b - path) < 2.4 || !free(x, b, 1.3, 1.3)) continue
    made++
    if (r < 0.8) { out.box(d.at(x, b), d.u, 0.85, 0.85, z, z + 0.42, KERB); out.box(d.at(x, b), d.u, 0.74, 0.74, z + 0.42, z + 0.56, GLASS_HIGH) } else { out.box(d.at(x, b), d.u, 0.45, 0.45, z, z + 1.1, DUCT); out.box(d.at(x, b), d.u, 0.62, 0.62, z + 1.18, z + 1.26, KERB) }
  }
  // The duct leaves a group of machines the long way and drops into the roof.
  const from = used[1]
  if (!from) return
  for (const side of [-1, 1]) for (const L of [9, 6]) {
    const a = from[0] + side * (from[2] + 0.7 + L), b = from[1]
    if (!free(a, b, L, 0.8)) continue
    out.box(d.at(a, b), d.u, L, 0.42, z + 0.6, z + 1.35, DUCT)
    for (let k = -1; k <= 1; k += 0.5) out.box(d.at(a + k * (L - 0.4), b), v, 0.55, 0.05, z, z + 0.6, DARK)
    out.box(d.at(a + side * (L - 0.45), b), d.u, 0.45, 0.42, z, z + 0.6, DUCT)
    return
  }
}

const strip = (at: RoofPlan['at'], a0: number, b0: number, a1: number, b1: number, z: number): [V, V, V, V] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => { const p = at(a, b); return [p.x, p.y, z] as const }) as unknown as [V, V, V, V]
