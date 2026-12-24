// ─── port-shapes ──────────────────────────────────────────────────────────────
// What a waterfront is made of, as small shapes in metres to be instanced: armour
// stone, bollards, fenders, ladders, piles, containers, cranes, boats.
//
// Generic forms, nobody's product and nobody's colours. +X is forward, +Z up, the
// waterline at z = 0 for what floats and the ground at z = 0 for what stands.
//
// Pure three geometry with colours per vertex; no assets are downloaded.

import * as THREE from 'three'

type C = readonly [number, number, number]

/** Triangles with flat faces and a colour each: what all of these are made of. */
export class ShapeBuilder {
  readonly pos: number[] = []
  readonly col: number[] = []

  tri(a: C, b: C, c: C, tone: C): this {
    this.pos.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) this.col.push(...tone)
    return this
  }

  quad(a: C, b: C, c: C, d: C, tone: C): this { return this.tri(a, b, c, tone).tri(a, c, d, tone) }

  /** A box from corner to corner; `bottom` false leaves out the face nobody sees. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tone: C, bottom = false): this {
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], tone)
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], tone)
    this.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], tone)
    this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], tone)
    this.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], tone)
    if (bottom) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], tone)
    return this
  }

  /** A square beam between two points. */
  beam(a: C, b: C, w: number, tone: C): this {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const u = new THREE.Vector3(0, 0, 1).cross(d)
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0)
    u.normalize().multiplyScalar(w / 2)
    const v = d.clone().cross(u).normalize().multiplyScalar(w / 2)
    const at = (p: C, s: number, t: number): C => [p[0] + u.x * s + v.x * t, p[1] + u.y * s + v.y * t, p[2] + u.z * s + v.z * t]
    const k: Array<[number, number]> = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
    for (let i = 0; i < 4; i++) {
      const [s, t] = k[i], [q, r] = k[(i + 1) % 4]
      this.quad(at(a, s, t), at(a, q, r), at(b, q, r), at(b, s, t), tone)
    }
    this.quad(at(b, -1, -1), at(b, 1, -1), at(b, 1, 1), at(b, -1, 1), tone)
    this.quad(at(a, -1, 1), at(a, 1, 1), at(a, 1, -1), at(a, -1, -1), tone)
    return this
  }

  /** An upright round body through rings of [radius, z], closed on top. */
  round(x: number, y: number, rings: ReadonlyArray<readonly [number, number]>, sides: number, tone: C, top: C = tone): this {
    const at = (r: readonly [number, number], i: number): C => [x + r[0] * Math.cos((i / sides) * 2 * Math.PI), y + r[0] * Math.sin((i / sides) * 2 * Math.PI), r[1]]
    for (let k = 1; k < rings.length; k++) for (let i = 0; i < sides; i++) {
      this.quad(at(rings[k - 1], i), at(rings[k - 1], i + 1), at(rings[k], i + 1), at(rings[k], i), tone)
    }
    const last = rings[rings.length - 1]
    for (let i = 1; i < sides - 1; i++) this.tri(at(last, 0), at(last, i), at(last, i + 1), top)
    return this
  }

  get triangles(): number { return this.pos.length / 9 }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

/** A quarried block about a metre across: a cube with its corners knocked off, unevenly. */
export function armourStone(seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.62, 0).toNonIndexed()
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const v = new THREE.Vector3()
  const noise = (x: number, y: number, z: number): number => {
    const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 9.17) * 43758.5453
    return s - Math.floor(s)
  }
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    // Rounded so the corner that three triangles share moves as one.
    const k = noise(Math.round(v.x * 50), Math.round(v.y * 50), Math.round(v.z * 50))
    v.multiplyScalar(0.78 + 0.44 * k)
    // Blocks are blocks: pushed towards a box.
    v.set(Math.sign(v.x) * Math.min(0.5, Math.abs(v.x)), Math.sign(v.y) * Math.min(0.42, Math.abs(v.y)), Math.sign(v.z) * Math.min(0.36, Math.abs(v.z)))
    p.setXYZ(i, v.x, v.y, v.z)
  }
  const tones = new Float32Array(p.count * 3).fill(1)
  g.deleteAttribute('uv')
  g.setAttribute('color', new THREE.BufferAttribute(tones, 3))
  g.computeVertexNormals()
  return g
}

