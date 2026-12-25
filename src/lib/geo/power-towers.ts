// ─── power-towers ─────────────────────────────────────────────────────────────
// The supports of an overhead line, as shapes in metres, and where each one holds its
// conductors. +X runs along the line, +Z up, the ground at z = 0.
//
// A support has a CLASS (its voltage: how high, how far apart the wires) and a DESIGN (how
// its arms are laid). Both come from the map when it says; sizes are the usual ones of the
// class and nothing measured. A lattice is drawn bar by bar, each bar the angle section it is
// (two faces at a right angle), so it stands up to a camera at its foot for 700 triangles.
//
// PURE geometry with a colour per vertex, to be instanced.

import * as THREE from 'three'
import { ShapeBuilder } from './port-shapes'
import type { TowerBody, TowerDesign } from './infra-tags'

type C = readonly [number, number, number]

/** The usual line of a voltage. Metres. */
export interface LineClass {
  heightM: number
  /** Half the width over the longest arm. */
  armM: number
  /** Between one arm and the next. */
  gapM: number
  /** Insulator string. */
  stringM: number
  /** Free height the wires must keep over the ground, and over what is built. */
  clearGroundM: number
  clearRoofM: number
  /** Horizontal tension over weight, metres: how flat the wires hang. */
  catenaryM: number
  /** Diameter drawn: a bundle reads as one wire. */
  wireM: number
}

export function lineClass(kv: number | undefined, minor: boolean): LineClass {
  const v = kv ?? (minor ? 20 : 132)
  if (minor && v < 45) return v < 1
    ? { heightM: 8.5, armM: 0.55, gapM: 0.3, stringM: 0.12, clearGroundM: 5, clearRoofM: 2, catenaryM: 400, wireM: 0.03 }
    : { heightM: 11, armM: 1.1, gapM: 0.6, stringM: 0.28, clearGroundM: 6, clearRoofM: 3, catenaryM: 700, wireM: 0.022 }
  if (v >= 330) return { heightM: 50, armM: 10.5, gapM: 9, stringM: 4.4, clearGroundM: 9, clearRoofM: 6, catenaryM: 1700, wireM: 0.09 }
  if (v >= 200) return { heightM: 40, armM: 7, gapM: 6.4, stringM: 2.7, clearGroundM: 7.5, clearRoofM: 5, catenaryM: 1500, wireM: 0.055 }
  if (v >= 100) return { heightM: 30, armM: 4.6, gapM: 4.2, stringM: 1.6, clearGroundM: 7, clearRoofM: 4, catenaryM: 1300, wireM: 0.045 }
  if (v >= 45) return { heightM: 23, armM: 3.2, gapM: 2.8, stringM: 1.0, clearGroundM: 6.5, clearRoofM: 4, catenaryM: 1100, wireM: 0.035 }
  return { heightM: 16, armM: 2, gapM: 1.6, stringM: 0.5, clearGroundM: 6, clearRoofM: 3, catenaryM: 900, wireM: 0.03 }
}

/** A place a conductor is held: across the line, and under which height of the arm. */
export interface Hold { y: number; z: number }

export interface Support {
  design: TowerDesign
  body: TowerBody
  /** Where each conductor hangs from; circuit after circuit, top to bottom. */
  holds: Hold[]
  /** Earth wires, at the peaks. */
  peaks: Hold[]
  heightM: number
}

/** The usual design where the map does not say: three wires or six, and which country. */
export function usualDesign(cables: number | undefined, kv: number | undefined, lat: number, lon: number): TowerDesign {
  const three = cables !== undefined && cables <= 3
  // North America strings a single circuit side by side; six wires go up a tall mast everywhere.
  if (lat > 15 && lat < 72 && lon > -170 && lon < -50) return three || cables === undefined ? 'delta' : 'barrel'
  if (three) return 'triangle'
  // The two uneven arms of the Danube tower, from the Rhine to the Vistula.
  if (lat > 46.3 && lat < 55 && lon > 5.9 && lon < 23 && (kv ?? 110) >= 100) return 'danube'
  return 'barrel'
}

