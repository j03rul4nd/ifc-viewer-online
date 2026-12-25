// ─── solid ────────────────────────────────────────────────────────────────────
// A small kit to build things of metal in code: plates, bevelled boxes, tubes,
// turned parts and swept sections, with proper normals, merged into one
// geometry. Besides its colour every vertex says what it is made of, so that a
// whole railway car is one draw call.
//
// Metres. Only plain arrays until `done()`.

import * as THREE from 'three'

export type Tone = readonly [number, number, number]
export type V3 = readonly [number, number, number]

/** What a surface is, 0 to 1 each. */
export interface Stuff {
  /** Takes the colour of the line. */
  line?: number
  /** Inside the car: lit by its own lamps. */
  inside?: number
  /** Gives light itself: 1 a lamp of the saloon or a sign, 0.5 a white front lamp, 0.25 a red tail lamp. */
  lamp?: number
  /** Bare metal. */
  metal?: number
}

const NONE: Required<Stuff> = { line: 0, inside: 0, lamp: 0, metal: 0 }

export class Solid {
  readonly pos: number[] = []
  readonly nor: number[] = []
  readonly col: number[] = []
  readonly stuff: number[] = []
  readonly move: number[] = []
  readonly uv: number[] = []
  private tone: Tone = [0.5, 0.5, 0.5]
  private what = NONE
  /** Sideways with the gauge, up with the wire, and the number of a passenger. */
  private moves: V3 = [0, 0, 0]
  private readonly m = new THREE.Matrix4()
  private flat = true
  private flip = false
  private readonly p = new THREE.Vector3()

  get triangles(): number { return this.pos.length / 9 }

  paint(tone: Tone, what: Stuff = {}): this { this.tone = tone; this.what = { ...NONE, ...what }; return this }
  /** Everything `make` adds moves with the gauge (−1 or 1), the wire (0 to 1), or belongs to a passenger. */
  moving(gauge: number, wire: number, person: number, make: () => void): void { const had = this.moves; this.moves = [gauge, wire, person]; make(); this.moves = had }
  /** Everything `make` adds, placed: a mirror turns its faces round by itself. */
  at(m: THREE.Matrix4, make: () => void): void {
    const had = this.m.clone(), f = this.flat, l = this.flip
    this.m.multiply(m); this.flat = false; this.flip = this.m.determinant() < 0
    make()
    this.m.copy(had); this.flat = f; this.flip = l
  }
  shift(x: number, y: number, z: number, make: () => void): void { this.at(new THREE.Matrix4().makeTranslation(x, y, z), make) }
  /** Once as it is and once on the other side of the car. */
  bothSides(make: (side: 1 | -1) => void): void { make(1); this.at(new THREE.Matrix4().makeScale(1, -1, 1), () => make(-1)) }
  bothEnds(make: (end: 1 | -1) => void): void { make(1); this.at(new THREE.Matrix4().makeScale(-1, 1, 1), () => make(-1)) }

  private vertex(v: V3, n: V3, uv?: readonly [number, number]): void {
    const p = this.p
    if (this.flat) this.pos.push(v[0], v[1], v[2]); else { p.set(v[0], v[1], v[2]).applyMatrix4(this.m); this.pos.push(p.x, p.y, p.z) }
    if (this.flat) this.nor.push(n[0], n[1], n[2]); else { p.set(n[0], n[1], n[2]).transformDirection(this.m); this.nor.push(p.x, p.y, p.z) }
    this.col.push(this.tone[0], this.tone[1], this.tone[2])
    this.stuff.push(this.what.line, this.what.inside, this.what.lamp, this.what.metal)
    this.move.push(this.moves[0], this.moves[1], this.moves[2])
    this.uv.push(uv ? uv[0] : -1, uv ? uv[1] : -1)
  }

  tri(a: V3, b: V3, c: V3, na?: V3, nb?: V3, nc?: V3, ua?: readonly [number, number], ub?: readonly [number, number], uc?: readonly [number, number]): void {
    const n = na ?? normal(a, b, c)
    if (this.flip) { this.vertex(a, n, ua); this.vertex(c, nc ?? n, uc); this.vertex(b, nb ?? n, ub) } else { this.vertex(a, n, ua); this.vertex(b, nb ?? n, ub); this.vertex(c, nc ?? n, uc) }
  }