const IRON: C = [0.10, 0.10, 0.11], RUBBER: C = [0.045, 0.045, 0.05], GALVA: C = [0.42, 0.44, 0.45]

/** A mooring bollard, 45 cm high, waisted under its head. */
export const bollardShape = (): THREE.BufferGeometry => new ShapeBuilder()
  .round(0, 0, [[0.26, 0], [0.24, 0.05], [0.15, 0.12], [0.15, 0.30], [0.25, 0.36], [0.24, 0.46]], 10, IRON).geometry()

/** A cylinder fender hung on the wall: the face at x = 0, the water on +X, its top at z = 0. */
export const fenderShape = (): THREE.BufferGeometry => {
  const b = new ShapeBuilder()
  b.round(0.24, 0, [[0.24, -1.5], [0.24, -0.1]], 9, RUBBER)
  return b.beam([0.24, 0, -0.1], [0.02, -0.12, 0.05], 0.03, GALVA).beam([0.24, 0, -0.1], [0.02, 0.12, 0.05], 0.03, GALVA).geometry()
}

/** A steel ladder down the wall, 2.6 m, its top at z = 0.05. */
export const ladderShape = (): THREE.BufferGeometry => {
  const b = new ShapeBuilder(), tone: C = [0.62, 0.45, 0.08]
  for (const y of [-0.2, 0.2]) b.beam([0.12, y, -2.6], [0.12, y, 0.02], 0.045, tone)
  for (let z = -2.4; z < 0; z += 0.3) b.beam([0.12, -0.2, z], [0.12, 0.2, z], 0.03, tone)
  return b.geometry()
}

/** A pile of radius one and height one, to be scaled: timber or steel by its instance colour. */
export const pileShape = (): THREE.BufferGeometry => new ShapeBuilder().round(0, 0, [[1, 0], [1, 1]], 8, [1, 1, 1], [1.15, 1.15, 1.15]).geometry()

/** A forty foot box, 12.2 by 2.44 by 2.59 m, with its corner posts and corrugated sides. White: the instance colours it. */
export function containerShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder(), L = 12.19, W = 2.44, H = 2.59, body: C = [1, 1, 1], dark: C = [0.72, 0.72, 0.72], roof: C = [0.92, 0.92, 0.92]
  const hx = L / 2, hy = W / 2
  b.quad([-hx, -hy, H], [hx, -hy, H], [hx, hy, H], [-hx, hy, H], roof)
  // Sides in broad bands, lighter and darker: corrugation read from a distance.
  const n = 9
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const x0 = -hx + (L * i) / n, x1 = x0 + L / n, y = s * hy, tone = i % 2 ? dark : body
    if (s < 0) b.quad([x0, y, 0], [x1, y, 0], [x1, y, H], [x0, y, H], tone)
    else b.quad([x1, y, 0], [x0, y, 0], [x0, y, H], [x1, y, H], tone)
  }
  b.quad([hx, -hy, 0], [hx, hy, 0], [hx, hy, H], [hx, -hy, H], body)
  b.quad([-hx, hy, 0], [-hx, -hy, 0], [-hx, -hy, H], [-hx, hy, H], dark)
  return b.geometry()
}

export type CraneKind = 'gantry' | 'portal' | 'tower' | 'jib'

/**
 * Cranes as they stand on a quay, the boom over the water on +X. A size is not in
 * OSM: these are the common ones of their class.
 */
