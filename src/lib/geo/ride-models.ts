// ─── ride-models ──────────────────────────────────────────────────────────────
// The rides that stand in one place, the station a track runs through, the stair tower of the
// slides, and the train. Each is the usual form of its kind at the size of its outline on the
// map: nobody's design, nobody's name, at rest.

import type { V3 } from './ride-circuit'
import { RideSolid, type Tone } from './ride-solid'

export interface Plot {
  /** Middle, on the ground. */
  o: V3
  /** Where its length points, and half its length and width, metres. */
  ux: number; uy: number; hx: number; hy: number
}
export interface Paints { main: Tone; second: Tone; pale: Tone; metal: Tone }
type Near = RideSolid

const FLOOR: Tone = [0.40, 0.37, 0.33], CONCRETE: Tone = [0.43, 0.42, 0.395], STEEL: Tone = [0.34, 0.35, 0.36], DARK: Tone = [0.07, 0.072, 0.078], BOARD: Tone = [0.24, 0.155, 0.095], GLASSY: Tone = [0.16, 0.2, 0.22]

const at = (p: Plot, x: number, y: number, z: number): V3 => [p.o[0] + p.ux * x - p.uy * y, p.o[1] + p.uy * x + p.ux * y, p.o[2] + z]
const box = (b: RideSolid, p: Plot, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: Tone, under = false): void => b.block(p.o, p.ux, p.uy, x0, y0, z0, x1, y1, z1, c, under)
const polar = (p: Plot, r: number, a: number, z: number): V3 => [p.o[0] + r * Math.cos(a), p.o[1] + r * Math.sin(a), p.o[2] + z]

/** A railing through points: posts every couple of metres, a rail and a knee rail. */
export function railing(b: RideSolid, line: ReadonlyArray<V3>, tone: Tone, high = 1.05): void {
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], c = line[i], n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) / 1.9))
    for (const h of [high, high * 0.55]) b.beam([a[0], a[1], a[2] + h], [c[0], c[1], c[2] + h], 0.05, 0.05, tone)
    for (let k = i === 1 ? 0 : 1; k <= n; k++) { const q = k / n, x = a[0] + (c[0] - a[0]) * q, y = a[1] + (c[1] - a[1]) * q, z = a[2] + (c[2] - a[2]) * q; b.beam([x, y, z], [x, y, z + high], 0.05, 0.05, tone) }
  }
}
function ringFence(b: RideSolid, p: Plot, r: number, tone: Tone, gate = 1): void {
  const n = Math.max(10, Math.round(r * 2.6)), line: V3[] = []
  for (let i = gate; i <= n; i++) line.push(polar(p, r, (i / n) * 2 * Math.PI, 0))
  railing(b, line, tone)
}

/** A flight of steps from the ground at `a` to `b`. */
function steps(b: RideSolid, near: Near, a: V3, c: V3, wide: number, tone: Tone, rail: Tone, closed = false): void {
  const h = c[2] - a[2], run = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(2, Math.round(h / 0.17)), tx = (c[0] - a[0]) / (run || 1), ty = (c[1] - a[1]) / (run || 1), w = wide / 2
  for (let i = 0; i < n; i++) { const x0 = (run * i) / n, z = (h * (i + 1)) / n; near.block(a, tx, ty, x0, -w, closed ? -0.2 : z - 0.05, x0 + run / n + 0.03, w, z, tone, !closed) }
  for (const q of [-w, w]) {
    const o = (v: V3, z: number): V3 => [v[0] - ty * q, v[1] + tx * q, v[2] + z]
    if (!closed) b.beam(o(a, 0.02), o(c, -0.12), 0.06, 0.26, rail)
    railing(near, [o(a, 0), o(c, 0)], rail, 0.95)
  }
}

