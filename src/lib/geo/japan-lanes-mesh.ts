// ─── japan-lanes-mesh ─────────────────────────────────────────────────────────
// Draws what japan-lanes finds: arcade roofs with their arches, lamps and banners, the
// canopies of a pavement, rows of gateways, and bamboo. Four draws for solid, glazed,
// gateways and stems, however many lanes there are.

import * as THREE from 'three'
import type { P2, RGB } from './building-soup'
import { hashId, variate } from './feature-variation'
import { Kit, torii, type P3 } from './japanese-kit'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

const REACH_M = 760, NEAR_M = 260
const STEEL: ReadonlyArray<RGB> = [[0.50, 0.50, 0.48], [0.16, 0.20, 0.19], [0.40, 0.30, 0.18], [0.30, 0.085, 0.055]]
/** Panes: clear and milky; or the three colours in turn some markets have. */
const CLEAR: RGB = [0.80, 0.86, 0.87], GAY: ReadonlyArray<RGB> = [[0.78, 0.10, 0.06], [0.86, 0.62, 0.05], [0.10, 0.42, 0.18]]
const LAMP: RGB = [1.5, 1.38, 1.1], BANNER: ReadonlyArray<RGB> = [[0.52, 0.06, 0.05], [0.05, 0.11, 0.33], [0.68, 0.64, 0.55], [0.06, 0.24, 0.15], [0.60, 0.36, 0.05]]
/** Gateways on a path: every so many metres, a hand wider than the path. */
const GATE_EVERY_M = 0.92
/** Stems a square metre close to a path and away from it, and the most of a district. */
const STEMS = 0.42, STEMS_FAR = 0.10, MOST_STEMS = 9000, MOST_FINE = 2600

interface Station { p: P2; u: P2; s: number; z: number }

/** Points every `step` along a line, with their direction and the ground there. */
function stations(line: ReadonlyArray<P2>, step: number, groundM: (p: P2) => number): Station[] {
  const at = [0]
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y))
  const total = at[at.length - 1], n = Math.max(1, Math.round(total / step)), out: Station[] = []
  for (let k = 0, i = 0; k <= n; k++) {
    const s = (total * k) / n
    while (i < line.length - 2 && at[i + 1] < s) i++
    const a = line[i], b = line[i + 1], l = at[i + 1] - at[i] || 1, t = (s - at[i]) / l, p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
    out.push({ p, u: { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, s, z: groundM(p) })
  }
  // A corner is mitred: the section there looks half way.
  for (let k = 1; k + 1 < out.length; k++) { const a = out[k - 1].p, b = out[k + 1].p, l = Math.hypot(b.x - a.x, b.y - a.y) || 1; out[k].u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l } }
  return out
}

/** How far to the fronts on both sides, metres from the middle of the street. */
function reachOf(walls: ReadonlyArray<{ r: P2[]; x0: number; x1: number; y0: number; y1: number }>, st: ReadonlyArray<Station>, side: 1 | -1, least: number, most: number): number {
  const got: number[] = []
  for (const { p, u } of st) {
    let d = most
    const n = { x: -u.y * side, y: u.x * side }
    for (const w of walls) {
      if (p.x < w.x0 - most || p.x > w.x1 + most || p.y < w.y0 - most || p.y > w.y1 + most) continue
      for (let i = 0, j = w.r.length - 1; i < w.r.length; j = i++) {
        const a = w.r[j], ex = w.r[i].x - a.x, ey = w.r[i].y - a.y, den = n.x * ey - n.y * ex
        if (Math.abs(den) < 1e-9) continue
        const t = ((a.x - p.x) * ey - (a.y - p.y) * ex) / den, k = ((a.x - p.x) * n.y - (a.y - p.y) * n.x) / den
        if (t > 0.3 && t < d && k >= 0 && k <= 1) d = t
      }
    }
    got.push(d)
  }
  got.sort((a, b) => a - b)
  return Math.max(least, got[Math.floor(got.length * 0.35)] ?? least)
}

const lerp = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