export function craneShape(kind: CraneKind): THREE.BufferGeometry {
  const b = new ShapeBuilder(), blue: C = [0.16, 0.30, 0.44], grey: C = [0.70, 0.71, 0.71], dark: C = [0.16, 0.17, 0.18], amber: C = [0.72, 0.42, 0.08]
  if (kind === 'gantry') {
    // Ship to shore: legs on rails 30 m apart, a boom 45 m out, 40 m over the quay.
    const T = 40, G = 30, W = 9
    for (const x of [0, -G]) {
      for (const y of [-W, W]) { b.beam([x, y, 1.4], [x, y * 0.8, T], 1.5, blue); b.box(x - 1.3, y - 3.6, 0, x + 1.3, y + 3.6, 1.5, dark) }
      b.beam([x, -W, 12], [x, W, 12], 1.4, blue).beam([x, -W * 0.8, T], [x, W * 0.8, T], 1.4, blue)
    }
    for (const y of [-W, W]) {
      b.beam([0, y * 0.95, 12], [-G, y * 0.95, 12], 1.2, blue).beam([0, y * 0.8, T], [-G, y * 0.8, T], 1.3, blue)
      b.beam([0, y * 0.95, 12], [-G, y * 0.82, T - 2], 0.6, blue)
    }
    for (const y of [-2.6, 2.6]) b.beam([-G - 14, y, T + 1.6], [46, y, T + 1.6], 1.5, blue)
    for (let x = -G - 12; x < 46; x += 9.6) b.beam([x, -2.6, T + 1.6], [x, 2.6, T + 1.6], 0.5, blue)
    for (const y of [-5.5, 5.5]) b.beam([0, y, T], [-3, y * 0.4, T + 24], 1.1, blue)
    b.beam([-3, -2.4, T + 24], [-3, 2.4, T + 24], 1, blue)
    for (const y of [-2.4, 2.4]) b.beam([-3, y, T + 24], [40, y, T + 2], 0.35, dark).beam([-3, y, T + 24], [20, y, T + 2], 0.35, dark).beam([-3, y, T + 24], [-G - 10, y, T + 2], 0.35, dark)
    b.box(-G - 8, -3.6, T + 2.4, -G + 6, 3.6, T + 7.4, grey)
    b.box(17, -1.6, T - 3, 21, 1.6, T - 0.4, grey)
    b.beam([24, 0, T], [24, 0, 19], 0.18, dark).box(18, -1.2, 18, 30.2, 1.2, 18.9, amber, true)
  } else if (kind === 'portal' || kind === 'jib') {
    // A slewing crane on a portal the lorries pass under.
    for (const x of [-4.5, 4.5]) for (const y of [-4.5, 4.5]) { b.beam([x, y, 0.8], [x * 0.55, y * 0.55, 10], 0.9, grey); b.box(x - 1.2, y - 0.6, 0, x + 1.2, y + 0.6, 0.9, dark) }
    b.box(-3.4, -3.4, 9.6, 3.4, 3.4, 10.8, grey, true)
    b.round(0, 0, [[1.7, 10.8], [1.5, 19]], 10, grey)
    b.box(-7.5, -2.2, 14, 1.5, 2.2, 18.4, amber, true).box(1.5, -2.2, 14.6, 3.4, -0.6, 17.4, dark, true)
    b.beam([0, -1.1, 18.4], [0, 0, 27], 0.6, amber).beam([0, 1.1, 18.4], [0, 0, 27], 0.6, amber)
    for (const y of [-0.9, 0.9]) b.beam([2, y, 16.4], [27, y * 0.3, 34], 0.55, amber)
    for (let k = 1; k < 7; k++) b.beam([2 + k * 3.6, -0.9 + k * 0.1, 16.4 + k * 2.5], [2 + (k + 0.5) * 3.6, 0.9 - k * 0.1, 16.4 + (k + 0.5) * 2.5], 0.25, amber)
    b.beam([0, 0, 27], [27, 0, 34], 0.18, dark).beam([27, 0, 34], [27, 0, 13], 0.12, dark).box(26.6, -0.4, 12.2, 27.4, 0.4, 13.2, dark, true)
  } else {
    // A tower crane: a mast, a jib and its counterweight.
    const T = 38
    for (const x of [-0.9, 0.9]) for (const y of [-0.9, 0.9]) b.beam([x, y, 0], [x, y, T], 0.2, amber)
    for (let z = 0; z < T; z += 3.2) b.beam([-0.9, -0.9, z], [0.9, -0.9, z + 3.2], 0.12, amber).beam([0.9, 0.9, z], [-0.9, 0.9, z + 3.2], 0.12, amber).beam([0.9, -0.9, z], [0.9, 0.9, z + 3.2], 0.12, amber).beam([-0.9, 0.9, z], [-0.9, -0.9, z + 3.2], 0.12, amber)
    for (const y of [-0.6, 0.6]) b.beam([-13, y, T + 1], [42, y, T + 1], 0.25, amber)
    b.beam([0, 0, T + 2.2], [42, 0, T + 2.2], 0.22, amber)
    for (let x = 0; x < 42; x += 3) b.beam([x, -0.6, T + 1], [x + 1.5, 0, T + 2.2], 0.1, amber).beam([x + 1.5, 0, T + 2.2], [x + 3, 0.6, T + 1], 0.1, amber)
    b.box(-13, -1.1, T - 1.4, -9.4, 1.1, T + 0.9, dark, true).box(-1.6, -2.4, T - 0.8, 1.6, -0.9, T + 1.4, grey, true)
    b.beam([0, 0, T], [0, 0, T + 7], 0.4, amber).beam([0, 0, T + 7], [28, 0, T + 2.3], 0.1, dark).beam([0, 0, T + 7], [-11, 0, T + 1], 0.1, dark)
  }
  return b.geometry()
}