export function carousel(b: RideSolid, near: Near, p: Plot, c: Paints): void {
  const R = Math.min(p.hx, p.hy) * 0.98, r = R * 0.9, H = 3.1 + R * 0.12
  b.lathe(p.o, [[R + 0.35, -0.5], [R + 0.35, 0.06], [R, 0.06], [R, 0.18]], 32, CONCRETE)
  b.lathe(p.o, [[r, 0.18], [r, 0.42, c.main], [0.1, 0.42, BOARD]], 32, FLOOR)
  // The drum in its middle, panelled; the canopy with a deep rim, and a finial.
  b.lathe(p.o, [[r * 0.24, 0.42], [r * 0.24, 0.9, c.main], [r * 0.23, 0.9], [r * 0.23, H - 0.35, c.pale], [r * 0.3, H - 0.1, c.second]], 16, c.main)
  b.lathe(p.o, [[r * 0.3, H - 0.06], [r * 1.0, H - 0.02, c.pale]].reverse() as Array<[number, number, Tone?]>, 32, c.pale)
  b.lathe(p.o, [[r * 1.02, H - 0.42], [r * 1.05, H + 0.36, c.main], [r * 1.0, H + 0.42, c.second]], 32, c.main)
  // The roof in panels, two paints in turn.
  const n = 16
  for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 1) / n) * 2 * Math.PI, z = H + R * 0.34, t = i % 2 ? c.pale : c.main; b.quad(polar(p, r, a0, H + 0.4), polar(p, r, a1, H + 0.4), polar(p, r * 0.12, a1, z), polar(p, r * 0.12, a0, z), t) }
  b.lathe(p.o, [[r * 0.13, H + R * 0.32], [r * 0.13, H + R * 0.34 + 0.5, c.second], [r * 0.17, H + R * 0.34 + 0.55, c.main], [0, H + R * 0.34 + 1.5, c.second]], 12, c.second)
  for (const [q, off] of [[0.86, 0], [0.62, 0.5]] as const) {
    const m = Math.max(6, Math.round((2 * Math.PI * r * q) / 2.1))
    for (let i = 0; i < m; i++) { const a = ((i + off) / m) * 2 * Math.PI, z = 1.05 + 0.32 * Math.sin(i * 2.4 + off * 5); near.column(polar(p, r * q, a, 0.42), polar(p, r * q, a, H), 0.025, 0.025, 6, [0.50, 0.38, 0.16]); mount(near, polar(p, r * q, a, z), a + Math.PI / 2, i % 3 === 0 ? [0.12, 0.075, 0.045] : i % 3 === 1 ? c.pale : [0.30, 0.29, 0.27], c.second) }
  }
  ringFence(near, p, R + 1.2, STEEL)
}

/** A carousel's horse in a dozen pieces: body, neck, head, legs drawn up, saddle. */
function mount(b: RideSolid, o: V3, yaw: number, coat: Tone, saddle: Tone): void {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (x: number, y: number, z: number): V3 => [o[0] + c * x - s * y, o[1] + s * x + c * y, o[2] + z]
  b.column(P(-0.48, 0, 0.02), P(0.42, 0, 0.04), 0.17, 0.2, 8, coat); b.column(P(-0.62, 0, 0), P(-0.48, 0, 0.02), 0.07, 0.17, 8, coat); b.column(P(0.42, 0, 0.04), P(0.56, 0, 0.1), 0.2, 0.1, 8, coat)
  b.column(P(0.4, 0, 0.1), P(0.68, 0, 0.56), 0.15, 0.085, 7, coat); b.column(P(0.62, 0, 0.6), P(0.94, 0, 0.42), 0.1, 0.055, 7, coat); b.beam(P(0.36, 0, 0.26), P(0.58, 0, 0.68), 0.04, 0.13, DARK)
  for (const y of [-0.11, 0.11]) { b.beam(P(0.38, y, -0.06), P(0.68, y, -0.24), 0.08, 0.09, coat); b.beam(P(0.68, y, -0.24), P(0.56, y, -0.5), 0.06, 0.06, coat); b.beam(P(-0.42, y, -0.06), P(-0.6, y, -0.32), 0.09, 0.1, coat); b.beam(P(-0.6, y, -0.32), P(-0.84, y, -0.5), 0.06, 0.06, coat) }
  b.beam(P(-0.6, 0, 0.08), P(-0.86, 0, -0.24), 0.07, 0.09, DARK); b.block(P(-0.04, 0, 0.17), c, s, -0.2, -0.16, 0, 0.18, 0.16, 0.09, saddle)
}

/** Height a drop tower has over a base this wide, when nobody says: a children's one is as wide as a table. */
export const dropHeightM = (r: number): number => Math.max(9, Math.min(62, 5.4 * Math.pow(r, 1.12)))