/** Where a design holds its wires for a class, at the class's own height. */
export function supportOf(design: TowerDesign, body: TowerBody, c: LineClass, cables: number): Support {
  const H = c.heightM, a = c.armM, holds: Hold[] = [], peaks: Hold[] = [{ y: 0, z: H }]
  const both = (y: number, z: number): void => { holds.push({ y, z }) }
  const top = H - c.gapM * 0.62
  if (design === 'pole') {
    // Three on one short arm, or two on the arm and one on the head.
    holds.push({ y: -a, z: H - 0.35 }, { y: 0, z: H }, { y: a, z: H - 0.35 })
    return { design, body, holds, peaks: [], heightM: H }
  }
  if (design === 'barrel') {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) both(s * a * [0.72, 1, 0.8][i], top - c.gapM * i)
  } else if (design === 'danube') {
    for (const s of [-1, 1]) { both(s * a * 0.85, top); both(s * a * 1.45, top - c.gapM * 1.15); both(s * a * 0.72, top - c.gapM * 1.15) }
  } else if (design === 'one-level') {
    if (cables <= 3) for (const y of [-1, 0, 1]) both(y * a * 1.2, top)
    else for (const s of [-1, 1]) for (const y of [1.75, 1.18, 0.62]) both(s * y * a, top)
    peaks.splice(0, 1, { y: -a * 0.8, z: H }, { y: a * 0.8, z: H })
  } else if (design === 'triangle') {
    both(-a * 0.85, top); both(a, top - c.gapM * 0.75); both(-a, top - c.gapM * 1.5)
  } else {
    // The wires side by side: one through the window of the tower, or between its legs.
    for (const y of [-1, 0, 1]) both(y * a * 1.12, H - c.gapM * 0.55)
    peaks.splice(0, 1, { y: -a * 0.62, z: H }, { y: a * 0.62, z: H })
  }
  return { design, body, holds, peaks, heightM: H }
}

const STEEL: C = [0.44, 0.46, 0.47], TUBE: C = [0.50, 0.52, 0.53], WOOD: C = [0.27, 0.20, 0.14], CONCRETE: C = [0.52, 0.51, 0.48], FOOT: C = [0.46, 0.45, 0.42]

/** An angle bar: two faces at a right angle, seen from both sides. */
export function strut(b: ShapeBuilder, p: C, q: C, w: number, tone: C): void {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(d[0], d[1], d[2]) || 1
  // Across the bar and level, or due east for a bar that stands up.
  const flat = Math.hypot(d[0], d[1])
  const u = flat > 0.02 * l ? [-d[1] / flat, d[0] / flat, 0] : [1, 0, 0]
  const v = [(d[1] * u[2] - d[2] * u[1]) / l, (d[2] * u[0] - d[0] * u[2]) / l, (d[0] * u[1] - d[1] * u[0]) / l]
  for (const s of [u, v]) {
    const h = w / 2, o = (k: C, t: number): C => [k[0] + s[0] * t, k[1] + s[1] * t, k[2] + s[2] * t]
    b.quad(o(p, -h), o(p, h), o(q, h), o(q, -h), tone)
  }
}

/** A tapered round post. */
function post(b: ShapeBuilder, x: number, y: number, r0: number, r1: number, z0: number, z1: number, tone: C, sides = 8): void {
  b.round(x, y, [[r0, z0], [r1, z1]], sides, tone)
}

/** Four legs braced in panels, from half width `h0` at z0 to `h1` at z1. */
export function cage(b: ShapeBuilder, half: (z: number) => number, z0: number, z1: number, leg: number, brace: number, tone: C, x = 0, y = 0): void {
  const levels = [z0]
  for (let z = z0; z < z1 - 0.01;) {
    const step = Math.max(1.4, half(z) * 1.75)
    z = z + step * 1.4 > z1 ? z1 : z + step
    levels.push(z)
  }
  const at = (i: number, z: number): C => { const h = half(z); return [x + (i === 0 || i === 3 ? -h : h), y + (i < 2 ? -h : h), z] }
  for (let k = 1; k < levels.length; k++) {
    const lo = levels[k - 1], hi = levels[k]
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      strut(b, at(i, lo), at(i, hi), leg, tone)
      strut(b, at(i, lo), at(j, hi), brace, tone)
      strut(b, at(j, lo), at(i, hi), brace, tone)
      if (k % 2 === 0) strut(b, at(i, hi), at(j, hi), brace, tone)
    }
  }
}