export type HullKind = 'motor' | 'sail' | 'small' | 'yacht' | 'ferry'
/** Lengths the shapes are drawn at, metres. */
export const HULL_LENGTH_M: Record<HullKind, number> = { motor: 10, sail: 11, small: 6, yacht: 24, ferry: 26 }

/**
 * A hull by its stations, stern to bow: half beam at the deck and at the waterline,
 * and the height of the deck. Then what stands on it. Bow on +X, waterline at 0.
 */
export function boatShape(kind: HullKind): THREE.BufferGeometry {
  const b = new ShapeBuilder(), L = HULL_LENGTH_M[kind]
  const white: C = [0.90, 0.90, 0.88], deck: C = kind === 'small' ? [0.50, 0.49, 0.45] : [0.76, 0.76, 0.73], teak: C = [0.42, 0.30, 0.19], glass: C = [0.05, 0.08, 0.11], navy: C = [0.07, 0.12, 0.22], stripe: C = kind === 'yacht' ? navy : [0.35, 0.12, 0.10]
  const beam = { motor: 1.65, sail: 1.7, small: 1.05, yacht: 3.0, ferry: 3.6 }[kind], free = { motor: 1.0, sail: 0.95, small: 0.55, yacht: 1.9, ferry: 1.7 }[kind]
  const at: Array<[number, number, number, number]> = [[0, 0.88, 0.70, 0.92], [0.25, 1, 0.84, 0.92], [0.5, 1, 0.82, 0.96], [0.72, 0.82, 0.55, 1.06], [0.88, 0.46, 0.22, 1.18], [1, 0.03, 0.02, 1.3]]
  const s = at.map(([t, top, low, h]) => ({ x: -L / 2 + L * t, w: beam * top, l: beam * low, h: free * h }))
  for (let i = 1; i < s.length; i++) {
    const p = s[i - 1], q = s[i]
    for (const k of [-1, 1]) {
      const v = (x: number, y: number, z: number): C => [x, y * k, z]
      const face = (a: C, c: C, d: C, e: C, tone: C): void => { if (k < 0) b.quad(a, c, d, e, tone); else b.quad(e, d, c, a, tone) }
      face(v(p.x, p.l * 0.6, -0.35), v(q.x, q.l * 0.6, -0.35), v(q.x, q.l, 0.10), v(p.x, p.l, 0.10), stripe)
      face(v(p.x, p.l, 0.10), v(q.x, q.l, 0.10), v(q.x, q.w, q.h), v(p.x, p.w, p.h), white)
    }
    // The deck a hand under the gunwale, in one strip.
    const d = kind === 'small' ? 0.3 : 0.06
    b.quad([p.x, -p.w * 0.94, p.h - d], [q.x, -q.w * 0.94, q.h - d], [q.x, q.w * 0.94, q.h - d], [p.x, p.w * 0.94, p.h - d], deck)
  }
  // A teak cockpit at the stern, a hatch on the foredeck.
  if (kind === 'motor' || kind === 'sail') {
    const x0 = -L / 2 + 0.35, x1 = kind === 'motor' ? -1.9 : -1.7, w = beam * 0.68, z = free * 0.93
    b.quad([x0, -w, z], [x1, -w, z], [x1, w, z], [x0, w, z], teak)
    b.box(x0 + 0.1, -w, z, x0 + 0.55, w, z + 0.34, white).box(3.1, -0.35, free * 1.02, 3.7, 0.35, free * 1.02 + 0.12, glass)
  }
  const t = s[0]
  b.quad([t.x, t.w, t.h], [t.x, -t.w, t.h], [t.x, -t.l, 0], [t.x, t.l, 0], white)
  /** A house with raked ends: glass all round under a white roof. */
  const house = (x0: number, x1: number, w: number, z0: number, h: number, rake: number): void => {
    const ring = (inset: number, z: number, f: number): C[] => [[x0 + inset * 0.3, -w + inset * 0.2, z], [x1 - rake * f, -w + inset * 0.2, z], [x1 - rake * f, w - inset * 0.2, z], [x0 + inset * 0.3, w - inset * 0.2, z]]
    const r = [ring(0, z0, 0), ring(0.1, z0 + h * 0.35, 0.35), ring(0.5, z0 + h * 0.85, 0.85), ring(0.4, z0 + h, 0.9)], tones = [white, glass, white]
    for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) b.quad(r[k][i], r[k][(i + 1) % 4], r[k + 1][(i + 1) % 4], r[k + 1][i], tones[k])
    b.quad(r[3][0], r[3][1], r[3][2], r[3][3], white)
  }
  if (kind === 'motor') { house(-1.8, 2.6, 1.15, free * 0.92, 1.25, 1.5); b.beam([-1.2, -1, free + 1.2], [-1.6, 0, free + 2.3], 0.07, white).beam([-1.2, 1, free + 1.2], [-1.6, 0, free + 2.3], 0.07, white) }
  else if (kind === 'small') { b.box(-0.5, -0.35, 0.3, 0.2, 0.35, 0.95, white).box(-L / 2 - 0.35, -0.18, 0.1, -L / 2 + 0.05, 0.18, 0.95, [0.12, 0.12, 0.13]) }
  else if (kind === 'sail') {
    house(-1.6, 2.4, 0.95, free * 0.92, 0.5, 0.9)
    b.beam([0.9, 0, free], [0.9, 0, 14], 0.14, [0.78, 0.78, 0.76]).beam([0.9, 0, 2.4], [-3.6, 0, 2.3], 0.24, navy)
    for (const [x, y] of [[5.3, 0], [-5.3, 0], [0.8, 1.5], [0.8, -1.5]]) b.beam([x, y, free * 1.1], [0.9, 0, 13.6], 0.025, [0.5, 0.5, 0.5])
  } else if (kind === 'yacht') { house(-8, 5.5, 2.2, 1.75, 2.0, 2.2); house(-6, 2.5, 1.7, 3.6, 1.7, 1.8); b.beam([-3.5, -1.2, 5.2], [-4.2, 0, 7.2], 0.18, white).beam([-3.5, 1.2, 5.2], [-4.2, 0, 7.2], 0.18, white) }
  else { house(-10.5, 7.5, 3.1, 1.6, 2.4, 1.2); b.box(-9, -3.1, 4.05, 2, 3.1, 4.15, [0.80, 0.80, 0.78], true); house(3.2, 6.6, 1.7, 3.9, 1.9, 0.7); for (const y of [-3, 3]) b.beam([-9, y, 5.1], [3, y, 5.1], 0.05, white) }
  return b.geometry()
}