export function dropTower(b: RideSolid, near: Near, p: Plot, c: Paints, heightM: number): void {
  const R = Math.min(p.hx, p.hy), w = Math.max(0.45, heightM * 0.021), H = heightM
  b.lathe(p.o, [[R * 0.96, -0.5], [R * 0.96, 0.25], [w * 2, 0.27, FLOOR]], 24, CONCRETE)
  // The mast: four chords and their lacing round the lift's shaft, the same from foot to head.
  const corner = (i: number, z: number): V3 => at(p, i === 0 || i === 3 ? w : -w, i < 2 ? w : -w, z), bay = w * 2.6, n = Math.max(3, Math.round((H - 1) / bay))
  for (let i = 0; i < 4; i++) b.column(corner(i, 0.2), corner(i, H - 0.8), w * 0.17, w * 0.15, 7, c.main)
  for (let k = 0; k < n; k++) { const z0 = 0.4 + ((H - 1.4) * k) / n, z1 = 0.4 + ((H - 1.4) * (k + 1)) / n; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.beam(corner((k + i) % 2 ? i : j, z0), corner((k + i) % 2 ? j : i, z1), w * 0.12, w * 0.12, c.pale); b.beam(corner(i, z1), corner(j, z1), w * 0.12, w * 0.12, c.pale) } }
  // Head with its pulleys, and the ring of seats at rest near the foot.
  box(b, p, -w * 1.5, -w * 1.5, H - 0.9, w * 1.5, w * 1.5, H - 0.1, c.main, true); b.lathe([p.o[0], p.o[1], p.o[2] + H - 0.1], [[w * 1.5, 0], [w * 1.2, w * 0.5], [0, w * 0.9, c.second]], 12, c.second)
  const z = 1.1, q = Math.min(R * 0.72, w * 1.5 + 1.0), m = Math.max(8, Math.round((2 * Math.PI * q) / 0.62))
  b.lathe([p.o[0], p.o[1], p.o[2] + z], [[w * 1.45, 0.1], [q * 0.92, 0], [q * 0.92, 1.35, c.main], [w * 1.45, 1.6, c.second]], 20, c.second)
  for (let i = 0; i < m; i++) { const a = (i / m) * 2 * Math.PI, s = polar(p, q * 0.92, a, z), ca = Math.cos(a), sa = Math.sin(a); near.block(s, ca, sa, 0, -0.23, 0.15, 0.42, 0.23, 0.27, DARK, true); near.block(s, ca, sa, 0, -0.23, 0.27, 0.1, 0.23, 1.05, DARK); near.block(s, ca, sa, 0.1, -0.2, 0.5, 0.3, 0.2, 0.92, c.second) }
  ringFence(near, p, R * 0.94, STEEL)
}

/** The size of a wheel by its outline or its tagged height; a middling fairground one otherwise. */
export const wheelRadiusM = (hx: number | undefined, heightM: number | undefined): number => (heightM ? Math.max(4, (heightM - 1.6) / 2) : Math.max(4, Math.min(65, hx ? hx * 0.94 : 20)))

export function bigWheel(b: RideSolid, near: Near, p: Plot, c: Paints, R: number): void {
  const hub = R + 1.9 + R * 0.03, half = Math.max(0.55, R * 0.045), n = Math.max(8, Math.min(48, 2 * Math.round((Math.PI * R) / 3.6))), tube = 0.05 + R * 0.006
  const W = (r: number, a: number, y: number): V3 => at(p, r * Math.cos(a), y, hub + r * Math.sin(a))
  // Legs: an A on each side, spread along and leaning in to the axle.
  const out = half + 1.0 + R * 0.05, foot = R * 0.42, wide = out + R * 0.13
  for (const s of [-1, 1]) {
    for (const x of [-foot, foot]) { b.column(at(p, x, s * wide, -0.4), at(p, 0, s * out, hub), 0.14 + R * 0.013, 0.1 + R * 0.01, 10, c.pale); box(b, p, x - 0.7, s * wide - 0.7, -0.5, x + 0.7, s * wide + 0.7, 0.3, CONCRETE) }
    const q = 0.42; b.column(at(p, -foot * (1 - q), s * (wide + (out - wide) * q), hub * q), at(p, foot * (1 - q), s * (wide + (out - wide) * q), hub * q), 0.07 + R * 0.006, 0.07 + R * 0.006, 8, c.pale)
  }
  b.column(at(p, 0, -out - 0.3, hub), at(p, 0, out + 0.3, hub), 0.16 + R * 0.017, 0.16 + R * 0.017, 14, c.second)
  for (const s of [-1, 1]) {
    for (const [r, t] of [[R, tube], [R * 0.86, tube * 0.75]]) for (let i = 0; i < n * 2; i++) b.column(W(r, (i / (n * 2)) * 2 * Math.PI, s * half), W(r, ((i + 1) / (n * 2)) * 2 * Math.PI, s * half), t, t, 5, c.main)
    for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI, a1 = ((i + 0.5) / n) * 2 * Math.PI; b.beam(W(R * 0.045, a, s * out * 0.75), W(R, a, s * half), 0.05 + R * 0.003, 0.05 + R * 0.003, c.pale); near.beam(W(R * 0.86, a1, s * half), W(R, a, s * half), 0.05, 0.05, c.main); near.beam(W(R * 0.86, a1, s * half), W(R, (((i + 1) / n) * 2 * Math.PI), s * half), 0.05, 0.05, c.main) }
  }
  // Cabins hang level from a pin between the rims.
  const big = Math.max(0.55, Math.min(1.15, half * 0.92))
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * 2 * Math.PI, q = at(p, R * Math.cos(a), 0, hub + R * Math.sin(a)), o: V3 = [q[0], q[1], q[2] - 2.35 * Math.min(1, big + 0.2)], t = i % 2 ? c.main : c.second, h = 2.05 * Math.min(1, big + 0.2)
    b.beam(at(p, R * Math.cos(a), -half, hub + R * Math.sin(a)), at(p, R * Math.cos(a), half, hub + R * Math.sin(a)), 0.1, 0.1, STEEL)
    b.block(o, p.ux, p.uy, -big, -big * 0.82, 0, big, big * 0.82, h * 0.42, t, true); b.block(o, p.ux, p.uy, -big * 0.92, -big * 0.75, h * 0.42, big * 0.92, big * 0.75, h * 0.86, GLASSY); b.block(o, p.ux, p.uy, -big * 1.04, -big * 0.86, h * 0.86, big * 1.04, big * 0.86, h, t, true)
    near.beam([o[0], o[1], o[2] + h], q, 0.1, 0.1, STEEL)
  }
  box(b, p, -R * 0.3 - 2, -wide * 0.9, -0.4, R * 0.3 + 2, wide * 0.9, 0.6, FLOOR)
  railing(near, [at(p, -R * 0.3 - 2, -wide * 0.9, 0.6), at(p, R * 0.3 + 2, -wide * 0.9, 0.6)], STEEL)
}

