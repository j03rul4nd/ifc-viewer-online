// ─── entrance-models ──────────────────────────────────────────────────────────
// THE LITTLE BUILDINGS OF STATION MOUTHS: the house over a stair, the glass
// roof, the frame of a doorway, the doors of a hall, the gate under a viaduct.
//
// Plan metres, x along the way down (or out of the wall), z up. The hole itself
// is metro-entrance-mesh's; this writes only what stands round it.

import type { EntrancePlan } from './metro-entrance'
import type { SignGlyph } from './entrance-style'
import { STRIP_ASPECT, type Plates } from './entrance-plates'
import type { P3, RGB, Solids } from './street-solids'

export const STONE: RGB = [0.418, 0.392, 0.342], STEEL: RGB = [0.1, 0.115, 0.125], FRAME: RGB = [0.33, 0.35, 0.37]
export const DARK: RGB = [0.035, 0.04, 0.05], SIGN_BLUE: RGB = [0.02, 0.1, 0.36], SIGN_WHITE: RGB = [0.9, 0.92, 0.94]
/** The band a plate is set in: the ground colour of the plate itself, so that no edge shows. */
const BAND: RGB = [0.0045, 0.03, 0.185]
const PANEL: RGB = [0.531, 0.547, 0.531], ROOF: RGB = [0.253, 0.274, 0.285], CEILING: RGB = [0.502, 0.502, 0.473]
const LAMP: RGB = [1, 0.95, 0.84], GLOW: RGB = [0.045, 0.037, 0.024]
const PANE: RGB = [0.6, 0.75, 0.79], LEAF: RGB = [0.5, 0.52, 0.54]
const TACTILE: RGB = [0.62, 0.5, 0.2]

export interface Kit {
  out: Solids
  glass: Solids
  /** Light, added to what is behind it: lamps, and the glow they leave on the walls. */
  lamps: Solids
  plates: Plates
  glyph: SignGlyph
  /** Ground at a point of the plan being built. */
  g(x: number, y: number): number
}

/** Outer wall of a house over a stair. */
export const HOUSE_WALL_M = 0.16

/** A bar of rectangular section between two points of the plan being built. */
export function beam(out: Solids, a: P3, b: P3, wide: number, high: number, tone: RGB): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * wide / 2, ny = ((b[0] - a[0]) / l) * wide / 2
  const c = (p: P3, s: number, z: number): P3 => [p[0] + nx * s, p[1] + ny * s, p[2] + z]
  const h = high / 2
  out.quad(c(a, -1, h), c(b, -1, h), c(b, 1, h), c(a, 1, h), tone)
  out.quad(c(a, 1, -h), c(b, 1, -h), c(b, -1, -h), c(a, -1, -h), tone)
  out.quad(c(a, -1, -h), c(b, -1, -h), c(b, -1, h), c(a, -1, h), tone)
  out.quad(c(b, 1, -h), c(a, 1, -h), c(a, 1, h), c(b, 1, h), tone)
  out.quad(c(a, 1, -h), c(a, -1, -h), c(a, -1, h), c(a, 1, h), tone)
  out.quad(c(b, -1, -h), c(b, 1, -h), c(b, 1, h), c(b, -1, h), tone)
}

/** The words over a door that looks towards −x (`out` = −1) or +x (1). */
function band(p: EntrancePlan, k: Kit, x: number, z: number, h: number, half: number, dir: 1 | -1): void {
  if (!p.metro) return
  const w = Math.min(2 * half - 0.2, h * STRIP_ASPECT), kh = w / STRIP_ASPECT, z0 = z + (h - kh) / 2
  const c = k.out.c, s = k.out.s
  const at = (u: number, v: number, zz: number): P3 => [k.out.ox + u * c - v * s, k.out.oy + u * s + v * c, zz]
  // Read from outside: left to right goes to −y when looking towards −x … and the other way round.
  const a = at(x, dir > 0 ? -w / 2 : w / 2, z0), b = at(x, dir > 0 ? w / 2 : -w / 2, z0)
  k.plates.add({ glyph: k.glyph, ref: p.ref, name: p.name }, false, a, [b[0] - a[0], b[1] - a[1], 0], [0, 0, kh])
}

/**
 * A house over a stair: panels to the waist, glass to the lintel, a closed back
 * and a flat roof, open at the head of the stairs. `L`×`W` outside; the stairs
 * start `inset` in from the front.
 */
