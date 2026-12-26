// ─── platform-kit ─────────────────────────────────────────────────────────────
// WHAT STANDS ON A PLATFORM, piece by piece, near and from afar.
//
// The same things, at the same sizes, as in the station of our own that is
// modelled to the millimetre (scripts/samples/station_kit.py): seats on a beam,
// drinks machines with their rows, bins, a stand with the timetable, clocks. No
// maker's design, and no maker's name.
//
// Metres; x along the platform, y across it, a front looks to −y.

import * as THREE from 'three'
import { Solid, type Tone, type V3 } from '../../trains/solid'
import { KIND, type Kind } from './platform-material'
import type { FitSlot } from './platform-fit'

const STEEL: Tone = [0.46, 0.475, 0.485], IRON: Tone = [0.07, 0.075, 0.082], SEAT: Tone = [0.035, 0.10, 0.17], RUBBER: Tone = [0.02, 0.02, 0.021], PLATE: Tone = [0.68, 0.68, 0.66]
const INK: Tone = [0.03, 0.032, 0.036], GREY: Tone = [0.36, 0.365, 0.37], RED: Tone = [0.5, 0.03, 0.025], CANS: ReadonlyArray<Tone> = [[0.42, 0.05, 0.03], [0.04, 0.12, 0.34], [0.05, 0.26, 0.10], [0.55, 0.24, 0.03], [0.6, 0.58, 0.54]]

/** A solid whose faces know what they are of: the material reads it. */
class Piece {
  readonly o = new Solid()
  private readonly runs: Array<{ from: number; kind: Kind }> = [{ from: 0, kind: KIND.plain }]
  of(kind: Kind, tone: Tone): Solid { this.runs.push({ from: this.o.pos.length / 3, kind }); return this.o.paint(tone) }
  /** The shade it throws on the floor, a soft patch a hand wider than itself. */
  shade(x: number, y: number, reach = 0.22): void {
    this.shades.push([x, y, reach])
  }
  private readonly shades: Array<[number, number, number]> = []
  done(): THREE.BufferGeometry {
    const { o } = this, n = o.pos.length / 3, look = new Float32Array(n * 4)
    this.runs.forEach((r, i) => { for (let k = r.from; k < (this.runs[i + 1]?.from ?? n); k++) { look[k * 4] = r.kind; look[k * 4 + 1] = o.pos[k * 3]; look[k * 4 + 2] = o.pos[k * 3 + 1]; look[k * 4 + 3] = 1 } })
    const pos = [...o.pos], nor = [...o.nor], col = [...o.col], lk = [...look]
    for (const [x, y, r] of this.shades) {
      const c = [[-x, -y], [x, -y], [x, y], [-x, y]], put = (p: readonly number[], v: number): void => { pos.push(p[0], p[1], 0.006); nor.push(0, 0, 1); col.push(0, 0, 0); lk.push(KIND.shade, 0, v, 1) }
      for (let i = 0; i < 4; i++) {
        const a = c[i], b = c[(i + 1) % 4], A = [a[0] + Math.sign(a[0]) * r, a[1] + Math.sign(a[1]) * r], B = [b[0] + Math.sign(b[0]) * r, b[1] + Math.sign(b[1]) * r]
        for (const [p, v] of [[A, 1], [B, 1], [b, 0], [A, 1], [b, 0], [a, 0]] as const) put(p, v)
      }
      for (const i of [0, 1, 2, 0, 2, 3]) put(c[i], 0)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aLook', new THREE.Float32BufferAttribute(lk, 4))
    return g
  }
}

/** An outline in (y, z) drawn out along x. Anticlockwise seen from +x. */
function drawn(o: Solid, outline: ReadonlyArray<readonly [number, number]>, x0: number, x1: number): void {
  const n = outline.length, pts = outline.map(([y, z]) => new THREE.Vector2(y, z)), ccw = THREE.ShapeUtils.area(pts) > 0, at = (i: number): THREE.Vector2 => pts[ccw ? i % n : (n - 1 - (i % n))]
  for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1); o.quad([x1, a.x, a.y], [x1, b.x, b.y], [x0, b.x, b.y], [x0, a.x, a.y]) }
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) {
    const [a, b, c] = ccw ? [i, j, k] : [i, k, j], v = (m: number, x: number): V3 => [x, pts[m].x, pts[m].y]
    o.tri(v(a, x1), v(b, x1), v(c, x1)); o.tri(v(a, x0), v(c, x0), v(b, x0))
  }
}

