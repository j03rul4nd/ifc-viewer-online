// ─── bus-stop-models ──────────────────────────────────────────────────────────
// THE THINGS A BUS STOP IS MADE OF, each modelled once and placed many times.
//
// Metres, foot at z = 0, +X looking at the road, +Y to the left of whoever looks
// at it. Solid parts and glass are two geometries: the glass is drawn after.
// Neutral on purpose: a bus in outline is the only sign, no operator's colours.

import * as THREE from 'three'
import type { BusSlot } from './bus-stop-plan'
import type { P3, RGB } from './street-solids'

/** Linear colours. */
export const STEEL: RGB = [0.115, 0.125, 0.135]
const ALU: RGB = [0.46, 0.475, 0.49]
const PALE: RGB = [0.66, 0.67, 0.67]
const WHITE: RGB = [0.8, 0.8, 0.78]
const WOOD: RGB = [0.33, 0.19, 0.095]
const INK: RGB = [0.07, 0.075, 0.09]
const BLUE: RGB = [0.018, 0.075, 0.27]
const CONCRETE: RGB = [0.4, 0.39, 0.37]
const RUBBER: RGB = [0.05, 0.05, 0.052]

/**
 * Triangles with a colour each, in a frame that can be moved. Drawn from both
 * sides (`busSolidMaterial`), so which way round a face is written does not matter:
 * its normal follows it.
 */
export class Shape {
  pos: number[] = []; nor: number[] = []; col: number[] = []
  private ox = 0; private oy = 0; private c = 1; private s = 0
  at(x: number, y: number, yaw: number): this { this.ox = x; this.oy = y; this.c = Math.cos(yaw); this.s = Math.sin(yaw); return this }
  tri(a: P3, b: P3, c: P3, tone: RGB): void {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n)
    if (l < 1e-9) return
    for (const p of [a, b, c]) {
      this.pos.push(this.ox + p[0] * this.c - p[1] * this.s, this.oy + p[0] * this.s + p[1] * this.c, p[2])
      this.nor.push((n[0] * this.c - n[1] * this.s) / l, (n[0] * this.s + n[1] * this.c) / l, n[2] / l)
      this.col.push(tone[0], tone[1], tone[2])
    }
  }
  quad(a: P3, b: P3, c: P3, d: P3, tone: RGB): void { this.tri(a, b, c, tone); this.tri(a, c, d, tone) }
  /** Eight corners: the foot and the top, each anticlockwise from above. */
  hexa(f: [P3, P3, P3, P3], t: [P3, P3, P3, P3], tone: RGB, under: RGB = tone): void {
    this.quad(t[0], t[1], t[2], t[3], tone)
    this.quad(f[3], f[2], f[1], f[0], under)
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(f[i], f[j], t[j], t[i], tone) }
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tone: RGB, under?: RGB): void {
    const ring = (z: number): [P3, P3, P3, P3] => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]
    this.hexa(ring(z0), ring(z1), tone, under)
  }
  /** Upright, from z0 to z1. */
  post(x: number, y: number, z0: number, z1: number, r0: number, r1: number, tone: RGB, n = 8): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI
      const p = (t: number, r: number, z: number): P3 => [x + Math.cos(t) * r, y + Math.sin(t) * r, z]
      this.quad(p(a, r0, z0), p(b, r0, z0), p(b, r1, z1), p(a, r1, z1), tone)
      this.tri(p(a, r1, z1), p(b, r1, z1), [x, y, z1], tone)
    }
  }
  /** A disc standing across the road: its faces look up and down the traffic. */
  disc(y: number, z: number, r: number, t: number, face: RGB, rim: RGB, n = 24, x = 0): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI
      const p = (w: number, k: number, d: number): P3 => [x + Math.cos(w) * r * k, y + d, z + Math.sin(w) * r * k]
      const h = t / 2
      this.quad(p(a, 1, h), p(a, 1, -h), p(b, 1, -h), p(b, 1, h), rim)
      for (const d of [h, -h]) {
        this.quad(p(a, 0.86, d), p(a, 1, d), p(b, 1, d), p(b, 0.86, d), rim)
        this.tri(p(a, 0.86, d), p(b, 0.86, d), [x, y + d, z], face)
      }
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    for (const [k, v] of [['position', this.pos], ['normal', this.nor], ['color', this.col]] as const) g.setAttribute(k, new THREE.BufferAttribute(Float32Array.from(v), 3))
    g.computeBoundingSphere()
    return g
  }
}