  /** Anticlockwise seen from outside. */
  quad(a: V3, b: V3, c: V3, d: V3, n?: V3 | readonly [V3, V3, V3, V3], uv?: ReadonlyArray<readonly [number, number]>): void {
    const [na, nb, nc, nd] = n === undefined ? (() => { const f = normal4(a, b, c, d); return [f, f, f, f] })() : Array.isArray(n[0]) ? (n as readonly [V3, V3, V3, V3]) : [n as V3, n as V3, n as V3, n as V3]
    this.tri(a, b, c, na, nb, nc, uv?.[0], uv?.[1], uv?.[2]); this.tri(a, c, d, na, nc, nd, uv?.[0], uv?.[2], uv?.[3])
  }

  /** A box, its edges taken off by `bevel`: that is where metal catches the light. */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, bevel = 0, skip = ''): void {
    const b = Math.min(bevel, (x1 - x0) / 2.01, (y1 - y0) / 2.01, (z1 - z0) / 2.01)
    const lo = [x0, y0, z0], hi = [x1, y1, z1]
    const names = ['x', 'y', 'z']
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      if (skip.includes(`${s < 0 ? '-' : '+'}${names[k]}`)) continue
      const i = (k + 1) % 3, j = (k + 2) % 3, n = [0, 0, 0]; n[k] = s
      const at = (u: number, v: number): V3 => { const p = [0, 0, 0]; p[k] = s < 0 ? lo[k] : hi[k]; p[i] = u < 0 ? lo[i] + b : hi[i] - b; p[j] = v < 0 ? lo[j] + b : hi[j] - b; return p as unknown as V3 }
      const c = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]
      if (s < 0) c.reverse()
      this.quad(c[0], c[1], c[2], c[3], n as unknown as V3)
    }
    if (b <= 0 || skip) return
    // The twelve edges and eight corners the bevel leaves open.
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const i = (k + 1) % 3, j = (k + 2) % 3
      const at = (e: number, onI: boolean): V3 => { const p = [0, 0, 0]; p[k] = e < 0 ? lo[k] + b : hi[k] - b; p[i] = (s < 0 ? lo[i] : hi[i]) - (onI ? 0 : s * b); p[j] = (t < 0 ? lo[j] : hi[j]) - (onI ? t * b : 0); return p as unknown as V3 }
      const n = [0, 0, 0]; n[i] = s * Math.SQRT1_2; n[j] = t * Math.SQRT1_2
      const c = [at(-1, true), at(1, true), at(1, false), at(-1, false)]
      const f = normal(c[0], c[1], c[2])
      if (f[i] * n[i] + f[j] * n[j] < 0) c.reverse()
      this.quad(c[0], c[1], c[2], c[3], n as unknown as V3)
    }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const X = sx < 0 ? x0 : x1, Y = sy < 0 ? y0 : y1, Z = sz < 0 ? z0 : z1, q = 1 / Math.sqrt(3), n: V3 = [sx * q, sy * q, sz * q]
      const a: V3 = [X, Y - sy * b, Z - sz * b], c: V3 = [X - sx * b, Y, Z - sz * b], d: V3 = [X - sx * b, Y - sy * b, Z], f = normal(a, c, d)
      if (f[0] * n[0] + f[1] * n[1] + f[2] * n[2] > 0) this.tri(a, c, d, n, n, n); else this.tri(a, d, c, n, n, n)
    }
  }

  /** A round bar or a cone between two points. */
  bar(p: V3, q: V3, r: number, sides = 8, r2 = r, caps = false): void {
    const d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize()
    const u = new THREE.Vector3(Math.abs(d.z) < 0.9 ? 0 : 1, 0, Math.abs(d.z) < 0.9 ? 1 : 0).cross(d).normalize(), v = d.clone().cross(u)
    const ring = (c: V3, rad: number, a: number): V3 => { const s = Math.sin(a) * rad, k = Math.cos(a) * rad; return [c[0] + u.x * k + v.x * s, c[1] + u.y * k + v.y * s, c[2] + u.z * k + v.z * s] }
    const n = (a: number): V3 => { const s = Math.sin(a), k = Math.cos(a); return [u.x * k + v.x * s, u.y * k + v.y * s, u.z * k + v.z * s] }
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2
      this.quad(ring(p, r, a), ring(p, r, b), ring(q, r2, b), ring(q, r2, a), [n(a), n(b), n(b), n(a)])
      if (caps) { this.tri(q, ring(q, r2, a), ring(q, r2, b)); this.tri(p, ring(p, r, b), ring(p, r, a)) }
    }
  }
  /** A bent bar. */
  pipe(path: ReadonlyArray<V3>, r: number, sides = 6): void { for (let i = 1; i < path.length; i++) this.bar(path[i - 1], path[i], r, sides) }

  /** Turned about an axle across the car: [distance from the axle, y]. */
  turn(cx: number, cz: number, outline: ReadonlyArray<readonly [number, number]>, sides = 24): void {
    for (let k = 1; k < outline.length; k++) {
      const [r0, y0] = outline[k - 1], [r1, y1] = outline[k], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b)
        const A: V3 = [cx + ca * r0, y0, cz + sa * r0], B: V3 = [cx + ca * r1, y1, cz + sa * r1], C: V3 = [cx + cb * r1, y1, cz + sb * r1], D: V3 = [cx + cb * r0, y0, cz + sb * r0]
        const na: V3 = [ca * nr, ny, sa * nr], nb: V3 = [cb * nr, ny, sb * nr]
        const f = normal4(A, B, C, D)
        if (f[0] * na[0] + f[1] * na[1] + f[2] * na[2] >= 0) this.quad(A, B, C, D, [na, na, nb, nb]); else this.quad(D, C, B, A, [nb, nb, na, na])
      }
    }
  }

  /** A closed outline in (x, z), given a thickness across the car: a side frame, a bracket. */
  plate(outline: ReadonlyArray<readonly [number, number]>, y0: number, y1: number): void {
    const pts = outline.map(([x, z]) => new THREE.Vector2(x, z)), out = THREE.ShapeUtils.area(pts) >= 0
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const [a, b, c] = out ? [i, j, k] : [i, k, j]
      const v = (n: number, y: number): V3 => [pts[n].x, y, pts[n].y]
      // (x, z) turns the other way about y.
      this.tri(v(a, y1), v(c, y1), v(b, y1), [0, 1, 0]); this.tri(v(a, y0), v(b, y0), v(c, y0), [0, -1, 0])
    }
    for (let i = 0; i < pts.length; i++) {
      const a = pts[out ? i : pts.length - 1 - i], b = pts[out ? (i + 1) % pts.length : (2 * pts.length - 2 - i) % pts.length]
      this.quad([a.x, y0, a.y], [a.x, y1, a.y], [b.x, y1, b.y], [b.x, y0, b.y].slice() as unknown as V3, norm([b.y - a.y, 0, -(b.x - a.x)]))
    }
  }

  arrays(): SolidArrays {
    return {
      position: Float32Array.from(this.pos),
      normal: Int8Array.from(this.nor, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 127)),
      color: Uint16Array.from(this.col, (v) => Math.round(Math.max(0, Math.min(1, v)) * 65535)),
      aStuff: Uint8Array.from(this.stuff, (v) => Math.round(v * 255)),
      aMove: Float32Array.from(this.move), uv: Float32Array.from(this.uv),
    }
  }
  done(): THREE.BufferGeometry { return geometryOf(this.arrays()) }
}

/** What a finished solid is made of: plain arrays, so that a worker can hand them over. */
export interface SolidArrays { position: Float32Array; normal: Int8Array; color: Uint16Array; aStuff: Uint8Array; aMove: Float32Array; uv: Float32Array }

export function geometryOf(a: SolidArrays): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), put = (name: string, v: SolidArrays[keyof SolidArrays], n: number, whole: boolean): void => { g.setAttribute(name, new THREE.BufferAttribute(v, n, whole)) }
  put('position', a.position, 3, false); put('normal', a.normal, 3, true); put('color', a.color, 3, true); put('aStuff', a.aStuff, 4, true); put('aMove', a.aMove, 3, false); put('uv', a.uv, 2, false)
  return g
}

export const norm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
export function normal(a: V3, b: V3, c: V3): V3 {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  return norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]])
}
/** Of a face with four corners, two of which may be one. */
const normal4 = (a: V3, b: V3, c: V3, d: V3): V3 => {
  const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]
  return norm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]])
}