function bench(fine: boolean): THREE.BufferGeometry {
  const k = new Piece(), seats = 4, w = 0.5, L = seats * w
  const prof: Array<[number, number]> = fine
    ? [[-0.23, 0.44], [-0.19, 0.42], [0.10, 0.395], [0.185, 0.43], [0.235, 0.62], [0.265, 0.80], [0.285, 0.80], [0.262, 0.60], [0.21, 0.40], [0.11, 0.365], [-0.19, 0.388], [-0.235, 0.415]]
    : [[-0.23, 0.44], [0.17, 0.42], [0.265, 0.80], [0.285, 0.80], [0.2, 0.37], [-0.23, 0.4]]
  const seat = k.of(KIND.steel, SEAT)
  if (fine) for (let i = 0; i < seats; i++) drawn(seat, prof, -L / 2 + i * w + 0.02, -L / 2 + (i + 1) * w - 0.02); else drawn(seat, prof, -L / 2, L / 2)
  const steel = k.of(KIND.steel, STEEL)
  if (fine) for (let i = 0; i <= seats; i++) { const x = -L / 2 + i * w; steel.pipe([[x, 0.18, 0.37], [x, 0.14, 0.60], [x, -0.16, 0.62], [x, -0.20, 0.60], [x, -0.20, 0.37]], 0.013, 8) }
  const iron = k.of(KIND.steel, IRON)
  iron.box(-L / 2, L / 2, -0.03, 0.05, 0.31, 0.37, fine ? 0.01 : 0)
  for (const x of [-L / 2 + 0.3, L / 2 - 0.3]) { iron.box(x - 0.035, x + 0.035, -0.02, 0.04, 0.02, 0.31, fine ? 0.01 : 0); iron.box(x - 0.05, x + 0.05, -0.24, 0.24, 0, 0.025, fine ? 0.008 : 0) }
  k.shade(L / 2 - 0.05, 0.16, 0.24)
  return k.done()
}