/** The front of a bus, on a face that looks along +Y or −Y (`s`) at `y`, or along ±X with `flat`. */
function busGlyph(o: Shape, u0: number, y: number, z0: number, size: number, s: 1 | -1, ink: RGB, back: RGB, flat = false): void {
  const e = 0.006 * s
  const face = (a: number, b: number, c: number, d: number, tone: RGB, lift = 1): void => {
    const A = u0 + (a - 0.5) * size, B = u0 + (c - 0.5) * size, z = z0 + b * size, t = z0 + d * size, w = y + e * lift
    const p = (u: number, v: number): P3 => (flat ? [w, u, v] : [u, w, v])
    const forward = flat ? s > 0 : s < 0
    if (forward) o.quad(p(A, z), p(B, z), p(B, t), p(A, t), tone); else o.quad(p(B, z), p(A, z), p(A, t), p(B, t), tone)
  }
  face(0.2, 0.16, 0.8, 0.9, ink)
  face(0.27, 0.42, 0.73, 0.74, back, 2)
  face(0.27, 0.24, 0.38, 0.32, back, 2); face(0.62, 0.24, 0.73, 0.32, back, 2)
  face(0.26, 0.06, 0.38, 0.17, ink); face(0.62, 0.06, 0.74, 0.17, ink)
  face(0.1, 0.5, 0.16, 0.7, ink); face(0.84, 0.5, 0.9, 0.7, ink)
}

/** Rows of a timetable on a face that looks along ±Y. */
function rows(o: Shape, x0: number, x1: number, y: number, z0: number, z1: number, s: 1 | -1, n: number): void {
  const line = (a: number, b: number, c: number, d: number, tone: RGB): void => {
    const w = y + 0.006 * s
    if (s < 0) o.quad([a, w, b], [c, w, b], [c, w, d], [a, w, d], tone); else o.quad([c, w, b], [a, w, b], [a, w, d], [c, w, d], tone)
  }
  const h = z1 - z0
  line(x0 + 0.03, z1 - 0.13 * h, x1 - 0.03, z1 - 0.03 * h, BLUE)
  for (let i = 0; i < n; i++) { const z = z0 + 0.05 * h + ((i + 0.3) * 0.76 * h) / n; line(x0 + 0.04, z, x1 - 0.04 - (i % 3) * 0.05, z + (0.3 * 0.76 * h) / n, [0.3, 0.31, 0.33]) }
}

/** A seat of slats on two feet, `len` along the road, looking at it. */
function bench(o: Shape, x: number, y: number, len: number, back: boolean): void {
  for (let i = 0; i < 4; i++) o.box(x - 0.22 + i * 0.115, y - len / 2, 0.43, x - 0.13 + i * 0.115, y + len / 2, 0.465, WOOD)
  for (const s of [-1, 1]) {
    const k = y + s * (len / 2 - 0.25)
    o.box(x - 0.2, k - 0.03, 0.38, x + 0.2, k + 0.03, 0.43, STEEL); o.box(x - 0.03, k - 0.03, 0, x + 0.05, k + 0.03, 0.38, STEEL)
    if (back) o.box(x - 0.3, k - 0.02, 0.43, x - 0.26, k + 0.02, 0.86, STEEL)
  }
  if (back) for (const z of [0.62, 0.76]) o.box(x - 0.27, y - len / 2, z, x - 0.24, y + len / 2, z + 0.09, WOOD)
}