function arcade(solid: Kit, glass: Kit, st: ReadonlyArray<Station>, L: number, R: number, seed: number, fine: boolean): void {
  const w = L + R, eave = Math.max(4.6, Math.min(7.6, 3.9 + w * 0.42)), rise = w * 0.24, N = fine ? 10 : 6, steel = STEEL[seed % STEEL.length], gay = seed % 5 === 1
  // A public street is one roof: it follows the fall of the ground, not its bumps.
  const z = st.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 3); k <= Math.min(st.length - 1, i + 3); k++) { s += st[k].z; n++ } return s / n })
  const at = (i: number, t: number, up = 0): P3 => { const q = st[i], v = L - w * t; return [q.p.x - q.u.y * v, q.p.y + q.u.x * v, z[i] + eave + rise * Math.sin(Math.PI * t) + up] }
  const side = (i: number, v: number, h: number): P3 => { const q = st[i]; return [q.p.x - q.u.y * v, q.p.y + q.u.x * v, z[i] + h] }
  for (let i = 0; i + 1 < st.length; i++) {
    for (let j = 0; j < N; j++) {
      const t0 = j / N, t1 = (j + 1) / N, tone = gay ? GAY[(i + (j >> 1)) % 3] : CLEAR, top = Math.abs(j + 0.5 - N / 2) < 1
      // Open along the crown, where the warm air goes out, under a cap of its own.
      const up = top ? 0.45 : 0
      glass.quad(at(i, t0, up), at(i, t1, up), at(i + 1, t1, up), at(i + 1, t0, up), tone); glass.quad(at(i + 1, t0, up), at(i + 1, t1, up), at(i, t1, up), at(i, t0, up), tone)
    }
    // Gutters along both fronts.
    for (const v of [L - 0.08, -R + 0.08]) solid.bar(side(i, v, eave - 0.02), side(i + 1, v, eave - 0.02), 0.22, 0.26, steel)
    if (fine) for (const t of [0.25, 0.75]) solid.bar(at(i, t, -0.05), at(i + 1, t, -0.05), 0.07, 0.09, steel)
  }
  st.forEach((q, i) => {
    // An arch and its posts.
    for (let j = 0; j < N; j++) solid.bar(at(i, j / N, -0.08), at(i, (j + 1) / N, -0.08), 0.11, 0.18, steel)
    for (const v of [L - 0.16, -R + 0.16]) solid.bar(side(i, v, -0.4), side(i, v, eave), 0.17, 0.17, steel)
    solid.bar(side(i, L - 0.1, eave - 0.05), side(i, -R + 0.1, eave - 0.05), 0.06, 0.09, steel)
    if (i % 2 === 0) {
      // A row of lamps across the middle, and a banner under every second arch.
      const a = side(i, w * 0.13 + (L - R) / 2, eave - 0.42), b = side(i, -w * 0.13 + (L - R) / 2, eave - 0.42)
      solid.bar(a, b, 0.24, 0.12, [0.8, 0.8, 0.78], LAMP); solid.bar([a[0], a[1], a[2] - 0.08], [b[0], b[1], b[2] - 0.08], 0.18, 0.04, LAMP)
      solid.bar(lerp(a, b, 0.5), side(i, (L - R) / 2, eave), 0.03, 0.03, steel)
    } else if (fine && i % 4 === 1) {
      const c = BANNER[(seed + i) % BANNER.length], hw = Math.min(1.5, w * 0.2), v0 = (L - R) / 2, f = (v: number, h: number): P3 => side(i, v0 + v, eave - h)
      solid.leaf(f(hw, 1.25), f(-hw, 1.25), f(-hw, 0.35), f(hw, 0.35), c)
      for (const s of [1, -1]) { const o = 0.012 * s, m = (v: number, h: number): P3 => { const p = f(v, h); return [p[0] - q.u.x * o, p[1] - q.u.y * o, p[2]] }; for (let g = -1; g <= 1; g++) solid.leaf(m(g * hw * 0.5 + hw * 0.13, 0.95), m(g * hw * 0.5 - hw * 0.13, 0.95), m(g * hw * 0.5 - hw * 0.13, 0.62), m(g * hw * 0.5 + hw * 0.13, 0.62), c[0] > 0.6 ? BANNER[0] : [0.74, 0.71, 0.62]) }
    }
  })
  // Its two ends: a sign board across the way in.
  for (const [i, e] of [[0, -1], [st.length - 1, 1]] as const) {
    const q = st[i], hw = w * 0.36, v0 = (L - R) / 2, c = BANNER[seed % BANNER.length], p = (v: number, h: number, k = 0): P3 => { const s = side(i, v0 + v, eave + h); return [s[0] + q.u.x * e * k, s[1] + q.u.y * e * k, s[2]] }
    solid.bar(p(hw, 0.35, 0.2), p(-hw, 0.35, 0.2), 0.16, 1.05, c)
    for (let g = 0; g < 5; g++) { const v = hw * (0.72 - 0.36 * g), t: RGB = c[0] > 0.6 ? BANNER[0] : [0.78, 0.75, 0.66]; solid.leaf(p(v + 0.24, 0.12, 0.29), p(v - 0.24, 0.12, 0.29), p(v - 0.24, 0.22, 0.29), p(v + 0.24, 0.22, 0.29), t); solid.leaf(p(v + 0.24, 0.5, 0.29), p(v - 0.24, 0.5, 0.29), p(v - 0.24, 0.6, 0.29), p(v + 0.24, 0.6, 0.29), t); solid.leaf(p(v + 0.05, 0, 0.29), p(v - 0.05, 0, 0.29), p(v - 0.05, 0.72, 0.29), p(v + 0.05, 0.72, 0.29), t) }
  }
}

