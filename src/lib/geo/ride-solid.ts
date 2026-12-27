// ─── ride-solid ───────────────────────────────────────────────────────────────
// What rides are built of: tubes and bars swept along a line, beams between two points, and
// slabs. Indexed, with the normals a round thing has, in arrays that grow by themselves: a
// park has a hundred thousand of these triangles, and lists of numbers would take a second.

import * as THREE from 'three'
import { crossV, type V3 } from './ride-circuit'

export type Tone = readonly [number, number, number]
/** A point of a section: right and up from the line, and the normal there. */
export type Section = ReadonlyArray<readonly [number, number, number, number]>

/** A round section of `sides`, or a tube's lower half when `from` and `to` (radians) say so. */
export function roundSection(r: number, sides: number, cx = 0, cy = 0): Section {
  return Array.from({ length: sides + 1 }, (_, i) => { const a = (i / sides) * 2 * Math.PI, c = Math.cos(a), n = Math.sin(a); return [cx + r * c, cy + r * n, c, n] as const })
}
/** A box section with hard edges: each corner twice. */
export function boxSection(w: number, h: number, cx = 0, cy = 0): Section {
  const x = w / 2, y = h / 2
  return ([[x, -y, 1, 0], [x, y, 1, 0], [x, y, 0, 1], [-x, y, 0, 1], [-x, y, -1, 0], [-x, -y, -1, 0], [-x, -y, 0, -1], [x, -y, 0, -1]] as const).map(([a, b, c, d]) => [cx + a, cy + b, c, d] as const)
}

export class RideSolid {
  private pos = new Float32Array(3 * 4096)
  private nor = new Int8Array(3 * 4096)
  private col = new Uint8Array(3 * 4096)
  private idx = new Uint32Array(3 * 8192)
  private v = 0
  private i = 0