/** Shelter with a glass back and, where there is room, a lit panel at its far end. */
function glassShelter(o: Shape, g: Shape, depth: number, len: number, panel: boolean): void {
  const b = -depth / 2 + 0.12, f = depth / 2, y0 = -len / 2 + 0.12, y1 = len / 2 - 0.12
  const bays = panel ? 3 : 2, top = 2.42
  for (let i = 0; i <= bays; i++) {
    const y = y0 + ((y1 - y0) * i) / bays
    o.box(b - 0.04, y - 0.04, 0, b + 0.04, y + 0.04, top, STEEL)
    // The arm that carries the roof out over the pavement.
    o.hexa([[b, y - 0.03, top - 0.16], [f - 0.12, y - 0.03, top - 0.05], [f - 0.12, y + 0.03, top - 0.05], [b, y + 0.03, top - 0.16]],
      [[b, y - 0.03, top], [f - 0.12, y - 0.03, top + 0.01], [f - 0.12, y + 0.03, top + 0.01], [b, y + 0.03, top]], STEEL)
    if (i === bays) break
    const a = y + 0.06, c = y + (y1 - y0) / bays - 0.06
    g.quad([b, a, 0.16], [b, c, 0.16], [b, c, 2.2], [b, a, 2.2], [0.62, 0.74, 0.74])
    o.box(b - 0.02, a, 0.12, b + 0.02, c, 0.17, STEEL); o.box(b - 0.02, a, 2.19, b + 0.02, c, 2.24, STEEL)
    // The band that tells people there is glass.
    for (const z of [0.92, 1.0]) o.box(b - 0.006, a, z, b + 0.006, c, z + 0.03, PALE)
  }
  // Roof: a thin tray, dark rim, pale below, falling back a little to its gutter.
  const e = 0.12, z = (x: number): number => top + 0.02 + ((x - b) / (f - b)) * 0.06
  const slab = (x0: number, x1: number, q0: number, q1: number, lo: number, hi: number, tone: RGB, under: RGB): void => o.hexa(
    [[x0, q0, z(x0) + lo], [x1, q0, z(x1) + lo], [x1, q1, z(x1) + lo], [x0, q1, z(x0) + lo]],
    [[x0, q0, z(x0) + hi], [x1, q0, z(x1) + hi], [x1, q1, z(x1) + hi], [x0, q1, z(x0) + hi]], tone, under)
  slab(-depth / 2 - 0.02, f + 0.04, y0 - e, y1 + e, 0, 0.11, STEEL, PALE)
  slab(-depth / 2 + 0.05, f - 0.03, y0 - e + 0.07, y1 + e - 0.07, 0.11, 0.13, ALU, ALU)
  // A strip of light under it.
  o.box(-0.1, y0 + 0.2, top - 0.005, 0.02, y1 - 0.2, top + 0.03, [0.95, 0.93, 0.84])
  bench(o, b + 0.42, panel ? -0.35 : -0.2, panel ? 2.3 : 1.7, true)
  // The timetable, on the glass beside the seat.
  const k = y1 - (panel ? 0.62 : 0.5)
  o.box(b + 0.03, k - 0.3, 0.95, b + 0.08, k + 0.3, 1.85, STEEL)
  const w = b + 0.087
  o.quad([w, k - 0.26, 0.99], [w, k + 0.26, 0.99], [w, k + 0.26, 1.81], [w, k - 0.26, 1.81], WHITE)
  o.quad([w + 0.004, k - 0.23, 1.68], [w + 0.004, k + 0.23, 1.68], [w + 0.004, k + 0.23, 1.78], [w + 0.004, k - 0.23, 1.78], BLUE)
  for (let i = 0; i < 7; i++) o.quad([w + 0.004, k - 0.22, 1.05 + i * 0.085], [w + 0.004, k + 0.2 - (i % 3) * 0.06, 1.05 + i * 0.085], [w + 0.004, k + 0.2 - (i % 3) * 0.06, 1.08 + i * 0.085], [w + 0.004, k - 0.22, 1.08 + i * 0.085], [0.32, 0.33, 0.35])
  if (panel) {
    // The end panel: a frame round a pale, wordless poster.
    const p0 = b + 0.18, p1 = f - 0.22, y = y1 - 0.02
    o.box(p0, y - 0.07, 0.08, p1, y + 0.07, 2.2, STEEL)
    for (const s of [-1, 1] as const) {
      const q = y + s * 0.076
      const face = (u0: number, v0: number, u1: number, v1: number, tone: RGB, lift = 0): void => {
        const w = q + s * lift
        if (s < 0) o.quad([u0, w, v0], [u1, w, v0], [u1, w, v1], [u0, w, v1], tone); else o.quad([u1, w, v0], [u0, w, v0], [u0, w, v1], [u1, w, v1], tone)
      }
      face(p0 + 0.05, 0.3, p1 - 0.05, 2.1, [0.7, 0.72, 0.72])
      face(p0 + 0.05, 0.3, p1 - 0.05, 0.95, [0.34, 0.44, 0.47], 0.004)
      face(p0 + 0.05, 0.95, p1 - 0.05, 1.12, [0.52, 0.58, 0.58], 0.004)
    }
  }
  // The sign over the roof, at the head of the stop, for the driver and for the street.
  const m = panel ? y1 - 0.3 : y1 - 0.2
  o.box(f - 0.16, m - 0.03, top, f - 0.1, m + 0.03, top + 0.72, STEEL)
  o.box(f - 0.4, m - 0.035, top + 0.26, f + 0.12, m + 0.035, top + 0.78, BLUE)
  for (const s of [1, -1] as const) busGlyph(o, f - 0.14, m + s * 0.035, top + 0.28, 0.48, s, WHITE, BLUE)
}

