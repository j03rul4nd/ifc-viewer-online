// ─── street-solids ────────────────────────────────────────────────────────────
// A small triangle writer for things built by hand on the street — parapets,
// lift cabins, stairs. Everything ends in ONE mesh with the barrier material,
// which cuts the bars of a railing out of a flat panel (`aFence`), so a railing
// costs four triangles instead of a box per bar.

import * as THREE from 'three'

export type RGB = [number, number, number]
export type P3 = [number, number, number]

/** Triangles for the barrier material: solid faces and railing panels in one mesh. */
export class Solids {
  pos: number[] = []; nor: number[] = []; col: number[] = []; fence: number[] = []

  /** Frame of the plan being built: origin and heading, local metres. */
  ox = 0; oy = 0; c = 1; s = 0
  at(x: number, y: number, yaw: number): void { this.ox = x; this.oy = y; this.c = Math.cos(yaw); this.s = Math.sin(yaw) }

  private put(p: P3, n: P3, tone: RGB, f: [number, number, number, number]): void {
    this.pos.push(this.ox + p[0] * this.c - p[1] * this.s, this.oy + p[0] * this.s + p[1] * this.c, p[2])
    this.nor.push(n[0] * this.c - n[1] * this.s, n[0] * this.s + n[1] * this.c, n[2])
    this.col.push(...tone)
    this.fence.push(...f)
  }

  /** a→b→c→d counter-clockwise seen from the side the normal points to. */
  quad(a: P3, b: P3, c: P3, d: P3, tone: RGB): void {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
    const n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(...n) || 1
    n[0] /= l; n[1] /= l; n[2] /= l
    for (const p of [a, b, c, a, c, d]) this.put(p, n, tone, [0, 0, 0, 1])
  }

  /** a→b→c counter-clockwise seen from the side the normal points to. */
  tri(a: P3, b: P3, c: P3, tone: RGB): void {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n: P3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(...n) || 1
    n[0] /= l; n[1] /= l; n[2] /= l
    for (const p of [a, b, c]) this.put(p, n, tone, [0, 0, 0, 1])
  }

  /** Box between two corners; its foot may follow the ground: `drop(x, y)`. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tone: RGB, foot?: (x: number, y: number) => number): void {
    const z = (x: number, y: number): number => (foot ? foot(x, y) : z0)
    const B = (x: number, y: number): P3 => [x, y, z(x, y)]
    const T = (x: number, y: number): P3 => [x, y, z1]
    this.quad(T(x0, y0), T(x1, y0), T(x1, y1), T(x0, y1), tone)
    this.quad(B(x0, y0), B(x1, y0), T(x1, y0), T(x0, y0), tone)
    this.quad(B(x1, y0), B(x1, y1), T(x1, y1), T(x1, y0), tone)
    this.quad(B(x1, y1), B(x0, y1), T(x0, y1), T(x1, y1), tone)
    this.quad(B(x0, y1), B(x0, y0), T(x0, y0), T(x0, y1), tone)
  }

  /** A railing: two faces, its bars cut by the material. `za`/`zb` is its foot. */
  rail(a: [number, number], b: [number, number], za: number, zb: number, h: number, tone: RGB): void {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 0.05) return
    const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len
    // The material counts height from 15 cm under the panel's visible foot.
    const v0 = 0.15
    const verts: Array<[P3, number, number]> = [
      [[a[0], a[1], za], 0, v0], [[b[0], b[1], zb], len, v0], [[b[0], b[1], zb + h], len, v0 + h], [[a[0], a[1], za + h], 0, v0 + h],
    ]
    for (const [order, k] of [[[0, 1, 2, 0, 2, 3], -1], [[1, 0, 3, 1, 3, 2], 1]] as const) {
      for (const i of order) this.put(verts[i][0], [nx * k, ny * k, 0], tone, [verts[i][1], verts[i][2], 1, v0 + h])
    }
  }
}

export function geometryOf(sets: Record<string, [ArrayLike<number>, number]>): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  for (const [name, [data, size]] of Object.entries(sets)) g.setAttribute(name, new THREE.BufferAttribute(Float32Array.from(data), size))
  g.computeBoundingSphere()
  return g
}

/** The attributes `createBarrierMaterial` reads. */
export function solidsGeometry(s: Solids): THREE.BufferGeometry {
  return geometryOf({ position: [s.pos, 3], normal: [s.nor, 3], color: [s.col, 3], aFence: [s.fence, 4] })
}