/** Fascias over the shops: muted, as the rules of such a centre want them. */
const FASCIA: ReadonlyArray<RGB> = [[0.30, 0.17, 0.09], [0.62, 0.58, 0.49], [0.10, 0.13, 0.22], [0.36, 0.07, 0.05], [0.14, 0.12, 0.10], [0.55, 0.42, 0.20], [0.16, 0.24, 0.18]]
const GOODS: ReadonlyArray<RGB> = [[0.46, 0.13, 0.08], [0.58, 0.40, 0.12], [0.20, 0.30, 0.13], [0.62, 0.55, 0.44], [0.25, 0.20, 0.34], [0.52, 0.27, 0.15]]

/** The shops along it: open to the street, lit, their goods out on the counter. What each sells is nobody's guess: shapes, no words. */
function shops(solid: Kit, st: ReadonlyArray<Station>, wallOf: (i: number, side: 1 | -1) => number | null, seed: number, fine: boolean): void {
  for (const side of [1, -1] as const) for (let i = 0; i + 1 < st.length; i++) {
    const d0 = wallOf(i, side), d1 = wallOf(i + 1, side)
    if (d0 === null || d1 === null || Math.abs(d0 - d1) > 1.4) continue
    const a = st[i], b = st[i + 1], p = (t: number, back: number, h: number): P3 => { const x = a.p.x + (b.p.x - a.p.x) * t, y = a.p.y + (b.p.y - a.p.y) * t, ux = a.u.x + (b.u.x - a.u.x) * t, uy = a.u.y + (b.u.y - a.u.y) * t, v = (d0 + (d1 - d0) * t - 0.06 + back) * side; return [x - uy * v, y + ux * v, a.z + (b.z - a.z) * t + h] }
    const h = hashId(`${seed}:${i}:${side}`), r = (k: number): number => ((h >>> k) % 97) / 97, tone = FASCIA[h % FASCIA.length], shut = r(3) < 0.13, lip = -0.55
    const face = (t0: number, t1: number, back: number, z0: number, z1: number, c: RGB): void => solid.leaf(p(t0, back, z0), p(t1, back, z0), p(t1, back, z1), p(t0, back, z1), c)
    // The board over it, and the post between two shops.
    solid.bar(p(0.02, lip / 2, 3.35), p(0.98, lip / 2, 3.35), Math.abs(lip) + 0.1, 0.85, tone)
    solid.bar(p(0, lip / 2, -0.2), p(0, lip / 2, 3.8), 0.24, 0.4, [0.24, 0.215, 0.19])
    face(0, 1, 0, 3.75, 4.6, [0.50, 0.47, 0.41])
    if (shut) { for (let k = 0; k < 7; k++) face(0.05, 0.95, -0.1 - 0.02 * (k % 2), k * 0.42, (k + 1) * 0.42, k % 2 ? [0.42, 0.44, 0.44] : [0.36, 0.38, 0.38]); continue }
    // Lit inside, darker to the floor, shelves with what is for sale.
    face(0.04, 0.96, -0.02, 2.15, 2.95, [1.05, 0.93, 0.70]); face(0.04, 0.96, -0.02, 0, 2.15, [0.50, 0.39, 0.26])
    if (fine) {
      const kind = Math.floor(r(9) * 3)
      if (kind === 0) for (let row = 0; row < 4; row++) {
        // Shelves that stand out from the wall, full of boxes and jars of many sizes.
        const z = 0.55 + row * 0.48
        solid.bar(p(0.07, -0.17, z), p(0.93, -0.17, z), 0.34, 0.04, [0.34, 0.24, 0.15])
        for (let k = 0; k < 9; k++) { const g = (h + row * 5 + k * 3) >>> 0, t = 0.08 + k * 0.094, tall = 0.13 + 0.05 * (g % 4), c = GOODS[g % GOODS.length], v = 0.75 + 0.12 * (g % 5); if (g % 7) solid.bar(p(t, -0.2, z + 0.02 + tall / 2), p(t + 0.05 + 0.012 * (g % 3), -0.2, z + 0.02 + tall / 2), 0.2, tall, [c[0] * v, c[1] * v, c[2] * v]) }
      }
      else if (kind === 1) { const c = BANNER[(h >>> 5) % BANNER.length]; for (let k = 0; k < 4; k++) face(0.12 + k * 0.195, 0.29 + k * 0.195, -0.42, 1.95, 2.85, c); face(0.10, 0.92, -0.05, 0.1, 1.9, [0.62, 0.50, 0.34]) }
      else for (let k = 0; k < 3; k++) { const t = 0.10 + k * 0.29; face(t, t + 0.23, -0.06, 0.15, 2.05, [0.74, 0.64, 0.48]); face(t + 0.05, t + 0.18, -0.09, 0.35, 1.25 + 0.3 * r(12 + k), GOODS[(h + k) % GOODS.length]) }
      if (kind !== 1 && r(14) < 0.75) { solid.bar(p(0.1, -0.55, 0.36), p(0.66, -0.55, 0.36), 0.62, 0.72, [0.26, 0.18, 0.11]); for (let k = 0; k < 4; k++) solid.bar(p(0.12 + k * 0.135, -0.55, 0.78), p(0.225 + k * 0.135, -0.55, 0.78), 0.5, 0.12, GOODS[(h + k * 2) % GOODS.length]) }
      if (r(17) < 0.4) { solid.bar(p(0.82, -0.95, 0), p(0.82, -0.95, 1.15), 0.05, 0.6, tone); solid.bar(p(0.82, -0.95, 0.35), p(0.82, -0.95, 1.05), 0.07, 0.48, [0.70, 0.66, 0.56]) }
      solid.bar(p(0.3, -0.5, 2.85), p(0.7, -0.5, 2.85), 0.1, 0.05, LAMP)
    }
  }
}