export function swingRide(b: RideSolid, near: Near, p: Plot, c: Paints, heightM?: number): void {
  const R = Math.min(p.hx, p.hy), H = heightM ?? Math.max(6, Math.min(30, R * 1.35)), r = R * 0.68
  b.lathe(p.o, [[R * 0.92, -0.5], [R * 0.92, 0.2], [0.1, 0.22, FLOOR]], 28, CONCRETE)
  b.lathe(p.o, [[R * 0.2, 0.2], [R * 0.17, 1.4, c.main], [R * 0.09, 1.7, c.second], [R * 0.08, H - 1.8, c.pale], [R * 0.16, H - 1.2, c.second]], 14, c.main)
  b.lathe(p.o, [[R * 0.16, H - 1.2], [r, H - 0.7, c.pale], [r * 1.04, H - 0.75, c.main], [r * 1.04, H - 0.1, c.main]], 28, c.pale)
  const n = 14
  for (let i = 0; i < n; i++) { const a0 = (i / n) * 2 * Math.PI, a1 = ((i + 1) / n) * 2 * Math.PI; b.quad(polar(p, r * 1.04, a0, H - 0.1), polar(p, r * 1.04, a1, H - 0.1), polar(p, 0.2, a1, H + R * 0.2), polar(p, 0.2, a0, H + R * 0.2), i % 2 ? c.pale : c.main) }
  for (const q of [0.97, 0.72]) { const m = Math.max(8, Math.round((2 * Math.PI * r * q) / 1.35)); for (let i = 0; i < m; i++) { const a = (i / m) * 2 * Math.PI, e = polar(p, r * q, a, 0.95), ca = Math.cos(a), sa = Math.sin(a); for (const d of [-0.2, 0.2]) near.beam([e[0] - sa * d, e[1] + ca * d, e[2] + 0.55], [e[0] - sa * d, e[1] + ca * d, p.o[2] + H - 0.8], 0.018, 0.018, STEEL); near.block(e, -sa, ca, -0.18, -0.23, 0, 0.2, 0.23, 0.07, DARK, true); near.block(e, -sa, ca, -0.22, -0.23, 0, -0.16, 0.23, 0.58, c.second) } }
  ringFence(near, p, R * 0.96, STEEL)
}