/** A clump of reeds a metre and a half high: crossed blades, light at the tips. */
export function reedShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder()
  for (let i = 0; i < 9; i++) {
    const a = i * 2.399, r = 0.10 + 0.34 * ((i * 0.618) % 1), x = Math.cos(a) * r, y = Math.sin(a) * r, h = 1.05 + 0.75 * ((i * 0.37) % 1)
    const lean: [number, number] = [Math.cos(a) * 0.24, Math.sin(a) * 0.24], w = 0.045, c = -Math.sin(a * 1.7) * w, s = Math.cos(a * 1.7) * w
    const foot: C = [0.17, 0.22, 0.08], tip: C = [0.44, 0.45, 0.19]
    b.tri([x - c, y - s, 0], [x + c, y + s, 0], [x + lean[0], y + lean[1], h], tip)
    b.tri([x + c, y + s, 0], [x - c, y - s, 0], [x + lean[0], y + lean[1], h], tip)
    // Darker at the foot: the clump shades itself.
    for (const at of [-18, -15, -9, -6]) b.col.splice(b.col.length + at, 3, ...foot)
    if (i % 3 === 0) b.beam([x + lean[0] * 0.8, y + lean[1] * 0.8, h * 0.82], [x + lean[0], y + lean[1], h * 1.04], 0.05, [0.26, 0.15, 0.08])
  }
  return b.geometry()
}