function canopy(solid: Kit, st: ReadonlyArray<Station>, L: number, R: number, kerb: 1 | -1, seed: number): void {
  const h = 3.5, steel = STEEL[seed % 2], out = kerb > 0 ? L : R, inn = kerb > 0 ? R : L, side = (i: number, v: number, up: number): P3 => { const q = st[i]; return [q.p.x - q.u.y * v * kerb, q.p.y + q.u.x * v * kerb, q.z + up] }
  for (let i = 0; i + 1 < st.length; i++) {
    const a = side(i, -inn, h + 0.25), b = side(i + 1, -inn, h + 0.25), c = side(i + 1, out, h), d = side(i, out, h), low = (p: P3, k: number): P3 => [p[0], p[1], p[2] - k]
    solid.quad(a, b, c, d, [0.42, 0.42, 0.41]); solid.quad(d, c, b, a, [0.42, 0.42, 0.41]); solid.quad(low(d, 0.14), low(c, 0.14), low(b, 0.3), low(a, 0.3), [0.58, 0.57, 0.53]); solid.quad(low(a, 0.3), low(b, 0.3), low(c, 0.14), low(d, 0.14), [0.58, 0.57, 0.53])
    solid.bar(low(d, 0.05), low(c, 0.05), 0.1, 0.34, steel)
    // A line of light along the middle of the soffit.
    solid.bar(side(i, (out - inn) / 2, h - 0.1), side(i + 1, (out - inn) / 2, h - 0.1), 0.2, 0.05, LAMP)
  }
  st.forEach((_, i) => { if (i % 2 === 0) { solid.bar(side(i, out - 0.35, -0.4), side(i, out - 0.35, h), 0.15, 0.15, steel); solid.bar(side(i, out - 0.35, h - 0.12), side(i, -inn, h + 0.08), 0.1, 0.12, steel) } })
}