export function stairHouse(p: EntrancePlan, k: Kit, L: number, W: number, H: number, base: number): void {
  const { out, glass } = k, T = HOUSE_WALL_M, y1 = W / 2, y0 = y1 - T
  const sill = 1.05, head = Math.min(H - 0.32, 2.35), foot = (x: number, y: number): number => Math.min(k.g(x, y) - 0.1, base)
  glass.at(p.x, p.y, p.yaw)
  // Each wall: a plinth that follows the ground, a panel, glass between posts.
  const bays = Math.max(2, Math.round(L / 1.35))
  for (const s of [-1, 1] as const) {
    const a = s > 0 ? y0 : -y1, b = s > 0 ? y1 : -y0, m = (a + b) / 2
    out.box(0, a, base - 1, L, b, base + 0.14, STONE, foot)
    out.box(0.02, a + 0.02, base + 0.14, L - T, b - 0.02, base + sill, PANEL)
    out.box(0, a, base + sill, L - T, b, base + sill + 0.05, FRAME)
    out.box(0, a, base + head, L - T, b, base + H, PANEL)
    for (let i = 0; i < bays; i++) {
      const x = ((L - T) * i) / bays
      out.box(x, m - 0.045, base + sill, x + 0.07, m + 0.045, base + head, FRAME)
    }
    glass.quad([0, m, base + sill], [L - T, m, base + sill], [L - T, m, base + head], [0, m, base + head], PANE)
    // The handrail inside, on brackets.
    const r = s * (y0 - 0.07)
    out.box(0.1, r - 0.02, base + 0.88, Math.min(L * 0.3, 1.2), r + 0.02, base + 0.92, LEAF)
  }
  out.box(L - T, -y1, base - 1, L, y1, base + 0.14, STONE, foot)
  out.box(L - T, -y1 + 0.02, base + 0.14, L - 0.02, y1 - 0.02, base + H, PANEL)
  // The roof: a thin slab with a shadow gap, its edge a gutter.
  out.box(-0.45, -y1 - 0.14, base + H, L + 0.14, y1 + 0.14, base + H + 0.16, ROOF)
  out.quad([-0.45, y1 + 0.14, base + H], [L, y1 + 0.14, base + H], [L, -y1 - 0.14, base + H], [-0.45, -y1 - 0.14, base + H], CEILING)
  // Two lines of light under it: what makes the inside of a mouth by day.
  k.lamps.at(p.x, p.y, p.yaw)
  for (const y of [-0.28, 0.28]) {
    const e = y * W, x1 = Math.max(0.6, L - 0.6)
    k.lamps.quad([0.25, e + 0.07, base + H - 0.012], [x1, e + 0.07, base + H - 0.012], [x1, e - 0.07, base + H - 0.012], [0.25, e - 0.07, base + H - 0.012], LAMP)
  }
  // What those lamps leave on the walls: nothing by day, a lit stair by night.
  const e = 0.006, rear = L - T - e, u = y0 - e, z0 = base + 0.02, z1 = base + H - e
  k.lamps.quad([rear, -u, z0], [rear, u, z0], [rear, u, z1], [rear, -u, z1], GLOW)
  k.lamps.quad([0.1, u, z1 - 0.004], [rear, u, z1 - 0.004], [rear, -u, z1 - 0.004], [0.1, -u, z1 - 0.004], GLOW)
  for (const s of [-1, 1]) for (const [a, b] of [[z0, base + sill], [base + head, z1]]) {
    k.lamps.quad([0.1, s * u, a], [rear, s * u, a], [rear, s * u, b], [0.1, s * u, b], GLOW)
  }
  // The band over the way in.
  const h = Math.max(0.3, Math.min(0.46, H - 2.35)), z = base + H - h - 0.02
  out.box(-0.06, -y1, z, 0.02, y1, base + H, BAND)
  band(p, k, -0.068, z, h, y1, -1)
  for (const s of [-1, 1]) out.box(-0.05, s > 0 ? y0 : -y1, base, 0.09, s > 0 ? y1 : -y0, z, FRAME)
}