function machines(fine: boolean): THREE.BufferGeometry {
  const k = new Piece()
  for (const [x, body] of [[-0.55, [0.62, 0.62, 0.6]], [0.55, [0.36, 0.035, 0.03]]] as Array<[number, Tone]>) {
    k.of(KIND.steel, body).box(x - 0.5, x + 0.5, -0.33, 0.37, 0.05, 1.83, fine ? 0.018 : 0)
    k.of(KIND.plain, RUBBER).box(x - 0.47, x + 0.47, -0.3, 0.34, 0, 0.05, 0, '-z+z')
    const front = -0.334
    k.of(KIND.screen, [0.66, 0.70, 0.72]).quad([x - 0.45, front, 0.92], [x + 0.45, front, 0.92], [x + 0.45, front, 1.7], [x - 0.45, front, 1.7])
    if (fine) {
      for (let r = 0; r < 3; r++) {
        const z = 0.955 + r * 0.25
        k.of(KIND.steel, STEEL).box(x - 0.44, x + 0.44, front - 0.07, front, z - 0.02, z)
        for (let i = 0; i < 10; i++) {
          const X = x - 0.39 + i * 0.0867
          k.of(KIND.screen, CANS[(Math.floor(i / 2) + r * 2) % 5])
          if (r === 0) k.o.bar([X, front - 0.036, z], [X, front - 0.036, z + 0.11], 0.027, 10, 0.027, true)
          else { k.o.bar([X, front - 0.036, z], [X, front - 0.036, z + 0.125], 0.026, 10); k.o.bar([X, front - 0.036, z + 0.125], [X, front - 0.036, z + 0.185], 0.026, 10, 0.011, true) }
          k.of(KIND.screen, [0.1, 0.42, 0.2]).box(X - 0.016, X + 0.016, front - 0.074, front - 0.07, z - 0.016, z - 0.006, 0, '+y')
        }
      }
      const frame = k.of(KIND.steel, IRON)
      for (const [a, b, c, d] of [[-0.48, 0.48, 0.89, 0.92], [-0.48, 0.48, 1.70, 1.73], [-0.48, -0.45, 0.92, 1.70], [0.45, 0.48, 0.92, 1.70]]) frame.box(x + a, x + b, front - 0.095, front, c, d, 0.004)
      k.of(KIND.steel, STEEL).box(x + 0.18, x + 0.42, front - 0.028, front, 0.60, 0.84, 0.006)
      k.of(KIND.screen, [0.08, 0.34, 0.5]).quad([x + 0.22, front - 0.029, 0.79], [x + 0.38, front - 0.029, 0.79], [x + 0.38, front - 0.029, 0.825], [x + 0.22, front - 0.029, 0.825])
      k.of(KIND.plain, INK).box(x + 0.23, x + 0.33, front - 0.03, front - 0.027, 0.755, 0.765)
      k.of(KIND.steel, IRON).box(x - 0.38, x + 0.34, front - 0.012, front, 0.18, 0.42, 0.005)
      k.of(KIND.plain, INK).quad([x - 0.35, front - 0.013, 0.21], [x + 0.31, front - 0.013, 0.21], [x + 0.31, front - 0.013, 0.39], [x - 0.35, front - 0.013, 0.39])
    } else {
      for (let r = 0; r < 3; r++) k.of(KIND.screen, CANS[r]).quad([x - 0.4, front - 0.01, 0.98 + r * 0.25], [x + 0.4, front - 0.01, 0.98 + r * 0.25], [x + 0.4, front - 0.01, 1.09 + r * 0.25], [x - 0.4, front - 0.01, 1.09 + r * 0.25])
      k.of(KIND.plain, INK).quad([x - 0.35, front - 0.004, 0.2], [x + 0.31, front - 0.004, 0.2], [x + 0.31, front - 0.004, 0.4], [x - 0.35, front - 0.004, 0.4])
    }
  }
  k.shade(1.02, 0.34, 0.3)
  return k.done()
}

function disc(o: Solid, x: number, y: number, z: number, r: number, side: 1 | -1, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, p: V3 = [x + Math.cos(a) * r, y, z + Math.sin(a) * r], q: V3 = [x + Math.cos(b) * r, y, z + Math.sin(b) * r]
    if (side < 0) o.tri([x, y, z], p, q); else o.tri([x, y, z], q, p)
  }
}

function bins(fine: boolean): THREE.BufferGeometry {
  const k = new Piece()
  ;[CANS[1], CANS[2]].forEach((c, i) => {
    const x = -0.24 + i * 0.48
    k.of(KIND.steel, STEEL).box(x - 0.22, x + 0.22, -0.2, 0.2, 0.03, 0.92, fine ? 0.025 : 0)
    k.of(KIND.plain, RUBBER).box(x - 0.19, x + 0.19, -0.17, 0.17, 0, 0.03, 0, '-z+z')
    k.of(KIND.plain, c).box(x - 0.2205, x + 0.2205, -0.2005, 0.2005, 0.78, 0.82, 0, '-z+z')
    k.of(KIND.plain, INK); for (const s of [-1, 1] as const) disc(k.o, x, s * 0.2012, 0.62, 0.075, s, fine ? 24 : 8)
  })
  k.shade(0.44, 0.18)
  return k.done()
}