/** A ship on two A-frames, hanging still over its platform. */
export function swingShip(b: RideSolid, near: Near, p: Plot, c: Paints): void {
  const L = Math.max(4, Math.min(8.5, p.hx * 0.82)), W = Math.max(1.1, L * 0.2), H = L * 1.25 + 1.5, y = W + 0.7
  box(b, p, -L * 1.15, -y - 1.6, -0.4, L * 1.15, y + 1.6, 0.35, CONCRETE)
  for (const s of [-1, 1]) for (const x of [-1, 1]) b.column(at(p, x * L * 0.55, s * y * 1.1, 0.3), at(p, 0, s * y, H), 0.2, 0.15, 9, c.second)
  b.column(at(p, 0, -y - 0.3, H), at(p, 0, y + 0.3, H), 0.2, 0.2, 12, STEEL)
  // The hull: frames along it, wide in the middle and turned up at both ends.
  const n = 14, frame = (i: number): { x: number; z: number; w: number; d: number } => { const u = (i / n) * 2 - 1, k = Math.abs(u); return { x: u * L, z: 1.1 + k * k * L * 0.32, w: W * (1 - Math.pow(k, 3.2) * 0.82), d: 1.35 * (1 - k * 0.25) } }
  for (let i = 0; i < n; i++) {
    const f = frame(i), g = frame(i + 1)
    for (const s of [-1, 1]) for (const [y0, z0, y1, z1, t] of [[0, 0, 0.72, 0.28, BOARD], [0.72, 0.28, 1, 0.75, BOARD], [1, 0.75, 1.03, 1, c.main]] as Array<[number, number, number, number, Tone]>) {
      const q = [at(p, f.x, s * f.w * y0, f.z + f.d * z0), at(p, g.x, s * g.w * y0, g.z + g.d * z0), at(p, g.x, s * g.w * y1, g.z + g.d * z1), at(p, f.x, s * f.w * y1, f.z + f.d * z1)] as const
      if (s < 0) b.quad(q[0], q[1], q[2], q[3], t); else b.quad(q[3], q[2], q[1], q[0], t)
    }
    b.quad(at(p, f.x, -f.w * 0.9, f.z + f.d * 0.6), at(p, g.x, -g.w * 0.9, g.z + g.d * 0.6), at(p, g.x, g.w * 0.9, g.z + g.d * 0.6), at(p, f.x, f.w * 0.9, f.z + f.d * 0.6), FLOOR)
    if (i > 0 && i % 2 === 0) near.block(at(p, f.x, 0, f.z + f.d * 0.6), p.ux, p.uy, -0.1, -f.w * 0.8, 0, 0.1, f.w * 0.8, 0.75, c.second, true)
  }
  for (const s of [-1, 1]) for (const x of [-0.42, 0.42]) b.column(at(p, x * L, s * W * 0.95, frame(n * (0.5 + x / 2)).z + 1.2), at(p, 0, s * W * 0.8, H), 0.09, 0.09, 7, c.pale)
}

export function bumperHall(b: RideSolid, near: Near, p: Plot, c: Paints): void {
  const { hx, hy } = p, H = 3.6
  box(b, p, -hx, -hy, -0.4, hx, hy, 0.3, CONCRETE); box(b, p, -hx + 1.1, -hy + 1.1, 0.3, hx - 1.1, hy - 1.1, 0.33, STEEL)
  canopy(b, p, hx, hy, H, c, 0.3)
  const n = Math.max(3, Math.min(18, Math.round((hx * hy) / 7)))
  for (let i = 0; i < n; i++) { const x = (((i * 0.618) % 1) * 2 - 1) * (hx - 2.2), y = (((i * 0.381 + 0.2) % 1) * 2 - 1) * (hy - 2.2), a = i * 2.4, o = at(p, x, y, 0.33), t = i % 3 ? (i % 2 ? c.main : c.second) : c.pale, ca = Math.cos(a), sa = Math.sin(a); near.block(o, ca, sa, -0.9, -0.55, 0.05, 0.9, 0.55, 0.32, DARK); near.block(o, ca, sa, -0.78, -0.45, 0.32, 0.78, 0.45, 0.62, t); near.block(o, ca, sa, -0.7, -0.4, 0.62, -0.5, 0.4, 1.05, t); near.beam([o[0] - ca * 0.7, o[1] - sa * 0.7, o[2] + 0.6], [o[0] - ca * 0.75, o[1] - sa * 0.75, p.o[2] + H], 0.03, 0.03, STEEL) }
}

/** Posts and a hipped roof. `floor`: the deck it stands on. */
function canopy(b: RideSolid, p: Plot, hx: number, hy: number, H: number, c: Paints, floor: number): void {
  const nx = Math.max(1, Math.round((hx * 2) / 5.5)), rise = Math.min(2.2, hy * 0.34), e = 0.5
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) b.beam(at(p, -hx + 0.35 + ((hx * 2 - 0.7) * i) / nx, s * (hy - 0.35), floor), at(p, -hx + 0.35 + ((hx * 2 - 0.7) * i) / nx, s * (hy - 0.35), H), 0.2, 0.2, c.pale)
  const E = [at(p, -hx - e, -hy - e, H), at(p, hx + e, -hy - e, H), at(p, hx + e, hy + e, H), at(p, -hx - e, hy + e, H)], F = E.map((q): V3 => [q[0], q[1], q[2] + 0.34]), k = Math.max(0, hx - hy), R0 = at(p, -k, 0, H + 0.34 + rise), R1 = at(p, k, 0, H + 0.34 + rise)
  b.quad(E[3], E[2], E[1], E[0], FLOOR)
  for (let i = 0; i < 4; i++) b.quad(E[i], E[(i + 1) % 4], F[(i + 1) % 4], F[i], c.main)
  b.quad(F[0], F[1], R1, R0, c.second); b.quad(F[2], F[3], R0, R1, c.second); b.quad(F[1], F[2], R1, R1, c.second); b.quad(F[3], F[0], R0, R0, c.second)
}