/** A glass roof on slim posts, higher over the way in. */
export function canopy(p: EntrancePlan, k: Kit, base: number): void {
  const { out, glass } = k, { lengthM: l, widthM: w } = p
  const y = w / 2 + 0.24, x0 = -0.5, x1 = l + 0.3, H0 = 2.95, H1 = 2.65, t = 0.055
  glass.at(p.x, p.y, p.yaw)
  const top = (x: number): number => base + H0 + ((H1 - H0) * (x - x0)) / (x1 - x0)
  for (const side of [-1, 1] as const) {
    for (const x of [0.45, l + 0.08]) out.box(x - t, side * y - t, base, x + t, side * y + t, top(x), FRAME)
    beam(out, [x0, side * y, top(x0)], [x1, side * y, top(x1)], 0.07, 0.14, FRAME)
  }
  const bays = Math.max(2, Math.round((x1 - x0) / 1.3))
  for (let i = 0; i <= bays; i++) {
    const x = x0 + ((x1 - x0) * i) / bays
    beam(out, [x, -y - 0.18, top(x)], [x, y + 0.18, top(x)], 0.06, i === 0 || i === bays ? 0.16 : 0.08, FRAME)
  }
  glass.quad([x0, -y - 0.18, top(x0) + 0.09], [x1, -y - 0.18, top(x1) + 0.09], [x1, y + 0.18, top(x1) + 0.09], [x0, y + 0.18, top(x0) + 0.09], [0.66, 0.78, 0.8])
  if (p.ref || p.name) {
    out.box(x0 - 0.03, -y - 0.18, top(x0) - 0.34, x0 + 0.02, y + 0.18, top(x0) + 0.08, BAND)
    band(p, k, x0 - 0.038, top(x0) - 0.33, 0.4, y + 0.18, -1)
  }
}

/** Height of a doorway cut in a wall, and of the doors of a hall. */
export const DOOR_H = 2.5, HALL_H = 3

/**
 * The frame of a doorway in a wall. Flush: a lining a hand deep and the band
 * over it. A canopy and brackets, which it had, made it a box stuck on a house.
 */
export function doorFrame(p: EntrancePlan, k: Kit, z: number): void {
  const { out } = k, w = p.widthM / 2, H = DOOR_H
  out.box(0.01, -w, z - 0.4, 0.42, w, z + 0.015, STONE)
  out.quad([0.05, -w, z + 0.02], [0.37, -w, z + 0.02], [0.37, w, z + 0.02], [0.05, w, z + 0.02], TACTILE)
  for (const s of [-1, 1]) out.box(0, s > 0 ? w : -w - 0.1, z - 0.4, 0.1, s > 0 ? w + 0.1 : -w, z + H + 0.02, FRAME)
  out.box(0, -w - 0.1, z + H, 0.1, w + 0.1, z + H + 0.06, FRAME)
  out.box(0, -w - 0.1, z + H + 0.06, 0.12, w + 0.1, z + H + 0.52, BAND)
  band(p, k, 0.128, z + H + 0.08, 0.42, w + 0.1, 1)
}

/** The doors of a station hall: pairs of glass leaves under one flat canopy. */
export function hallDoors(p: EntrancePlan, k: Kit, z: number): void {
  const { out, glass } = k, w = p.widthM / 2, H = HALL_H, n = Math.max(1, Math.round(p.widthM / 1.9)), step = p.widthM / n
  glass.at(p.x, p.y, p.yaw)
  out.box(0.01, -w, z - 0.4, 0.9, w, z + 0.015, STONE)
  out.quad([0.35, -w, z + 0.02], [0.7, -w, z + 0.02], [0.7, w, z + 0.02], [0.35, w, z + 0.02], TACTILE)
  for (let i = 0; i <= n; i++) { const y = -w + step * i; out.box(0, y - 0.06, z - 0.4, 0.16, y + 0.06, z + H, FRAME) }
  out.box(0, -w - 0.06, z + 2.25, 0.14, w + 0.06, z + 2.33, FRAME)
  out.box(0, -w - 0.06, z + H, 0.16, w + 0.06, z + H + 0.1, FRAME)
  for (let i = 0; i < n; i++) {
    const y = -w + step * i + 0.06, m = y + step / 2 - 0.06, e = y + step - 0.12
    for (const [a, b] of [[y, m], [m, e]]) {
      for (const v of [a, b - 0.05]) out.box(0.05, v, z + 0.02, 0.09, v + 0.05, z + 2.25, LEAF)
      out.box(0.05, a, z + 0.02, 0.09, b, z + 0.12, LEAF)
      out.box(0.05, a, z + 0.98, 0.1, b, z + 1.03, LEAF)
    }
    glass.quad([0.07, y, z + 0.1], [0.07, e, z + 0.1], [0.07, e, z + H], [0.07, y, z + H], PANE)
  }
  out.box(0, -w - 0.5, z + H + 0.1, 1.9, w + 0.5, z + H + 0.26, FRAME)
  out.quad([0, w + 0.5, z + H + 0.098], [1.9, w + 0.5, z + H + 0.098], [1.9, -w - 0.5, z + H + 0.098], [0, -w - 0.5, z + H + 0.098], CEILING)
  k.lamps.at(p.x, p.y, p.yaw)
  for (let i = 0; i < n; i++) {
    const y = -w + step * (i + 0.5)
    k.lamps.quad([0.9, y + 0.3, z + H + 0.09], [1.05, y + 0.3, z + H + 0.09], [1.05, y - 0.3, z + H + 0.09], [0.9, y - 0.3, z + H + 0.09], LAMP)
  }
  out.box(1.86, -w - 0.5, z + H + 0.06, 1.92, w + 0.5, z + H + 0.56, BAND)
  band(p, k, 1.928, z + H + 0.08, 0.46, w + 0.5, 1)
}