/** Pole with a flag and a timetable case. */
function flagPole(o: Shape): void {
  o.post(0, 0, 0, 0.05, 0.16, 0.14, STEEL, 12)
  o.post(0, 0, 0.05, 2.95, 0.038, 0.038, ALU, 8)
  // The flag hangs towards the road: its faces look up and down the street.
  o.box(0.05, -0.02, 2.33, 0.55, 0.02, 2.9, BLUE)
  for (const s of [1, -1] as const) busGlyph(o, 0.3, s * 0.02, 2.37, 0.48, s, WHITE, BLUE)
  o.box(-0.26, -0.035, 1.0, 0.2, 0.035, 1.72, ALU)
  for (const s of [1, -1] as const) {
    const y = s * 0.037
    if (s < 0) o.quad([-0.23, y, 1.03], [0.17, y, 1.03], [0.17, y, 1.69], [-0.23, y, 1.69], WHITE)
    else o.quad([0.17, y, 1.03], [-0.23, y, 1.03], [-0.23, y, 1.69], [0.17, y, 1.69], WHITE)
    rows(o, -0.23, 0.17, y, 1.03, 1.69, s, 6)
  }
}

/** The pole of a Japanese stop: heavy foot, round head, name board, timetable. */
function japanPole(o: Shape): void {
  o.post(0, 0, 0, 0.1, 0.27, 0.25, CONCRETE, 14); o.post(0, 0, 0.1, 0.16, 0.25, 0.1, CONCRETE, 14)
  for (const x of [-0.24, 0.24]) o.post(x, 0, 0.14, 2.02, 0.018, 0.018, PALE, 6)
  o.post(0, 0, 0.14, 2.1, 0.024, 0.024, PALE, 6)
  o.disc(0, 2.4, 0.31, 0.05, WHITE, BLUE)
  for (const s of [1, -1] as const) busGlyph(o, 0, s * 0.026, 2.2, 0.4, s, BLUE, WHITE)
  // The board with the name (its words are a plate) and the one with the hours.
  o.box(-0.33, -0.022, 1.8, 0.33, 0.022, 2.02, WHITE)
  o.box(-0.29, -0.025, 0.74, 0.29, 0.025, 1.74, PALE)
  for (const s of [1, -1] as const) {
    const y = s * 0.027
    if (s < 0) o.quad([-0.26, y, 0.78], [0.26, y, 0.78], [0.26, y, 1.7], [-0.26, y, 1.7], WHITE)
    else o.quad([0.26, y, 0.78], [-0.26, y, 0.78], [-0.26, y, 1.7], [0.26, y, 1.7], WHITE)
    rows(o, -0.26, 0.26, y, 0.78, 1.7, s, 9)
  }
}