/** A round ride nobody said more of: its deck, its fence and a plain canopy. */
export function roundRide(b: RideSolid, near: Near, p: Plot, c: Paints): void {
  const R = Math.min(p.hx, p.hy), H = 3.4, n = Math.max(6, Math.round(R * 1.1))
  b.lathe(p.o, [[R, -0.5], [R, 0.22], [0, 0.24, FLOOR]], 28, CONCRETE)
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; b.column(polar(p, R * 0.9, a, 0.2), polar(p, R * 0.9, a, H), 0.09, 0.08, 8, c.pale) }
  b.lathe(p.o, [[R * 0.98, H], [R * 0.98, H + 0.3, c.main], [R * 0.5, H + 0.3 + R * 0.17, c.second], [0, H + 0.3 + R * 0.24, c.second]], 28, c.main)
  b.lathe(p.o, [[0, H], [R * 0.98, H]].reverse() as Array<[number, number]>, 28, c.pale)
  ringFence(near, p, R * 0.97, STEEL)
}

/**
 * The station of a coaster: the track down its middle, a deck on both sides at the floor of
 * the cars, gates along the edge, a roof over all of it. `half0`, `half1`: how far each deck goes
 * out; `gap`: how far from the middle the outer tracks of several are.
 */
export function station(b: RideSolid, near: Near, p: Plot, deckM: number, half0: number, half1: number, c: Paints, timber: boolean, gap = 0): void {
  const L = p.hx, IN = 1.25 + gap, H = deckM + 3.3, post: Tone = timber ? BOARD : c.pale
  for (const [s, w] of [[1, half0], [-1, half1]] as const) {
    if (w < IN + 1.2) continue
    const y0 = s > 0 ? IN : -w, y1 = s > 0 ? w : -IN
    box(b, p, -L, y0, -0.6, L, y1, deckM, timber ? BOARD : CONCRETE); box(b, p, -L - 0.05, y0 - (s < 0 ? 0.05 : 0), deckM, L + 0.05, y1 + (s > 0 ? 0.05 : 0), deckM + 0.05, FLOOR)
    // The edge people keep behind, and the gates.
    near.block(p.o, p.ux, p.uy, -L, s > 0 ? IN : -IN - 0.1, deckM + 0.05, L, s > 0 ? IN + 0.1 : -IN, deckM + 0.058, [0.55, 0.42, 0.10])
    for (let x = -L + 1.2; x < L - 1; x += 2.1) { near.block(at(p, x, s * (IN + 0.75), deckM + 0.05), p.ux, p.uy, 0, -0.04, 0.12, 1.5, 0.04, 1.0, STEEL, true); near.block(at(p, x - 0.1, s * (IN + 0.75), deckM + 0.05), p.ux, p.uy, -0.05, -0.05, 0, 0.05, 0.05, 1.15, c.main) }
    railing(near, [at(p, -L, s * w, deckM + 0.05), at(p, L, s * w, deckM + 0.05)], STEEL)
    // Up from the ground at one end, down at the other.
    const go = Math.min(6, deckM * 1.9)
    if (deckM > 0.5) steps(b, near, at(p, s * (L + go), s * (w - 1), 0), at(p, s * L, s * (w - 1), deckM), 1.7, CONCRETE, STEEL, deckM < 2.6)
    const n = Math.max(2, Math.round((L * 2) / 5))
    for (let i = 0; i <= n; i++) { const x = -L + 0.3 + ((L * 2 - 0.6) * i) / n; b.beam(at(p, x, s * (w - 0.3), deckM), at(p, x, s * (w - 0.3), H), 0.22, 0.22, post); near.beam(at(p, x, s * (w - 0.3), H - 0.9), at(p, x, s * (w - 1.2), H - 0.05), 0.12, 0.14, post) }
  }
  // One roof: two slopes, their ends closed with boards.
  const e = 0.7, y0 = -Math.max(half1, IN + 0.8) - e, y1 = Math.max(half0, IN + 0.8) + e, m = (y0 + y1) / 2, rise = (y1 - y0) * 0.17 + 0.4, X = L + e
  const under = (x0: number, x1: number, a: number, za: number, d: number, zd: number, t: Tone): void => b.quad(at(p, x0, d, zd), at(p, x1, d, zd), at(p, x1, a, za), at(p, x0, a, za), t)
  b.quad(at(p, -X, y0, H), at(p, X, y0, H), at(p, X, m, H + rise), at(p, -X, m, H + rise), c.second); b.quad(at(p, X, y1, H), at(p, -X, y1, H), at(p, -X, m, H + rise), at(p, X, m, H + rise), c.second)
  under(-X, X, y0, H - 0.16, m, H + rise - 0.16, FLOOR); under(-X, X, m, H + rise - 0.16, y1, H - 0.16, FLOOR)
  for (const y of [y0, y1]) { const s = y === y0 ? -1 : 1, q = [at(p, -X, y, H - 0.2), at(p, X, y, H - 0.2), at(p, X, y, H + 0.03), at(p, -X, y, H + 0.03)] as const; if (s < 0) b.quad(q[0], q[1], q[2], q[3], c.main); else b.quad(q[3], q[2], q[1], q[0], c.main) }
  // Its sheets and their seams, the ridge over them, and the rafters one sees from the platform.
  const shade = (k: number): Tone => [c.second[0] * k, c.second[1] * k, c.second[2] * k], seam = shade(0.8), cap = shade(1.18), sheets = Math.max(4, Math.round((X * 2) / 1.2))
  for (let i = 0; i <= sheets; i++) { const x = -X + 0.03 + ((X * 2 - 0.06) * i) / sheets; for (const y of [y0, y1]) near.beam(at(p, x, y, H + 0.03), at(p, x, m, H + rise + 0.03), 0.05, 0.07, seam) }
  b.beam(at(p, -X, m, H + rise + 0.03), at(p, X, m, H + rise + 0.03), 0.42, 0.1, cap)
  const frames = Math.max(2, Math.round((L * 2) / 5))
  for (let i = 0; i <= frames; i++) { const x = -L + 0.3 + ((L * 2 - 0.6) * i) / frames; for (const y of [y0 + e, y1 - e]) near.beam(at(p, x, y, H - 0.2), at(p, x, m, H + rise - 0.32), 0.14, 0.26, post) }
  for (const x of [-X, X]) { const A = at(p, x, y0, H - 0.2), B = at(p, x, y1, H - 0.2), C = at(p, x, m, H + rise); if (x > 0) b.quad(A, B, C, C, c.main); else b.quad(B, A, C, C, c.main) }
  near.block(at(p, L - 2.4, (half0 >= half1 ? 1 : -1) * (Math.max(half0, half1) - 1.6), deckM + 0.05), p.ux, p.uy, -1.1, -0.9, 0, 1.1, 0.9, 1.0, c.main); near.block(at(p, L - 2.4, (half0 >= half1 ? 1 : -1) * (Math.max(half0, half1) - 1.6), deckM + 0.05), p.ux, p.uy, -1.05, -0.85, 1.0, 1.05, 0.85, 2.3, GLASSY)
}