/** A braced arm from the body to its tip: two chords below, one above. */
function arm(b: ShapeBuilder, y0: number, y1: number, z: number, deep: number, w: number, tone: C): void {
  const s = Math.sign(y1 - y0) || 1, tip: C = [0, y1, z], hx = Math.max(0.35, w)
  const lo = (t: number, k: number): C => [k * hx * (1 - t), y0 + (y1 - y0) * t, z], hi = (t: number): C => [0, y0 + (y1 - y0) * t, z + deep * (1 - t)]
  const bar = Math.max(0.09, w * 0.16), n = Math.max(2, Math.round(Math.abs(y1 - y0) / Math.max(1.3, deep)))
  for (const k of [-1, 1]) strut(b, lo(0, k), tip, bar * 1.25, tone)
  strut(b, hi(0), tip, bar * 1.25, tone)
  for (let i = 0; i < n; i++) {
    const t = i / n, q = (i + 0.5) / n
    for (const k of [-1, 1]) { strut(b, lo(t, k), hi(q), bar * 0.8, tone); if (i + 1 < n) strut(b, hi(q), lo((i + 1) / n, k), bar * 0.8, tone) }
    strut(b, lo(t, s), lo((i + 1) / n, -s), bar * 0.7, tone)
  }
}

/** The support itself. Its feet go 3 m below grade: it stands on slopes. */
export function supportShape(s: Support, c: LineClass): THREE.BufferGeometry {
  const b = new ShapeBuilder(), H = s.heightM
  const lowest = Math.min(...s.holds.map((h) => h.z))
  if (s.design === 'pole') {
    const tone = s.body === 'wood' ? WOOD : s.body === 'concrete' ? CONCRETE : TUBE, r = 0.0105 * H + 0.04
    post(b, 0, 0, r * 1.25, r * 0.75, -1.5, H, tone, 7)
    b.box(-0.05, -c.armM * 1.12, H - 0.5, 0.05, c.armM * 1.12, H - 0.36, s.body === 'wood' ? WOOD : STEEL, true)
    for (const k of [-1, 1]) strut(b, [0, k * c.armM * 0.7, H - 0.43], [0, 0, H - 1.05], 0.05, STEEL)
    return b.geometry()
  }
  const posts = s.body !== 'lattice'
  const tone = s.body === 'wood' ? WOOD : s.body === 'concrete' ? CONCRETE : TUBE
  if (s.design === 'h-frame') {
    // Two legs, a beam across them, and the cross that keeps them from swaying.
    const y = c.armM * 0.62, z = Math.max(...s.holds.map((h) => h.z)), w = 0.012 * H
    for (const k of [-1, 1]) {
      if (posts) post(b, 0, k * y, w * 1.15, w * 0.8, -2, H, tone)
      else cage(b, () => 0.022 * H, -1, H, 0.18, 0.1, STEEL, 0, k * y)
    }
    if (posts) {
      b.box(-w * 0.7, -c.armM * 1.2, z, w * 0.7, c.armM * 1.2, z + w * 1.8, tone, true)
      strut(b, [0, -y, z - y * 0.35], [0, y, z - y * 2.3], w * 0.9, tone); strut(b, [0, y, z - y * 0.35], [0, -y, z - y * 2.3], w * 0.9, tone)
    } else for (const k of [-1, 1]) arm(b, 0, k * c.armM * 1.15, z, H * 0.035, 0.022 * H, STEEL)
    return b.geometry()
  }
  if (posts) {
    // One tapered tube with an arm for every wire.
    const r = 0.016 * H + 0.12
    b.round(0, 0, [[r * 1.7, -1], [r * 1.7, 0.35], [r, 0.4], [r * 0.42, H]], 12, tone)
    for (const h of s.holds) if (Math.abs(h.y) > 0.3) {
      const z = h.z + 0.1, w = 0.09 + 0.012 * Math.abs(h.y)
      b.beam([0, 0, z - Math.abs(h.y) * 0.12], [0, h.y, z + w / 2], w * 1.5, tone)
    }
    return b.geometry()
  }
  const base = H * 0.088, waistZ = s.design === 'delta' ? H - c.gapM * 2.1 : lowest, waist = H * 0.02 + 0.28
  const half = (z: number): number => z < waistZ ? waist + (base - waist) * Math.pow(1 - Math.max(0, z) / waistZ, 1.25) + (z < 0 ? (-z * base) / H : 0)
    : waist * (1 - 0.6 * Math.min(1, (z - waistZ) / Math.max(1, H - waistZ)))
  const leg = 0.1 + H * 0.0042, brace = 0.06 + H * 0.0021
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    b.box(x * base - 0.5, y * base - 0.5, -3, x * base + 0.5, y * base + 0.5, 0.35, FOOT)
  }
  if (s.design === 'delta') {
    // A waist, two horns round the window, and the beam over it.
    const z = s.holds[0].z, wy = c.armM * 0.66
    cage(b, half, 0, waistZ, leg, brace, STEEL)
    for (const k of [-1, 1]) {
      const foot = waist * 0.7
      for (const x of [-1, 1]) {
        strut(b, [x * waist, k * waist, waistZ], [x * foot, k * (wy + foot), z], leg, STEEL)
        strut(b, [x * waist, 0, waistZ], [x * foot, k * (wy - foot), z], leg, STEEL)
        for (const [t, u] of [[0.15, 0.42], [0.42, 0.68], [0.68, 0.95]]) strut(b, [x * waist, k * waist * (1 - t) + k * (wy + foot) * t, waistZ + (z - waistZ) * t], [x * waist, k * (wy - foot) * u, waistZ + (z - waistZ) * u], brace, STEEL)
      }
      strut(b, [0, k * (wy - foot), z], [0, k * wy, H], brace * 1.3, STEEL); strut(b, [0, k * (wy + foot), z], [0, k * wy, H], brace * 1.3, STEEL)
      arm(b, k * wy, k * c.armM * 1.15, z, H * 0.032, waist, STEEL)
    }
    const hx = waist * 0.7, d = H * 0.032, n = 8, y = (i: number): number => -wy + (2 * wy * i) / n
    for (const x of [-hx, hx]) strut(b, [x, -wy, z], [x, wy, z], brace * 1.5, STEEL)
    strut(b, [0, -wy, z + d], [0, wy, z + d], brace * 1.5, STEEL)
    for (let i = 0; i < n; i++) for (const x of [-hx, hx]) strut(b, [x, y(i), z], [0, y(i + 0.5), z + d], brace, STEEL)
    return b.geometry()
  }
  cage(b, half, 0, H, leg, brace, STEEL)
  // One arm to each side and level: the wires further in hang from the same one.
  const reach = new Map<string, Hold>()
  for (const h of s.holds) {
    const k = `${Math.sign(h.y)}:${h.z.toFixed(2)}`, was = reach.get(k)
    if (!was || Math.abs(h.y) > Math.abs(was.y)) reach.set(k, h)
  }
  for (const h of reach.values()) if (h.y !== 0) arm(b, Math.sign(h.y) * half(h.z) * 0.9, h.y, h.z, c.gapM * 0.26, half(h.z), STEEL)
  if (s.design === 'one-level') for (const p of s.peaks) strut(b, [0, p.y, s.holds[0].z], [0, p.y, p.z], leg, STEEL)
  return b.geometry()
}

/** A string of insulators a metre long, hanging from z = 0 down to −1. Sheds of glass or porcelain. */
export function insulatorShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder(), glass: C = [0.30, 0.37, 0.36], cap: C = [0.36, 0.35, 0.34], n = 6
  // One cone to a shed: there are over a thousand strings along a few lines.
  for (let i = 0; i < n; i++) b.round(0, 0, [[0.088, -(i + 1) / n + 0.01], [0.026, -i / n]], 5, i % 2 ? glass : cap)
  return b.geometry()
}