/** Line diagram and timetable in one stand. The rows are bars: no times are given. */
function board(fine: boolean): THREE.BufferGeometry {
  const k = new Piece(), W = 0.95, z0 = 0.72, z1 = 1.98
  const steel = k.of(KIND.steel, STEEL)
  for (const x of [-W, W]) { steel.box(x - 0.03, x + 0.03, -0.035, 0.035, 0, 2.06, fine ? 0.008 : 0); steel.box(x - 0.09, x + 0.09, -0.16, 0.16, 0, 0.015) }
  steel.box(-W, W, -0.03, 0.03, z1, z1 + 0.05); steel.box(-W, W, -0.03, 0.03, z0 - 0.05, z0)
  k.of(KIND.screen, PLATE).box(-W + 0.03, W - 0.03, -0.018, 0.018, z0, z1)
  for (const s of [-1, 1] as const) {
    const q = (tone: Tone, a: number, b: number, c: number, d: number, off: number): void => {
      const y = s * (0.0185 + off), o = k.of(KIND.screen, tone)
      if (s < 0) o.quad([a, y, b], [c, y, b], [c, y, d], [a, y, d]); else o.quad([-a, y, b], [-c, y, b], [-c, y, d], [-a, y, d])
    }
    q([0.03, 0.07, 0.2], -W + 0.03, z1 - 0.12, W - 0.03, z1, 0.001)
    if (!fine) { q(GREY, -0.84, z0 + 0.1, -0.1, z1 - 0.2, 0.001); q([0.4, 0.03, 0.05], 0.08, 1.38, 0.86, 1.41, 0.001); continue }
    for (let r = 0; r < 16; r++) {
      const z = z1 - 0.20 - r * 0.06
      q(INK, -0.86, z, -0.82, z + 0.022, 0.001)
      for (let c = 0; c < 3 + ((r * 7) % 5); c++) q([0.16, 0.16, 0.17], -0.78 + c * 0.085, z + 0.004, -0.72 + c * 0.085, z + 0.016, 0.001)
    }
    q([0.4, 0.03, 0.05], 0.08, 1.38, 0.86, 1.405, 0.001)
    // Under the line, rows of small print in two columns.
    for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++) q(r % 4 ? [0.30, 0.30, 0.31] : [0.05, 0.12, 0.3], 0.09 + c * 0.41, z0 + 0.10 + r * 0.062, 0.09 + c * 0.41 + 0.2 + ((r * 5 + c * 3) % 4) * 0.045, z0 + 0.116 + r * 0.062, 0.001)
    for (let i = 0; i < 6; i++) { k.of(KIND.screen, INK); const x = (s < 0 ? 1 : -1) * (0.12 + i * 0.142); disc(k.o, x, s * 0.021, 1.3925, 0.024, s, 16); k.of(KIND.screen, PLATE); disc(k.o, x, s * 0.022, 1.3925, 0.015, s, 16) }
  }
  k.shade(0.9, 0.04, 0.16)
  return k.done()
}

/** What a post stands in: a collar round its foot, a base plate, four bolts. */
function foot(fine: boolean): THREE.BufferGeometry {
  const k = new Piece()
  if (fine) {
    k.of(KIND.concrete, [0.30, 0.292, 0.275]).box(-0.21, 0.21, -0.21, 0.21, 0, 0.09, 0.02, '-z')
    k.of(KIND.steel, GREY).box(-0.165, 0.165, -0.165, 0.165, 0.09, 0.106)
    for (const x of [-0.125, 0.125]) for (const y of [-0.125, 0.125]) k.o.bar([x, y, 0.106], [x, y, 0.132], 0.014, 6, 0.014, true)
    // A band at the height of the eyes, so that nobody walks into it.
    for (const [a, b, c] of [[1.42, 1.50, [0.62, 0.42, 0.03]], [1.34, 1.42, INK]] as Array<[number, number, Tone]>) k.of(KIND.plain, c).box(-0.121, 0.121, -0.121, 0.121, a, b, 0, '-z+z')
  } else k.of(KIND.concrete, [0.30, 0.292, 0.275]).box(-0.21, 0.21, -0.21, 0.21, 0, 0.09, 0, '-z')
  k.shade(0.2, 0.2, 0.3)
  return k.done()
}