/** The tower slides start from: a stair that turns inside its frame, a floor where each begins. */
export function slideTower(b: RideSolid, near: Near, p: Plot, floors: ReadonlyArray<number>, c: Paints): void {
  const levels = [...floors].sort((a, d) => a - d), H = levels[levels.length - 1], hx = Math.max(2.2, p.hx), hy = Math.max(1.9, p.hy)
  box(b, p, -hx, -hy, -0.4, hx, hy, 0.08, CONCRETE)
  const nx = Math.max(1, Math.round((hx * 2) / 5.5)), tall = H + 3.1
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) b.beam(at(p, -hx + 0.2 + ((hx * 2 - 0.4) * i) / nx, s * (hy - 0.2), 0), at(p, -hx + 0.2 + ((hx * 2 - 0.4) * i) / nx, s * (hy - 0.2), tall), 0.22, 0.22, c.pale)
  // Bracing on the long sides, a bay at a time.
  for (const s of [-1, 1]) for (let z = 0, k = 0; z < H - 1.5; z += 3.2, k++) { const z1 = Math.min(H, z + 3.2); for (let i = 0; i < nx; i++) { const x0 = -hx + 0.2 + ((hx * 2 - 0.4) * i) / nx, x1 = -hx + 0.2 + ((hx * 2 - 0.4) * (i + 1)) / nx; b.beam(at(p, x0, s * (hy - 0.2), z1), at(p, x1, s * (hy - 0.2), z1), 0.12, 0.2, c.pale); if ((i + k) % 2 === 0) near.beam(at(p, x0, s * (hy - 0.2), z), at(p, x1, s * (hy - 0.2), z1), 0.08, 0.08, c.pale) } }
  // The stair along one long side: flights of three metres, a landing at each end.
  const lane = Math.min(1.35, hy * 0.42), flights = Math.max(1, Math.ceil(H / 2.9)), rise = H / flights, run = Math.min(hx * 2 - 2.2, rise * 1.65)
  for (let i = 0; i < flights; i++) {
    const z0 = rise * i, y = i % 2 ? -hy + 0.3 + lane * 1.55 : -hy + 0.3 + lane * 0.5, x0 = i % 2 ? run / 2 : -run / 2
    steps(b, near, at(p, x0, y, z0 + 0.06), at(p, -x0, y, z0 + rise), lane, STEEL, c.main)
    const ex = -Math.sign(x0); box(b, p, ex > 0 ? run / 2 : -run / 2 - 1.15, -hy + 0.2, z0 + rise - 0.14, ex > 0 ? run / 2 + 1.15 : -run / 2, -hy + 0.4 + lane * 2.1, z0 + rise, FLOOR, true)
  }
  levels.forEach((z, i) => {
    const top = i === levels.length - 1, y0 = top ? -hy + 0.4 + lane * 2.1 : Math.min(hy - 1.3, -hy + 0.4 + lane * 2.1)
    box(b, p, -hx, y0, z - 0.16, hx, hy, z, FLOOR, true)
    railing(near, [at(p, -hx + 0.1, y0, z), at(p, -hx + 0.1, hy - 0.1, z)], c.main); railing(near, [at(p, hx - 0.1, y0, z), at(p, hx - 0.1, hy - 0.1, z)], c.main)
  })
  canopy(b, { ...p, o: [p.o[0], p.o[1], p.o[2]] }, hx, hy, tall, c, H)
}