/** Japanese shelter: a long thin roof on slim posts at the back, milky panels, a plain bench. */
function japanShelter(o: Shape, g: Shape, depth: number, len: number): void {
  const b = -depth / 2 + 0.22, f = depth / 2, n = len > 4 ? 3 : 2, top = 2.45
  const spots = Array.from({ length: n }, (_, i) => -len / 2 + 0.45 + ((len - 0.9) * i) / (n - 1))
  for (const y of spots) {
    o.post(b, y, 0, 0.03, 0.12, 0.12, ALU, 8)
    o.post(b, y, 0.03, top, 0.045, 0.045, ALU, 8)
    o.hexa([[b - 0.2, y - 0.03, top - 0.03], [f - 0.1, y - 0.03, top + 0.06], [f - 0.1, y + 0.03, top + 0.06], [b - 0.2, y + 0.03, top - 0.03]],
      [[b - 0.2, y - 0.03, top + 0.05], [f - 0.1, y - 0.03, top + 0.12], [f - 0.1, y + 0.03, top + 0.12], [b - 0.2, y + 0.03, top + 0.05]], ALU)
  }
  // Roof, in three shallow folds so its edge is not a plank.
  const z = (x: number): number => top + 0.06 + ((x - b) / (f - b)) * 0.07
  const xs = [-depth / 2, -depth / 2 + 0.06, f - 0.06, f], lo = [0.03, 0, 0, 0.03], hi = [0.05, 0.075, 0.075, 0.05]
  for (let i = 0; i < 3; i++) {
    const [x0, x1] = [xs[i], xs[i + 1]], y0 = -len / 2, y1 = len / 2
    o.hexa([[x0, y0, z(x0) + lo[i]], [x1, y0, z(x1) + lo[i + 1]], [x1, y1, z(x1) + lo[i + 1]], [x0, y1, z(x0) + lo[i]]],
      [[x0, y0, z(x0) + hi[i]], [x1, y0, z(x1) + hi[i + 1]], [x1, y1, z(x1) + hi[i + 1]], [x0, y1, z(x0) + hi[i]]], PALE, WHITE)
  }
  o.box(-0.06, -len / 2 + 0.4, top + 0.02, 0.04, len / 2 - 0.4, top + 0.06, [0.95, 0.94, 0.88])
  for (let i = 1; i < n; i++) {
    const a = spots[i - 1] + 0.09, c = spots[i] - 0.09
    g.quad([b, a, 0.35], [b, c, 0.35], [b, c, 1.95], [b, a, 1.95], [0.86, 0.9, 0.9])
    for (const q of [0.32, 1.12, 1.94]) o.box(b - 0.018, a - 0.05, q, b + 0.018, c + 0.05, q + 0.035, ALU)
  }
  // Seats of one plank each, on their own feet.
  const seat = (y: number): void => {
    o.box(b + 0.2, y - 0.75, 0.4, b + 0.52, y + 0.75, 0.44, [0.16, 0.3, 0.36])
    for (const s of [-0.6, 0.6]) o.box(b + 0.32, y + s - 0.025, 0, b + 0.38, y + s + 0.025, 0.4, ALU)
  }
  if (n === 3) { seat((spots[0] + spots[1]) / 2); seat((spots[1] + spots[2]) / 2) } else seat(0)
}

/** What a bay of a terminal has at its head: a wide timetable on two feet. */
function bayBoard(o: Shape): void {
  for (const y of [-0.46, 0.46]) { o.box(-0.03, y - 0.03, 0, 0.03, y + 0.03, 1.95, ALU); o.box(-0.2, y - 0.03, 0, 0.2, y + 0.03, 0.05, ALU) }
  o.box(-0.035, -0.5, 0.75, 0.035, 0.5, 1.95, ALU)
  for (const s of [1, -1] as const) {
    const x = s * 0.038
    const face = (a: number, b: number, c: number, d: number, tone: RGB, k = 0): void => {
      const w = x + s * k
      if (s > 0) o.quad([w, a, b], [w, c, b], [w, c, d], [w, a, d], tone); else o.quad([w, c, b], [w, a, b], [w, a, d], [w, c, d], tone)
    }
    face(-0.45, 0.8, 0.45, 1.9, WHITE); face(-0.45, 1.76, 0.45, 1.9, BLUE, 0.004)
    for (const [a, c] of [[-0.42, -0.02], [0.02, 0.42]]) for (let i = 0; i < 8; i++) face(a, 0.86 + i * 0.105, c - (i % 3) * 0.05, 0.9 + i * 0.105, [0.3, 0.31, 0.33], 0.004)
  }
}