/** One stem with its leaves, a metre high: bare to a half, then twigs of narrow leaves in tiers; the tip bends over. */
export function bambooGeometry(fine: boolean): THREE.BufferGeometry {
  const k = new Kit(), seg = fine ? 8 : 3, sides = fine ? 5 : 3, x = (t: number): number => 0.36 * Math.max(0, t - 0.5) ** 2.2, green: RGB = [0.150, 0.215, 0.066], pale: RGB = [0.225, 0.275, 0.105]
  for (let i = 0; i < seg; i++) { const a = i / seg, b = (i + 1) / seg, r = (t: number): number => 0.0034 * (1 - 0.8 * t); k.drum(x(a), 0, r(a), r(b), a, b, sides, i % 2 ? green : pale, true, false, x(b), 0) }
  const twigs = fine ? 15 : 7, per = fine ? 5 : 3
  for (let i = 0; i < twigs; i++) {
    const f = i / (twigs - 1), t = 0.46 + 0.53 * f, a = i * 2.4, out = (0.072 + 0.03 * Math.sin(i * 1.7) ** 2) * (1.15 - 0.75 * Math.abs(f - 0.42)), X = x(t)
    for (let j = 0; j < per; j++) {
      // Each twig holds a fan of leaves that hang from it: long, narrow, their tips down.
      const s = per === 1 ? 0 : j / (per - 1) - 0.5, b = a + s * 1.9, from = out * (0.18 + 0.5 * ((j * 3) % 5) / 5), l = fine ? 0.052 : 0.078, w = fine ? 0.0105 : 0.019, c = Math.cos(b), d = Math.sin(b), z = t + 0.012 * Math.cos(j * 2.1) + from * 0.16
      const p = (r: number, v: number, u: number): P3 => [X + Math.cos(a) * from + c * r - d * v, Math.sin(a) * from + d * r + c * v, z + u], g = 0.70 + 0.5 * (((i * 7 + j * 3) % 6) / 5), tone: RGB = [0.128 * g, 0.215 * g, 0.048 * g]
      k.leaf(p(0, 0, 0.004), p(l * 0.45, -w, 0.003), p(l, 0, -l * 0.42), p(l * 0.45, w, 0.003), tone)
    }
  }
  return geometryOf(k)
}

function geometryOf(k: Kit): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k.col, 3))
  g.computeBoundingSphere()
  return g
}

const inside = (p: P2, r: ReadonlyArray<P2>): boolean => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > p.y !== r[j].y > p.y && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit; return hit }