/** One car of a coaster, its middle over the rails at the origin, forward +X, metres. `lead`: the first, with its nose. */
export function coasterCar(timber: boolean, lead: boolean, tone: Tone, second: Tone): RideSolid {
  const b = new RideSolid(), p: Plot = { o: [0, 0, 0], ux: 1, uy: 0, hx: 1, hy: 1 }, w = 0.86, L = timber ? 1.25 : 1.05
  box(b, p, -L, -0.5, 0.05, L, 0.5, 0.24, DARK, true)
  for (const x of [-L * 0.62, L * 0.62]) for (const s of [-1, 1]) { box(b, p, x - 0.22, s * 0.6 - 0.07, -0.16, x + 0.22, s * 0.6 + 0.07, 0.16, DARK, true) }
  box(b, p, -L * 0.98, -w, 0.24, L * 0.98, w, 0.42, tone, true)
  for (const s of [-1, 1]) box(b, p, -L * 0.98, s * w - (s > 0 ? 0.07 : 0), 0.42, L * 0.98, s * w + (s > 0 ? 0 : 0.07), timber ? 0.98 : 0.72, tone)
  // Two rows: seat, back, and the bar over the knees.
  for (const x of [-L * 0.55, L * 0.42]) for (const s of [-1, 1]) {
    box(b, p, x - 0.3, s * 0.4 - 0.33, 0.42, x + 0.22, s * 0.4 + 0.33, 0.62, second); box(b, p, x - 0.42, s * 0.4 - 0.33, 0.42, x - 0.28, s * 0.4 + 0.33, timber ? 1.15 : 1.45, second)
    b.beam([x + 0.22, s * 0.4 - 0.26, 0.92], [x + 0.22, s * 0.4 + 0.26, 0.92], 0.06, 0.06, STEEL)
  }
  if (lead) { const z: V3[] = [[L, -w, 0.24], [L, w, 0.24], [L, w, 0.98], [L, -w, 0.98]], n: V3[] = [[L + 0.75, -w * 0.55, 0.26], [L + 0.75, w * 0.55, 0.26], [L + 0.62, w * 0.5, 0.6], [L + 0.62, -w * 0.5, 0.6]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(z[j], z[i], n[i], n[j], tone) } b.quad(n[0], n[1], n[2], n[3], second) }
  return b
}

/** A car that straddles a beam: open sided, a roof on four posts. */
export function beamCar(tone: Tone, second: Tone): RideSolid {
  const b = new RideSolid(), p: Plot = { o: [0, 0, 0], ux: 1, uy: 0, hx: 1, hy: 1 }
  for (const s of [-1, 1]) box(b, p, -1.1, s > 0 ? 0.34 : -0.85, -0.6, 1.1, s > 0 ? 0.85 : -0.34, 0.25, tone, true)
  box(b, p, -1.15, -0.85, 0.12, 1.15, 0.85, 0.3, tone, true); box(b, p, -0.5, -0.7, 0.3, -0.1, 0.7, 0.62, second); box(b, p, -0.62, -0.7, 0.3, -0.5, 0.7, 1.1, second)
  for (const x of [-1.05, 1.05]) for (const s of [-1, 1]) b.beam([x, s * 0.78, 0.3], [x, s * 0.78, 1.85], 0.06, 0.06, STEEL)
  box(b, p, -1.25, -0.95, 1.85, 1.25, 0.95, 1.95, second, true)
  return b
}

/** A boat of a log ride: a hollowed trunk. */
export function flumeBoat(): RideSolid {
  const b = new RideSolid(), p: Plot = { o: [0, 0, 0], ux: 1, uy: 0, hx: 1, hy: 1 }
  b.column([-1.7, 0, 0.32], [1.7, 0, 0.32], 0.46, 0.46, 12, BOARD); b.column([1.7, 0, 0.32], [2.0, 0, 0.4], 0.46, 0.2, 12, BOARD); b.quad([1.98, -0.2, 0.2], [1.98, 0.2, 0.2], [1.98, 0.2, 0.6], [1.98, -0.2, 0.6], BOARD)
  box(b, p, -1.5, -0.3, 0.7, 1.4, 0.3, 0.8, DARK)
  return b
}