function bin(o: Shape): void {
  o.post(0, 0, 0.12, 0.78, 0.17, 0.2, ALU, 12); o.post(0, 0, 0.78, 0.84, 0.215, 0.2, STEEL, 12); o.box(-0.05, -0.05, 0, 0.05, 0.05, 0.12, STEEL)
}

export interface BusModel { solid: THREE.BufferGeometry; glass: THREE.BufferGeometry | null; milky?: boolean }

export function busStopModel(slot: BusSlot): BusModel {
  const o = new Shape(), g = new Shape()
  switch (slot) {
    case 'shelter': glassShelter(o, g, 1.9, 4.5, true); break
    case 'shelter-narrow': glassShelter(o, g, 1.25, 3.4, false); break
    case 'flag': flagPole(o); break
    case 'pole-jp': japanPole(o); break
    case 'shelter-jp': japanShelter(o, g, 1.7, 5.2); break
    case 'shelter-jp-short': japanShelter(o, g, 1.2, 3.2); break
    case 'bay-board': bayBoard(o); break
    case 'bench': bench(o, 0.05, 0, 1.8, true); break
    case 'bin': bin(o); break
  }
  return { solid: o.geometry(), glass: g.pos.length ? g.geometry() : null, milky: slot.startsWith('shelter-jp') }
}