/** The way in under a viaduct: two clad piers and a lit beam between them. */
export function gate(p: EntrancePlan, k: Kit, base: number): void {
  const { out } = k, w = p.widthM / 2, H = 2.7, d = 0.28
  for (const s of [-1, 1]) {
    const a = s > 0 ? w : -w - 0.45, b = s > 0 ? w + 0.45 : -w
    out.box(-d, a, base - 1, d, b, base + H, PANEL, (x, y) => Math.min(k.g(x, y) - 0.1, base))
    out.box(-d - 0.02, a - 0.02, base, d + 0.02, b + 0.02, base + 0.16, FRAME)
  }
  out.box(-d - 0.04, -w - 0.5, base + H, d + 0.04, w + 0.5, base + H + 0.62, BAND)
  k.lamps.at(p.x, p.y, p.yaw)
  k.lamps.quad([-0.1, w, base + H - 0.01], [0.1, w, base + H - 0.01], [0.1, -w, base + H - 0.01], [-0.1, -w, base + H - 0.01], LAMP)
  band(p, k, d + 0.048, base + H + 0.06, 0.5, w + 0.5, 1)
  band(p, k, -d - 0.048, base + H + 0.06, 0.5, w + 0.5, -1)
}

/** The station sign on its post, the same from both sides, with the exit's number under it. */
export function stationSign(k: Kit, x: number, y: number, z: number, plate: 'disc' | 'square', ref?: string, post = 3.05): void {
  const { out } = k, R = 0.42, T = 0.05, SEG = plate === 'disc' ? 20 : 4
  if (post > 0) out.box(x - 0.045, y - 0.045, z - 0.3, x + 0.045, y + 0.045, z + post - R * 0.4, STEEL)
  const cz = z + (post > 0 ? post : 2.75), lit = k.lamps
  lit.ox = out.ox; lit.oy = out.oy; lit.c = out.c; lit.s = out.s
  const r0 = plate === 'disc' ? R : R * 1.3, turn = plate === 'disc' ? 0 : Math.PI / 4
  const ring = (r: number, i: number): [number, number] => [r * Math.cos((2 * Math.PI * i) / SEG + turn), r * Math.sin((2 * Math.PI * i) / SEG + turn)]
  for (const side of [-1, 1] as const) {
    const px = x + side * T
    const face = (pts: Array<[number, number]>, off: number, tone: RGB): void => {
      const p = pts.map(([u, w]): P3 => [px + side * off, y + u * side, cz + w])
      out.quad(p[0], p[1], p[2], p[3], tone)
      // A lit sign: the only thing of a mouth seen from the end of the street by night.
      if (tone === SIGN_WHITE) lit.quad(...pts.map(([u, w]): P3 => [px + side * (off + 0.004), y + u * side, cz + w]) as [P3, P3, P3, P3], [0.2, 0.21, 0.23])
      else if (off === 0) lit.quad(...pts.map(([u, w]): P3 => [px + side * 0.002, y + u * side, cz + w]) as [P3, P3, P3, P3], [0.001, 0.007, 0.03])
    }
    const slab = (u0: number, w0: number, u1: number, w1: number, off: number, tone: RGB): void => face([[u0, w0], [u1, w0], [u1, w1], [u0, w1]], off, tone)
    if (plate === 'square') { const a = r0 * Math.SQRT1_2; slab(-a, -a, a, a, 0, SIGN_BLUE) }
    else for (let i = 0; i < SEG; i += 2) face([[0, 0], ring(r0, i), ring(r0, i + 1), ring(r0, i + 2)], 0, SIGN_BLUE)
    for (let i = 0; i < SEG; i++) face([ring(r0 * 0.86, i), ring(r0 * 0.93, i), ring(r0 * 0.93, i + 1), ring(r0 * 0.86, i + 1)], 0.004, SIGN_WHITE)
    if (k.glyph === 'M') {
      const h = 0.17, w = 0.2, t = 0.052
      slab(-w - t / 2, -h, -w + t / 2, h, 0.006, SIGN_WHITE)
      slab(w - t / 2, -h, w + t / 2, h, 0.006, SIGN_WHITE)
      face([[-w - t / 2, h], [-t / 2, -h * 0.35], [t / 2, -h * 0.35], [-w + t / 2 + 0.012, h]], 0.007, SIGN_WHITE)
      face([[-t / 2, -h * 0.35], [t / 2, -h * 0.35], [w + t / 2, h], [w - t / 2 - 0.012, h]], 0.007, SIGN_WHITE)
    } else if (k.glyph === 'U') {
      slab(-0.17, -0.1, -0.09, 0.22, 0.006, SIGN_WHITE); slab(0.09, -0.1, 0.17, 0.22, 0.006, SIGN_WHITE)
      slab(-0.1, -0.2, 0.1, -0.12, 0.006, SIGN_WHITE)
      face([[-0.17, -0.1], [-0.1, -0.2], [-0.07, -0.12], [-0.09, -0.1]], 0.006, SIGN_WHITE)
      face([[0.09, -0.1], [0.07, -0.12], [0.1, -0.2], [0.17, -0.1]], 0.006, SIGN_WHITE)
    } else {
      // The front of a train: what every country's road signs use.
      slab(-0.16, -0.13, 0.16, 0.2, 0.006, SIGN_WHITE); slab(-0.12, 0.2, 0.12, 0.24, 0.006, SIGN_WHITE)
      slab(-0.115, 0.03, 0.115, 0.16, 0.016, SIGN_BLUE)
      for (const u of [-1, 1]) {
        slab(u * 0.09 - 0.028, -0.08, u * 0.09 + 0.028, -0.025, 0.016, SIGN_BLUE)
        const a: [number, number] = [u * 0.09, -0.15], b: [number, number] = [u * 0.19, -0.26], d = 0.026
        face(u > 0 ? [[a[0] - d, a[1]], [b[0] - d, b[1]], [b[0] + d, b[1]], [a[0] + d, a[1]]] : [[b[0] - d, b[1]], [b[0] + d, b[1]], [a[0] + d, a[1]], [a[0] - d, a[1]]], 0.006, SIGN_WHITE)
      }
    }
    if (ref) {
      const w = 0.72, h = w / 2, v = y - side * (w / 2), zz = cz - r0 - h - 0.02 + (plate === 'square' ? 0.14 : 0), c = out.c, s = out.s
      const at = (yy: number): P3 => [out.ox + (px + side * 0.004) * c - yy * s, out.oy + (px + side * 0.004) * s + yy * c, zz]
      const a = at(v), b = at(v + side * w)
      if (k.plates.add({ ref }, true, a, [b[0] - a[0], b[1] - a[1], 0], [0, 0, h]) && side > 0) out.box(x - T, y - w / 2 - 0.015, zz - 0.015, x + T, y + w / 2 + 0.015, zz + h + 0.015, STEEL)
    }
  }
  for (let i = 0; i < SEG; i++) {
    const [u0, w0] = ring(r0, i), [u1, w1] = ring(r0, i + 1)
    out.quad([x - T, y + u0, cz + w0], [x + T, y + u0, cz + w0], [x + T, y + u1, cz + w1], [x - T, y + u1, cz + w1], STEEL)
  }
}