  get triangles(): number { return this.i / 3 }
  get empty(): boolean { return this.i === 0 }

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: Tone, k = 1): number {
    if (this.v * 3 + 3 > this.pos.length) {
      const pos = new Float32Array(this.pos.length * 2), nor = new Int8Array(this.nor.length * 2), col = new Uint8Array(this.col.length * 2)
      pos.set(this.pos); nor.set(this.nor); col.set(this.col); this.pos = pos; this.nor = nor; this.col = col
    }
    const o = this.v * 3
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z
    this.nor[o] = nx * 127; this.nor[o + 1] = ny * 127; this.nor[o + 2] = nz * 127
    this.col[o] = Math.min(255, Math.max(0, c[0] * k) * 255); this.col[o + 1] = Math.min(255, Math.max(0, c[1] * k) * 255); this.col[o + 2] = Math.min(255, Math.max(0, c[2] * k) * 255)
    return this.v++
  }
  tri(a: number, b: number, c: number): void {
    if (this.i + 3 > this.idx.length) { const idx = new Uint32Array(this.idx.length * 2); idx.set(this.idx); this.idx = idx }
    this.idx[this.i++] = a; this.idx[this.i++] = b; this.idx[this.i++] = c
  }

  /** A flat four-sided face, its corners against the clock seen from outside. */
  quad(a: V3, b: V3, c: V3, d: V3, tone: Tone, k = 1): void {
    const n = crossV([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]), l = Math.hypot(...n) || 1
    const p = [a, b, c, d].map((q) => this.vertex(q[0], q[1], q[2], n[0] / l, n[1] / l, n[2] / l, tone, k))
    this.tri(p[0], p[1], p[2]); this.tri(p[0], p[2], p[3])
  }

  /** A section carried along a line. `right` = along × up. */
  sweep(at: ReadonlyArray<V3>, tan: ReadonlyArray<V3>, up: ReadonlyArray<V3>, section: Section, tone: Tone, closed = false): void {
    const n = at.length, m = section.length
    if (n < 2) return
    const first = this.v
    for (let i = 0; i < n + (closed ? 1 : 0); i++) {
      const p = at[i % n], u = up[i % n], r = crossV(tan[i % n], u)
      for (const [x, y, nx, ny] of section) this.vertex(p[0] + r[0] * x + u[0] * y, p[1] + r[1] * x + u[1] * y, p[2] + r[2] * x + u[2] * y, r[0] * nx + u[0] * ny, r[1] * nx + u[1] * ny, r[2] * nx + u[2] * ny, tone)
    }
    for (let i = 0; i < n - (closed ? 0 : 1); i++) for (let j = 0; j < m - 1; j++) {
      const a = first + i * m + j, b = a + 1, c = a + m, d = c + 1
      if (section[j][0] === section[j + 1][0] && section[j][1] === section[j + 1][1]) continue
      this.tri(a, c, b); this.tri(b, c, d)
    }
  }

  /** A square bar between two points; its ends are left open unless `cap`. */
  beam(a: V3, b: V3, w: number, h: number, tone: Tone, cap = false): void {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d)
    if (l < 1e-3) return
    const t: V3 = [d[0] / l, d[1] / l, d[2] / l]
    let r: V3 = Math.abs(t[2]) > 0.97 ? [1, 0, 0] : [t[1], -t[0], 0]
    const k = Math.hypot(...r); r = [r[0] / k, r[1] / k, r[2] / k]
    const u = crossV(r, t), S: ReadonlyArray<readonly [number, number]> = [[1, -1], [1, 1], [-1, 1], [-1, -1]]
    const P = (o: V3, i: number): V3 => { const [x, y] = S[i & 3]; return [o[0] + (r[0] * x * w + u[0] * y * h) / 2, o[1] + (r[1] * x * w + u[1] * y * h) / 2, o[2] + (r[2] * x * w + u[2] * y * h) / 2] }
    for (let i = 0; i < 4; i++) this.quad(P(a, i), P(b, i), P(b, i + 1), P(a, i + 1), tone)
    if (cap) { this.quad(P(b, 0), P(b, 3), P(b, 2), P(b, 1), tone); this.quad(P(a, 0), P(a, 1), P(a, 2), P(a, 3), tone) }
  }

  /** A round column from foot to head, `r1` at its head. */
  column(a: V3, b: V3, r0: number, r1: number, sides: number, tone: Tone): void {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d)
    if (l < 1e-3) return
    const t: V3 = [d[0] / l, d[1] / l, d[2] / l]
    let r: V3 = Math.abs(t[2]) > 0.97 ? [1, 0, 0] : [t[1], -t[0], 0]
    const k = Math.hypot(...r); r = [r[0] / k, r[1] / k, r[2] / k]
    const u = crossV(r, t), first = this.v
    for (const [o, R] of [[a, r0], [b, r1]] as const) for (let i = 0; i <= sides; i++) {
      const g = (i / sides) * 2 * Math.PI, c = Math.cos(g), n = Math.sin(g), x = r[0] * c + u[0] * n, y = r[1] * c + u[1] * n, z = r[2] * c + u[2] * n
      this.vertex(o[0] + x * R, o[1] + y * R, o[2] + z * R, x, y, z, tone)
    }
    for (let i = 0; i < sides; i++) { const p = first + i, q = p + sides + 1; this.tri(p, q, p + 1); this.tri(p + 1, q, q + 1) }
  }

  /** An upright box with a turn: `o` its middle at the foot, `ux, uy` where its length points. */
  block(o: V3, ux: number, uy: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tone: Tone, under = false): void {
    const P = (x: number, y: number, z: number): V3 => [o[0] + ux * x - uy * y, o[1] + uy * x + ux * y, o[2] + z]
    this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), tone)
    this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), tone); this.quad(P(x1, y1, z0), P(x0, y1, z0), P(x0, y1, z1), P(x1, y1, z1), tone)
    this.quad(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), tone); this.quad(P(x0, y1, z0), P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), tone)
    if (under) this.quad(P(x0, y1, z0), P(x1, y1, z0), P(x1, y0, z0), P(x0, y0, z0), tone)
  }

  /** A body turned round an upright axis through [radius, height, tone?]. */
  lathe(o: V3, rings: ReadonlyArray<readonly [number, number, Tone?]>, sides: number, tone: Tone): void {
    for (let k = 1; k < rings.length; k++) {
      const [r0, z0] = rings[k - 1], [r1, z1, own] = rings[k], l = Math.hypot(r1 - r0, z1 - z0) || 1, nr = (z1 - z0) / l, nz = (r0 - r1) / l, first = this.v
      for (const [r, z] of [[r0, z0], [r1, z1]]) for (let i = 0; i <= sides; i++) { const a = (i / sides) * 2 * Math.PI, c = Math.cos(a), n = Math.sin(a); this.vertex(o[0] + r * c, o[1] + r * n, o[2] + z, c * nr, n * nr, nz, own ?? tone) }
      for (let i = 0; i < sides; i++) { const p = first + i, q = p + sides + 1; if (r0 > 1e-4) this.tri(p, p + 1, q); if (r1 > 1e-4) this.tri(p + 1, q + 1, q) }
    }
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, this.v * 3), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, this.v * 3), 3, true))
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, this.v * 3), 3, true))
    g.setIndex(new THREE.BufferAttribute(this.v > 65535 ? this.idx.slice(0, this.i) : Uint16Array.from(this.idx.subarray(0, this.i)), 1))
    g.computeBoundingSphere()
    return g
  }
}