/** A plain city bus, 12 m, looking along +X: body pale, windows dark, nobody's colours. `doors`: +1 on its left (Japan), −1 on its right. */
export function busGeometry(doors: 1 | -1): THREE.BufferGeometry {
  const o = new Shape(), L = 6, W = 1.26, GLASS: RGB = [0.035, 0.045, 0.055], BODY: RGB = [0.66, 0.68, 0.68], SKIRT: RGB = [0.13, 0.2, 0.24]
  // Half of its cross section from the skirt up, each step with the colour of the panel over it.
  const half: Array<[y: number, z: number, tone: RGB]> = [
    [W - 0.03, 0.3, SKIRT], [W, 0.62, BODY], [W, 1.2, GLASS], [W - 0.025, 2.38, BODY], [W - 0.07, 2.62, BODY], [W - 0.22, 2.82, BODY], [W - 0.5, 2.92, BODY],
  ]
  // Where it is cut along its length: both ends drawn in, so no corner is a box's.
  const cuts: Array<[x: number, narrow: number, lean: number]> = [[-L, 0.24, 0.03], [-L + 0.22, 0, 0.02], [L - 0.36, 0, 0.12], [L - 0.06, 0.2, 0.2]]
  const at = (c: number, i: number, s: number): P3 => {
    const [x, narrow, lean] = cuts[c], [y, z] = half[i], up = Math.max(0, z - 1) / 1.92
    return [x + (c < 2 ? lean : -lean * 1.6) * up, s * Math.max(0.2, y - narrow), z]
  }
  for (let i = 0; i + 1 < half.length; i++) {
    const tone = half[i][2]
    for (const s of [-1, 1]) for (let c = 0; c < 3; c++) o.quad(at(c, i, s), at(c + 1, i, s), at(c + 1, i + 1, s), at(c, i + 1, s), tone)
    for (const c of [0, 3]) o.quad(at(c, i, -1), at(c, i, 1), at(c, i + 1, 1), at(c, i + 1, -1), tone)
  }
  const top = half.length - 1
  for (let c = 0; c < 3; c++) o.quad(at(c, top, -1), at(c + 1, top, -1), at(c + 1, top, 1), at(c, top, 1), BODY)
  for (let c = 0; c < 3; c++) o.quad(at(c, 0, -1), at(c + 1, 0, -1), at(c + 1, 0, 1), at(c, 0, 1), RUBBER)
  o.box(-4.6, -0.7, 2.9, -1.4, 0.7, 3.1, PALE); o.box(0.6, -0.55, 2.9, 2.4, 0.55, 3.04, PALE)
  for (const s of [-1, 1]) {
    // Pillars between the windows, lamps, and the mirror on its arm.
    for (let x = -5.6; x < 5.3; x += 1.56) o.box(x, s > 0 ? W - 0.03 : -W - 0.004, 1.2, x + 0.07, s > 0 ? W + 0.004 : -W + 0.03, 2.4, [0.1, 0.11, 0.12])
    o.box(5.82, s * 0.8 - 0.17, 0.7, 5.955, s * 0.8 + 0.17, 0.86, [0.9, 0.9, 0.84]); o.box(-6.01, s * 0.84 - 0.09, 0.78, -5.96, s * 0.84 + 0.09, 1.14, [0.5, 0.03, 0.02])
    o.box(5.7, s * 1.12 - 0.02, 2.42, 6.12, s * 1.12 + 0.02, 2.47, RUBBER); o.box(6.05, s * 1.14 - 0.1, 1.98, 6.12, s * 1.14 + 0.1, 2.44, RUBBER)
  }
  // The line's board, lit and without a word, and the bumper.
  o.box(5.6, -0.72, 2.44, 5.76, 0.72, 2.64, [0.95, 0.62, 0.12])
  o.box(5.9, -0.95, 0.34, 5.99, 0.95, 0.56, RUBBER)
  for (const x of [-3.4, 3.3]) for (const s of [-1, 1]) {
    // Each wheel, across the body.
    const n = 14, y0 = s * (W - 0.24), y1 = s * (W + 0.02)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI, b = ((i + 1) / 8) * Math.PI, y = s * (W + 0.006), q = (t: number): P3 => [x + Math.cos(t) * 0.6, y, 0.46 + Math.sin(t) * 0.6]
      o.tri(q(a), q(b), [x, y, 0.46], INK)
    }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, r = 0.48
      const p = (t: number, y: number, k = 1): P3 => [x + Math.cos(t) * r * k, y, 0.48 + Math.sin(t) * r * k]
      const face = (A: P3, B: P3, C: P3, tone: RGB): void => (s < 0 ? o.tri(A, B, C, tone) : o.tri(A, C, B, tone))
      face(p(a, y1), p(b, y1), [x, y1, 0.48], RUBBER)
      face(p(a, y1 + s * 0.01, 0.55), p(b, y1 + s * 0.01, 0.55), [x, y1 + s * 0.01, 0.48], ALU)
      if (s < 0) o.quad(p(a, y0), p(b, y0), p(b, y1), p(a, y1), RUBBER); else o.quad(p(a, y1), p(b, y1), p(b, y0), p(a, y0), RUBBER)
    }
  }
  // Doors, on the side of the kerb: two leaves of glass in a frame.
  for (const x of [4.3, -0.7]) {
    const slab = (x0: number, z0: number, x1: number, z1: number, out: number, tone: RGB): void => o.box(x0, doors > 0 ? W - 0.05 : -W - out, z0, x1, doors > 0 ? W + out : -W + 0.05, z1, tone)
    slab(x, 0.36, x + 1.24, 2.42, 0.012, INK)
    for (const k of [0, 1]) slab(x + 0.07 + k * 0.57, 0.5, x + 0.6 + k * 0.57, 2.32, 0.02, [0.11, 0.15, 0.165])
  }
  return o.geometry()
}

export function busSolidMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.5, side: THREE.DoubleSide })
  // The tubes under the roofs and the bus's board, the only things painted this bright, are lamps.
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vColor.rgb * step( 0.935, vColor.r ) * 0.85;`)
  }
  m.customProgramCacheKey = () => 'bus-lamps'
  return m
}

export function busGlassMaterial(milky: boolean): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: milky ? 0.55 : 0.26, roughness: milky ? 0.5 : 0.06, metalness: 0, side: THREE.DoubleSide, depthWrite: false,
  })
}