function clock(fine: boolean): THREE.BufferGeometry {
  const k = new Piece(), n = fine ? 36 : 14
  for (const s of [-1, 1] as const) {
    k.of(KIND.screen, [0.8, 0.8, 0.77]); disc(k.o, 0, s * 0.0605, 0, 0.215, s, n)
    k.of(KIND.plain, INK)
    if (fine) for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, c = Math.cos(a), t = Math.sin(a), w = i % 3 ? 0.006 : 0.011; hand(k.o, s, 0.165, 0.195, c, t, w, 0.062) }
    // Ten past ten, as clocks are shown: it does not run.
    hand(k.o, s, -0.03, 0.11, Math.cos(Math.PI / 2 + 1.05) * -s, Math.sin(Math.PI / 2 + 1.05), 0.010, 0.0625); hand(k.o, s, -0.03, 0.165, Math.cos(Math.PI / 2 - 1.05) * -s, Math.sin(Math.PI / 2 - 1.05), 0.007, 0.063)
  }
  k.of(KIND.steel, IRON).turn(0, 0, [[0.212, -0.07], [0.235, -0.07], [0.235, 0.07], [0.212, 0.07]], n)
  k.o.bar([0, 0, 0.23], [0, 0, 0.62], 0.016, 10)
  return k.done()
}
function hand(o: Solid, s: 1 | -1, r0: number, r1: number, c: number, t: number, w: number, y: number): void {
  const p = (r: number, e: number): V3 => [r * c - e * t, s * y, r * t + e * c], q = [p(r0, -w), p(r1, -w), p(r1, w), p(r0, w)]
  if (s < 0) o.quad(q[0], q[1], q[2], q[3]); else o.quad(q[3], q[2], q[1], q[0])
}

/** On a post: a horn speaker and a camera on their arm. */
function speaker(): THREE.BufferGeometry {
  const k = new Piece(), o = k.of(KIND.steel, [0.5, 0.5, 0.49])
  o.bar([0.1, 0, 0], [0.34, 0, 0], 0.014, 8)
  o.bar([0.3, -0.02, 0], [0.3, -0.2, -0.04], 0.03, 14, 0.085); o.bar([0.3, 0.02, 0], [0.3, 0.2, -0.04], 0.03, 14, 0.085)
  k.of(KIND.steel, PLATE).box(-0.3, -0.1, -0.035, 0.035, -0.05, 0.03, 0.01); k.of(KIND.plain, INK); k.o.bar([-0.3, 0, -0.01], [-0.325, 0, -0.012], 0.024, 14, 0.024, true)
  return k.done()
}
/** The button that stops the trains. */
function button(): THREE.BufferGeometry {
  const k = new Piece()
  k.of(KIND.screen, [0.62, 0.45, 0.03]).box(-0.11, 0.11, -0.185, -0.12, 1.05, 1.32, 0.008)
  k.of(KIND.plain, RED).bar([0, -0.185, 1.2], [0, -0.21, 1.2], 0.045, 18, 0.042, true)
  k.of(KIND.plain, INK).quad([-0.08, -0.186, 1.08], [0.08, -0.186, 1.08], [0.08, -0.186, 1.11], [-0.08, -0.186, 1.11])
  return k.done()
}

/** `fine` within reach of the hand; null: too small to be seen from any further. */
export function pieceOf(slot: FitSlot, fine: boolean): THREE.BufferGeometry | null {
  switch (slot) {
    case 'bench': return bench(fine)
    case 'machine': return machines(fine)
    case 'bins': return bins(fine)
    case 'board': return board(fine)
    case 'foot': return foot(fine)
    case 'clock': return clock(fine)
    case 'speaker': return fine ? speaker() : null
    case 'button': return fine ? button() : null
  }
}