export function* japanLaneSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  const lanes = features.filter((f) => f.style.laneRoof && f.ring), woods = features.filter((f) => f.style.bamboo && f.ring && f.ring.length > 2)
  if (!lanes.length && !woods.length) return null
  const L = localFrame(opts), solid = new Kit(), glass = new Kit(), far = (r: ReadonlyArray<P2>): number => Math.min(...r.map((p) => Math.hypot(p.x, p.y)))
  const walls = !lanes.some((f) => f.style.laneRoof!.kind !== 'gateways') ? [] : features.filter((f) => f.kind === 'building' && f.ring && !f.isBuildingPart).map((f) => { const r = f.ring!.map(L.toLocal); return { r, x0: Math.min(...r.map((p) => p.x)), x1: Math.max(...r.map((p) => p.x)), y0: Math.min(...r.map((p) => p.y)), y1: Math.max(...r.map((p) => p.y)) } }).filter((w) => Math.hypot((w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2) < REACH_M + 60)
  yield
  const gates: THREE.Matrix4[] = [], up = new THREE.Vector3(0, 0, 1), done: Array<{ id: string; kind: string }> = []
  for (const f of lanes) {
    const line = f.ring!.map(L.toLocal), roof = f.style.laneRoof!, d = far(line)
    if (d > REACH_M || line.length < 2) continue
    if (roof.kind === 'gateways') {
      const st = stations(line, GATE_EVERY_M, L.groundM), wide = Math.max(1.35, Math.min(2.4, (f.widthM ?? 1.8) + 0.25))
      for (const q of st) { if (!Number.isFinite(q.z) || L.excluded(q.p)) continue; const j = variate(`${f.id}${Math.round(q.s)}`, 861); gates.push(new THREE.Matrix4().compose(new THREE.Vector3(q.p.x, q.p.y, q.z), new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(q.u.y, q.u.x) - Math.PI / 2), new THREE.Vector3(wide / 2, 1, (wide / 2) * (0.96 + 0.1 * j)))) }
    } else {
      const st = stations(line, roof.kind === 'arcade' ? 4 : 3.6, L.groundM)
      if (st.some((q) => !Number.isFinite(q.z)) || st.some((q) => L.excluded(q.p))) continue
      const half = (f.widthM ?? 4) / 2
      if (roof.kind === 'arcade') {
        const least = Math.max(1.4, half * 0.7), most = Math.max(half + 2.4, 5)
        arcade(solid, glass, st, reachOf(walls, st, 1, least, most), reachOf(walls, st, -1, least, most), roof.seed, d < NEAR_M)
        yield
        const gap = st.map((q) => ([1, -1] as const).map((s) => { const v = reachOf(walls, [q], s, 0.3, most + 0.8); return v < most + 0.79 ? v : null }))
        shops(solid, st, (i, s) => gap[i][s > 0 ? 0 : 1], roof.seed, d < NEAR_M)
      }
      else canopy(solid, st, half + 0.2, half + 0.2, roof.kerb ?? 1, roof.seed)
    }
    done.push({ id: f.id, kind: roof.kind })
    yield
  }
  const stems: { near: THREE.Matrix4[]; far: THREE.Matrix4[] } = { near: [], far: [] }, fence = new Kit()
  if (woods.length) {
    const paths = features.filter((f) => f.kind === 'road' && f.ring && f.ring.length > 1 && f.widthM !== undefined).map((f) => ({ r: f.ring!.map(L.toLocal), half: f.widthM! / 2 }))
    const block = features.filter((f) => f.kind === 'building' && f.ring).map((f) => f.ring!.map(L.toLocal))
    for (const f of woods) {
      const r = f.ring!.map(L.toLocal), holes = (f.holes ?? []).map((h) => h.map(L.toLocal)), x0 = Math.min(...r.map((p) => p.x)), x1 = Math.max(...r.map((p) => p.x)), y0 = Math.min(...r.map((p) => p.y)), y1 = Math.max(...r.map((p) => p.y))
      if (far(r) > REACH_M) continue
      const reach = 16, by = paths.filter((q) => q.r.some((p) => p.x > x0 - 60 && p.x < x1 + 60 && p.y > y0 - 60 && p.y < y1 + 60)), here = block.filter((b) => b.some((p) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1))
      const toPath = (p: P2): number => { let d = Infinity; for (const q of by) for (let i = 1; i < q.r.length; i++) { const a = q.r[i - 1], b = q.r[i], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) - q.half) } return d }
      const got: Array<{ d: number; m: THREE.Matrix4 }> = [], step = 1 / Math.sqrt(STEMS), nx = Math.ceil((x1 - x0) / step), ny = Math.ceil((y1 - y0) / step)
      if (nx * ny > 400_000) continue
      for (let j = 0; j < ny; j++) {
        for (let i = 0; i < nx; i++) {
          const h = hashId(`${f.id}:${i}:${j}`), a = (h % 1000) / 1000, b = ((h >>> 10) % 1000) / 1000, c = ((h >>> 20) % 1000) / 1000, p = { x: x0 + (i + 0.1 + 0.8 * a) * step, y: y0 + (j + 0.1 + 0.8 * b) * step }
          const away = Math.hypot(p.x, p.y)
          if (away > REACH_M || !inside(p, r) || holes.some((q) => inside(p, q))) continue
          const d = toPath(p)
          if (d < 0.75 || (d > reach && c > STEMS_FAR / STEMS) || here.some((q) => inside(p, q)) || L.excluded(p)) continue
          const z = L.groundM(p), H = 11.5 + 5.5 * a * b + 3 * c
          if (Number.isFinite(z)) got.push({ d: away, m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, z - 0.1), new THREE.Quaternion().setFromAxisAngle(up, a * 6.283), new THREE.Vector3(H * (0.9 + 0.3 * b), H * (0.9 + 0.3 * b), H)) })
        }
        if (j % 24 === 0) yield
      }
      // The nearest first: of a hillside of it the far end is the ground's own texture.
      got.sort((a, b) => a.d - b.d)
      for (const q of got.slice(0, Math.max(0, MOST_STEMS - stems.near.length - stems.far.length))) (stems.near.length < MOST_FINE && q.d < NEAR_M ? stems.near : stems.far).push(q.m)
      // The fence of dry branches along its paths, capped with a split stem.
      for (const q of by) for (const side of [1, -1]) {
        const st = stations(q.r, 1.6, L.groundM), pt = (s: Station): P2 => ({ x: s.p.x - s.u.y * (q.half + 0.35) * side, y: s.p.y + s.u.x * (q.half + 0.35) * side }), ok = st.map((s) => { const p = pt(s), o = { x: p.x - s.u.y * side * 1.5, y: p.y + s.u.x * side * 1.5 }; return Number.isFinite(s.z) && inside(o, r) && !here.some((b) => inside(p, b)) && toPath(p) > 0.2 })
        for (let i = 0; i + 1 < st.length; i++) {
          if (!ok[i] || !ok[i + 1]) continue
          const a = pt(st[i]), b = pt(st[i + 1]), za = L.groundM(a), zb = L.groundM(b), v = 0.85 + 0.3 * variate(`${f.id}${i}`, 862), tone: RGB = [0.150 * v, 0.108 * v, 0.066 * v], H = 1.55, n = { x: -st[i].u.y * side * 0.16, y: st[i].u.x * side * 0.16 }
          fence.leaf([a.x, a.y, za - 0.2], [b.x, b.y, zb - 0.2], [b.x, b.y, zb + H], [a.x, a.y, za + H], tone); fence.leaf([a.x + n.x, a.y + n.y, za - 0.2], [b.x + n.x, b.y + n.y, zb - 0.2], [b.x + n.x, b.y + n.y, zb + H], [a.x + n.x, a.y + n.y, za + H], tone)
          for (const h of [0.55, 1.05]) fence.bar([a.x, a.y, za + h], [b.x, b.y, zb + h], 0.05, 0.05, [0.30, 0.25, 0.12])
          fence.bar([a.x + n.x / 2, a.y + n.y / 2, za + H], [b.x + n.x / 2, b.y + n.y / 2, zb + H], 0.26, 0.09, [0.27, 0.215, 0.115])
        }
      }
      yield
    }
  }
  if (solid.pos.length + glass.pos.length + gates.length + stems.near.length + stems.far.length + fence.pos.length === 0) return null
  const group = L.group('osm-japan-lanes')
  const put = (o: THREE.Object3D, name: string): void => { o.name = name; o.userData.standsUp = true; group.add(o) }
  const std = (roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness: 0 })
  if (solid.pos.length) put(new THREE.Mesh(geometryOf(solid), std(0.6)), 'osm-lane-roof')
  if (glass.pos.length) { const m = new THREE.Mesh(geometryOf(glass), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.52, depthWrite: false })); m.renderOrder = 6; put(m, 'osm-lane-roof-panes'); m.userData.standsUp = false }
  if (fence.pos.length) put(new THREE.Mesh(geometryOf(fence), std(0.95)), 'osm-bamboo-fence')
  const many = (geo: THREE.BufferGeometry, at: ReadonlyArray<THREE.Matrix4>, mat: THREE.Material, name: string): void => { if (!at.length) return; const m = new THREE.InstancedMesh(geo, mat, at.length); at.forEach((q, i) => m.setMatrixAt(i, q)); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); put(m, name) }
  many(geometryOf(torii({ span: 2, kind: 'myojin', paint: 'vermilion' })), gates, std(0.6), 'osm-gateway-rows')
  yield
  many(bambooGeometry(true), stems.near, std(0.75), 'osm-bamboo'); many(bambooGeometry(false), stems.far, std(0.8), 'osm-bamboo-far')
  group.userData.estimated = 'That the lane is covered, or the wood bamboo, is the map\'s; the shape of the roof and how close gateways and stems stand is the usual one.'
  group.userData.lanes = done
  group.userData.stems = stems.near.length + stems.far.length
  return group
}
