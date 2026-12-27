// ─── lift-parts ───────────────────────────────────────────────────────────────
// The shapes a lift is made of: cabins, chairs, bars, towers and their heads. Each
// one near (what a person beside it sees) and far (a handful of triangles).
//
// Vehicles: origin at the grip on the rope, +z ahead, hanging in −y. Tower shafts are
// one unit high and wide, scaled per tower; heads have the rope at y = 0.
//
// Shapes are generic: no maker's model and no resort's livery is copied. Colour is per
// vertex, so a vehicle is one draw call; `aBody` marks what takes the lift's own tint.

import * as THREE from 'three'
import type { LiftSpec } from './lift-types'

export interface Part {
  g: THREE.BufferGeometry
  color: string
  /** Painted in the lift's own colour. */
  body?: boolean
  /** Keep the shape's own normals (round things); otherwise flat faces. */
  smooth?: boolean
}

export const LIFT_COLORS = {
  steel: '#767d84', // theme-allow-color: 3D scene material
  dark: '#33383d', // theme-allow-color: 3D scene material
  rubber: '#1f2225', // theme-allow-color: 3D scene material
  galva: '#9aa1a7', // theme-allow-color: 3D scene material
  glass: '#34434f', // theme-allow-color: 3D scene material
  sky: '#8fa9ba', // theme-allow-color: 3D scene material
  concrete: '#a7a8a6', // theme-allow-color: 3D scene material
  shell: '#cfd4d8', // theme-allow-color: 3D scene material
  timber: '#6a4e3a', // theme-allow-color: 3D scene material
  snow: '#f2f6fb', // theme-allow-color: 3D scene material
  yellow: '#d9a520', // theme-allow-color: 3D scene material
  white: '#ffffff', // theme-allow-color: 3D scene material
} as const
const C = LIFT_COLORS

/** Several parts as one non-indexed geometry with position, normal, colour and `aBody`. */
export function fuse(parts: readonly Part[]): THREE.BufferGeometry {
  const flat = parts.map((p) => {
    const g = p.g.index ? p.g.toNonIndexed() : p.g
    if (!p.smooth) g.computeVertexNormals()
    if (g !== p.g) p.g.dispose()
    return g
  })
  const n = flat.reduce((k, g) => k + g.getAttribute('position').count, 0)
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), body = new Uint8Array(n * 4)
  const c = new THREE.Color()
  let at = 0
  flat.forEach((g, i) => {
    const count = g.getAttribute('position').count, N = g.getAttribute('normal')
    pos.set(g.getAttribute('position').array as Float32Array, at * 3)
    c.set(parts[i].body ? C.white : parts[i].color)
    for (let k = 0; k < count; k++) {
      const o = (at + k) * 4
      nor[o] = N.getX(k) * 127; nor[o + 1] = N.getY(k) * 127; nor[o + 2] = N.getZ(k) * 127
      col[o] = c.r * 255; col[o + 1] = c.g * 255; col[o + 2] = c.b * 255; col[o + 3] = 255
      body[o] = parts[i].body ? 255 : 0
    }
    at += count
    g.dispose()
  })
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true))
  out.setAttribute('color', new THREE.BufferAttribute(col, 4, true))
  if (parts.some((p) => p.body)) out.setAttribute('aBody', new THREE.BufferAttribute(body, 4, true))
  return out
}

/** A copy of a `fuse`d geometry somewhere else. `m` only turns and moves; three's own way is ten times dearer. */
export function moved(g: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  const e = m.elements, from = g.getAttribute('position').array, nf = g.getAttribute('normal').array, n = from.length
  const pos = new Float32Array(n), nor = new Int8Array(nf.length)
  for (let i = 0; i < n; i += 3) {
    const x = from[i], y = from[i + 1], z = from[i + 2]
    pos[i] = e[0] * x + e[4] * y + e[8] * z + e[12]
    pos[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]
    pos[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]
  }
  for (let i = 0; i < nf.length; i += 4) {
    const x = nf[i], y = nf[i + 1], z = nf[i + 2]
    nor[i] = e[0] * x + e[4] * y + e[8] * z
    nor[i + 1] = e[1] * x + e[5] * y + e[9] * z
    nor[i + 2] = e[2] * x + e[6] * y + e[10] * z
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true))
  out.setAttribute('color', g.getAttribute('color'))
  return out
}

/** Geometries made by `fuse`, end to end. Cheap: the dear part was done one piece at a time. */
export function joinFused(list: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const n = list.reduce((k, g) => k + g.getAttribute('position').count, 0)
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4)
  let at = 0
  for (const g of list) {
    pos.set(g.getAttribute('position').array as Float32Array, at * 3)
    nor.set(g.getAttribute('normal').array as Int8Array, at * 4)
    col.set(g.getAttribute('color').array as Uint8Array, at * 4)
    at += g.getAttribute('position').count
    g.dispose()
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true))
  out.setAttribute('color', new THREE.BufferAttribute(col, 4, true))
  return out
}

export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

/** Round bar from a to b. */
export function bar(r: number, a: readonly [number, number, number], b: readonly [number, number, number], seg = 4, r2 = r): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b)
  const g = new THREE.CylinderGeometry(r2, r, va.distanceTo(vb), seg, 1, true)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()))
  return g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2)
}

/** A wheel standing in the plane of the rope (its axle across). */
export const wheel = (r: number, thick: number, x: number, y: number, z: number, seg = 8): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r, r, thick, seg).rotateZ(Math.PI / 2).translate(x, y, z)

export interface Ring { y: number; w: number; d: number; r: number; dz?: number }

function ringPoints(o: Ring, k: number): Array<[number, number, number]> {
  const hw = o.w / 2, hd = o.d / 2, r = Math.min(o.r, hw, hd), out: Array<[number, number, number]> = []
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, 1.5 * Math.PI]] as const) {
    for (let i = 0; i <= k; i++) {
      const a = a0 + (i / k) * (Math.PI / 2)
      out.push([sx * (hw - r) + Math.cos(a) * r, o.y, sz * (hd - r) + Math.sin(a) * r + (o.dz ?? 0)])
    }
  }
  return out
}

/** Rounded boxes stacked: smooth round the corners, an edge where two rings meet. `k` = faces per corner. */
export function loft(rings: readonly Ring[], k = 3, caps: 'none' | 'top' | 'bottom' | 'both' = 'none'): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = []
  const pts = rings.map((r) => ringPoints(r, k)), n = pts[0].length
  for (let i = 1; i < pts.length; i++) {
    const base = pos.length / 3
    for (const p of pts[i - 1]) pos.push(...p)
    for (const p of pts[i]) pos.push(...p)
    const up = rings[i].y > rings[i - 1].y || (rings[i].y === rings[i - 1].y && rings[i].w < rings[i - 1].w)
    for (let j = 0; j < n; j++) {
      const a = base + j, b = base + ((j + 1) % n), c = a + n, d = b + n
      if (up) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c)
    }
  }
  const cap = (p: Array<[number, number, number]>, top: boolean): void => {
    const base = pos.length / 3
    for (const q of p) pos.push(...q)
    for (let j = 1; j < n - 1; j++) if (top) idx.push(base, base + j + 1, base + j); else idx.push(base, base + j, base + j + 1)
  }
  const first = rings[0].y > rings[rings.length - 1].y
  if (caps === 'top' || caps === 'both') cap(first ? pts[0] : pts[pts.length - 1], true)
  if (caps === 'bottom' || caps === 'both') cap(first ? pts[pts.length - 1] : pts[0], false)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// ── Vehicles ──────────────────────────────────────────────────────────────────

/** Rope to cabin roof, metres. */
export function cabinHang(type: LiftSpec['type']): number {
  return type === 'tram' ? 4.7 : type === 'tricable' ? 4.1 : type === 'goods' ? 1.5 : 1.55
}

/**
 * A cabin. One rope: a grip and a bent arm; wheels on fixed ropes: a long carriage and
 * a frame. The body is glass from the waist up, with the doors on both sides.
 */
export function cabinParts(size: { w: number; h: number; d: number }, type: LiftSpec['type'], near: boolean): Part[] {
  const { w, h, d } = size, hang = cabinHang(type), top = -hang, big = type === 'tram' || type === 'tricable'
  const parts: Part[] = []
  const r = Math.min(0.42, w * 0.2), waist = top - h * (big ? 0.6 : 0.56), k = near ? 3 : 1
  if (type === 'goods') {
    parts.push({ g: box(w, 0.12, d, 0, top - h, 0), color: C.steel }, { g: box(w, h * 0.55, 0.06, 0, top - h * 0.72, d / 2), color: C.steel },
      { g: box(w, h * 0.55, 0.06, 0, top - h * 0.72, -d / 2), color: C.steel }, { g: box(0.06, h * 0.55, d, w / 2, top - h * 0.72, 0), color: C.steel },
      { g: box(0.06, h * 0.55, d, -w / 2, top - h * 0.72, 0), color: C.steel }, { g: box(w * 0.7, h * 0.5, d * 0.6, 0, top - h * 0.7, 0), color: C.timber })
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ g: bar(0.04, [sx * w / 2, top - h, sz * d / 2], [0, -0.2, sz * d * 0.3], 3), color: C.steel })
    parts.push({ g: box(0.3, 0.3, d * 0.8, 0, 0, 0), color: C.dark })
    return parts
  }
  // Roof: a low dome over a lip; the shell under the glass narrows to the floor.
  parts.push({ g: loft([{ y: top, w: w * 0.55, d: d * 0.6, r }, { y: top - 0.1, w: w * 0.9, d: d * 0.92, r }, { y: top - 0.24, w, d, r }], k, 'top'), color: C.white, body: true, smooth: near })
  parts.push({ g: loft([{ y: top - 0.24, w: w - 0.04, d: d - 0.04, r }, { y: waist, w: w - 0.02, d: d - 0.02, r }], k), color: C.glass, smooth: near })
  parts.push({ g: loft([{ y: waist, w: w + 0.02, d: d + 0.02, r }, { y: top - h * 0.86, w, d, r }, { y: top - h, w: w * 0.84, d: d * 0.86, r }], k, 'bottom'), color: C.white, body: true, smooth: near })
  if (near) {
    // The sky in the upper glass, posts between the bays, two door leaves a side.
    parts.push({ g: loft([{ y: top - 0.3, w: w - 0.03, d: d - 0.03, r }, { y: top - 0.24 - (top - 0.24 - waist) * 0.42, w: w - 0.024, d: d - 0.024, r }], k), color: C.sky, smooth: true })
    const bays = Math.max(2, Math.round(d / 1.15)), gh = top - 0.24 - waist, gy = (top - 0.24 + waist) / 2
    for (let i = 0; i <= bays; i++) {
      const z = (i / bays - 0.5) * (d - 2 * r)
      for (const s of [-1, 1]) parts.push({ g: box(0.05, gh, 0.07, s * (w / 2 - 0.01), gy, z), color: C.dark })
    }
    if (big) for (const s of [-1, 1]) for (const x of [-0.5, 0, 0.5]) parts.push({ g: box(0.07, gh, 0.05, x * (w - 2 * r), gy, s * (d / 2 - 0.01)), color: C.dark })
    for (const s of [-1, 1]) {
      parts.push({ g: box(0.045, h * 0.8, 0.03, s * (w / 2 + 0.012), top - h * 0.52, 0), color: C.rubber })
      parts.push({ g: box(0.05, 0.07, d * 0.62, s * (w / 2 + 0.02), waist - h * 0.27, 0), color: C.dark })
      // Skis ride outside a small cabin, in a rack on its door.
      if (!big) for (const z of [-0.26, 0.26]) parts.push({ g: box(0.12, 0.34, 0.36, s * (w / 2 + 0.06), waist - 0.1, z * d * 0.8), color: C.galva })
    }
    parts.push({ g: loft([{ y: top - h + 0.16, w: w * 0.9, d: d * 0.92, r }, { y: top - h + 0.06, w: w * 0.9, d: d * 0.92, r }], k), color: C.rubber, smooth: true })
  }
  if (big) {
    // The carriage: a rocker of wheels on the two track ropes, and the hanger down to the roof.
    const L = Math.min(6.4, d * (type === 'tram' ? 0.95 : 1.05))
    parts.push({ g: box(1.15, 0.22, L, 0, 0.32, 0), color: C.steel }, { g: box(0.5, 0.42, L * 0.4, 0, 0.1, 0), color: C.dark })
    if (near) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) parts.push({ g: wheel(0.17, 0.1, s * 0.45, 0.17, ((i + 0.5) / 6 - 0.5) * L * 0.94), color: C.rubber })
    parts.push({ g: box(0.28, hang - 0.9, 0.5, 0, -(hang - 0.9) / 2, 0), color: C.steel })
    for (const s of [-1, 1]) parts.push({ g: bar(0.08, [0, -hang + 1, 0], [s * w * 0.32, top - 0.05, s * d * 0.3]), color: C.steel }, { g: bar(0.08, [0, -hang + 1, 0], [s * w * 0.32, top - 0.05, -s * d * 0.3]), color: C.steel })
  } else {
    parts.push({ g: box(0.26, 0.3, 0.75, 0, 0.02, 0), color: C.dark })
    // The arm swings out round the rope and back over the middle of the roof.
    const a = [[0, -0.1, 0], [-0.24, -0.45, 0], [-0.24, -hang * 0.72, 0], [0, top - 0.02, 0]] as const
    for (let i = 1; i < a.length; i++) parts.push({ g: bar(0.06, a[i - 1], a[i], near ? 6 : 3), color: C.steel })
    if (near) parts.push({ g: wheel(0.13, 0.1, 0.16, 0.12, 0.22), color: C.rubber }, { g: wheel(0.13, 0.1, 0.16, 0.12, -0.22), color: C.rubber }, { g: box(0.7, 0.07, 0.8, 0, top + 0.02, 0), color: C.steel })
  }
  return parts
}

/** A chair for `seats`: one cushion and one back each, a rail that comes down, footrests, the hood. */
export function chairParts(seats: number, near: boolean, detachable: boolean): Part[] {
  const w = Math.max(1, seats) * 0.56, hw = w / 2, parts: Part[] = []
  if (!near) {
    return [
      { g: box(w, 0.14, 0.55, 0, -3.06, 0.12), color: C.dark }, { g: box(w, 0.62, 0.1).rotateX(-0.2).translate(0, -2.72, -0.2), color: C.white, body: true },
      { g: box(0.1, 2.4, 0.1, 0, -1.2, -0.26), color: C.steel },
    ]
  }
  // The hanger: from the grip out to the back and down to the middle of the frame.
  parts.push({ g: box(detachable ? 0.24 : 0.16, 0.26, detachable ? 0.62 : 0.34, 0, 0, 0), color: C.dark })
  if (detachable) for (const z of [-0.2, 0.2]) parts.push({ g: wheel(0.1, 0.08, 0.15, 0.12, z, 6), color: C.rubber })
  const arm = [[0, -0.1, 0], [0, -0.5, -0.34], [0, -2.05, -0.34], [0, -2.36, -0.28]] as const
  for (let i = 1; i < arm.length; i++) parts.push({ g: bar(0.055, arm[i - 1], arm[i], 6), color: C.steel })
  parts.push({ g: bar(0.045, [-hw, -2.36, -0.3], [hw, -2.36, -0.3], 6), color: C.steel })
  for (const s of [-1, 1]) {
    parts.push({ g: bar(0.04, [s * hw, -2.36, -0.3], [s * hw, -3.08, -0.12], 5), color: C.steel }, { g: bar(0.04, [s * hw, -3.08, -0.12], [s * hw, -3.1, 0.4], 5), color: C.steel })
    // The rail and its arms.
    parts.push({ g: bar(0.03, [s * (hw + 0.03), -2.42, -0.24], [s * (hw + 0.03), -2.62, 0.52], 4), color: C.galva })
  }
  parts.push({ g: bar(0.03, [-hw, -2.62, 0.52], [hw, -2.62, 0.52], 5), color: C.galva })
  for (let i = 0; i < seats; i++) {
    const x = ((i + 0.5) / seats - 0.5) * w
    parts.push({ g: loft([{ y: -3.12, w: 0.5, d: 0.52, r: 0.1, dz: 0.14 }, { y: -3.0, w: 0.52, d: 0.54, r: 0.1, dz: 0.14 }], 1, 'both'), color: C.dark })
    parts[parts.length - 1].g.translate(x, 0, 0)
    parts.push({ g: box(0.51, 0.62, 0.09).rotateX(-0.2).translate(x, -2.7, -0.2), color: C.white, body: true })
  }
  for (let i = 0; i < seats; i += 2) {
    const x = Math.min(seats - 0.5, i + 1) / seats * w - hw
    parts.push({ g: bar(0.024, [x, -2.62, 0.52], [x, -3.4, 0.66], 4), color: C.galva }, { g: box(0.62, 0.04, 0.1, x, -3.4, 0.66), color: C.galva })
  }
  return parts
}

/** The hood of a bubble chair, half closed: a curved sheet over the riders' heads. */
export function bubbleGeometry(seats: number): THREE.BufferGeometry {
  const w = seats * 0.56 + 0.2, pos: number[] = [], idx: number[] = [], n = 7
  for (let i = 0; i <= n; i++) {
    const a = -0.55 + (i / n) * 2.05
    for (const s of [-1, 1]) pos.push(s * w / 2, -2.98 + Math.cos(a) * 0.98, 0.02 + Math.sin(a) * 0.9)
    if (i) { const b = i * 2; idx.push(b - 2, b, b - 1, b - 1, b, b + 1) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  return g
}

/**
 * What a drag lift pulls with. Drawn paid out to its full length: the shader takes it in
 * on the way back and trails it on the way up (ski-lift-motion, `tow`).
 */
export function towParts(type: 'tbar' | 'jbar' | 'platter' | 'rope', length: number): Part[] {
  const L = length, bottom = -L
  if (type === 'rope') return [{ g: box(0.12, 0.07, 0.3, 0, 0, 0), color: C.yellow }]
  const parts: Part[] = [{ g: box(0.12, 0.22, 0.36, 0, 0, 0), color: C.dark }]
  if (type === 'tbar') {
    // A drum that winds the strap, a wooden pole and the bar two people lean on.
    parts.push({ g: wheel(0.24, 0.2, 0, -0.3, 0, 10), color: C.steel }, { g: bar(0.014, [0, -0.4, 0], [0, bottom + 1.3, 0], 3), color: C.rubber },
      { g: bar(0.028, [0, bottom + 1.3, 0], [0, bottom, 0], 5), color: C.timber }, { g: bar(0.035, [-0.58, bottom, 0], [0.58, bottom, 0], 5), color: C.dark })
  } else if (type === 'jbar') {
    parts.push({ g: wheel(0.18, 0.16, 0, -0.26, 0, 8), color: C.steel }, { g: bar(0.022, [0, -0.3, 0], [0, bottom + 0.15, 0], 4), color: C.steel },
      { g: bar(0.03, [0, bottom + 0.15, 0], [0.1, bottom, 0], 4), color: C.dark }, { g: bar(0.03, [0.1, bottom, 0], [0.5, bottom + 0.05, 0], 4), color: C.dark })
  } else {
    parts.push({ g: bar(0.03, [0, -0.1, 0], [0, bottom * 0.45, 0], 4), color: C.galva }, { g: bar(0.018, [0, bottom * 0.45, 0], [0, bottom, 0], 4), color: C.steel },
      { g: new THREE.CylinderGeometry(0.2, 0.22, 0.05, 10).translate(0, bottom, 0), color: C.dark })
  }
  return parts
}

// ── Towers ────────────────────────────────────────────────────────────────────

/** A tower's shaft, one unit high and (radius or half width) one unit wide. */
export function shaftParts(style: LiftSpec['tower'], near: boolean): Part[] {
  if (style === 'lattice') {
    // Four legs that lean in, braced panel by panel; the panels grow shorter with the height.
    const parts: Part[] = [], half = (y: number): number => 1 - 0.62 * Math.pow(y, 0.8), n = near ? 9 : 4
    const at = Array.from({ length: n + 1 }, (_, i) => 1 - Math.pow(1 - i / n, 1.35))
    const corner = (y: number, k: number): [number, number, number] => [half(y) * (k === 0 || k === 3 ? 1 : -1), y, half(y) * (k < 2 ? 1 : -1)]
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
      const a = corner(at[i], k), b = corner(at[i + 1], k), c = corner(at[i], (k + 1) % 4), d = corner(at[i + 1], (k + 1) % 4)
      parts.push({ g: bar(0.055, a, b, near ? 4 : 3), color: C.galva })
      parts.push({ g: bar(0.026, a, d, 3), color: C.galva })
      if (near) parts.push({ g: bar(0.026, c, b, 3), color: C.galva })
      parts.push({ g: bar(0.024, b, d, 3), color: C.galva })
    }
    return parts
  }
  if (style === 'post' || !near) return [{ g: new THREE.CylinderGeometry(0.78, 1.1, 1, near ? 8 : 5, 1, true).translate(0, 0.5, 0), color: C.galva, smooth: true }]
  const parts: Part[] = [{ g: new THREE.CylinderGeometry(0.74, 1.12, 1, 24, 1, true).translate(0, 0.5, 0), color: C.galva, smooth: true }]
  // Bolted flanges, a lid, and the ladder with its safety rail.
  for (const y of [0.36, 0.69]) {
    parts.push({ g: new THREE.CylinderGeometry(1.24 - 0.38 * y, 1.24 - 0.38 * y, 0.012, 24).translate(0, y, 0), color: C.steel })
    for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * Math.PI * 2, R = 1.19 - 0.38 * y; parts.push({ g: box(0.09, 0.020, 0.09, Math.cos(a) * R, y, Math.sin(a) * R), color: C.dark }) }
  }
  parts.push({ g: new THREE.CylinderGeometry(0.78, 0.78, 0.008, 24).translate(0, 1, 0), color: C.steel })
  const z = (y: number): number => 1.32 - 0.38 * y
  for (const x of [-0.42, 0.42]) parts.push({ g: bar(0.055, [x, 0.13, z(0.13)], [x, 1, z(1)], 3), color: C.steel })
  for (let i = 0; i < 24; i++) { const y = 0.15 + (i / 24) * 0.84; parts.push({ g: box(0.84, 0.003, 0.07, 0, y, z(y)), color: C.steel }) }
  return parts
}

/** The block a tower stands on, showing a hand over the snow. */
export const footParts = (near: boolean): Part[] => (near ? [
  { g: loft([{ y: -2.4, w: 5, d: 5, r: 0.5 }, { y: 0.24, w: 4.3, d: 4.3, r: 0.5 }, { y: 0.30, w: 4.1, d: 4.1, r: 0.5 }], 2, 'top'), color: C.concrete },
  // The flange the tower is bolted down by, and its bolts.
  { g: new THREE.CylinderGeometry(1.62, 1.62, 0.06, 20).translate(0, 0.33, 0), color: C.steel },
  ...Array.from({ length: 10 }, (_, i): Part => { const a = (i / 10) * Math.PI * 2; return { g: box(0.16, 0.12, 0.16, Math.cos(a) * 1.42, 0.41, Math.sin(a) * 1.42), color: C.dark } }),
] : [{ g: loft([{ y: -2.4, w: 5, d: 5, r: 0.5 }, { y: 0.3, w: 4.2, d: 4.2, r: 0.5 }], 1, 'top'), color: C.concrete }])

/** Foam round a tower that stands on a run: two mats high, buckled together. One unit is the tower's radius. */
export const padParts = (): Part[] => [
  { g: new THREE.CylinderGeometry(1.62, 1.66, 1.25, 20, 1, true).translate(0, 0.72, 0), color: C.yellow, smooth: true },
  { g: new THREE.CylinderGeometry(1.60, 1.64, 1.25, 20, 1, true).translate(0, 2.0, 0), color: C.yellow, smooth: true },
  { g: new THREE.RingGeometry(1.0, 1.6, 20).rotateX(-Math.PI / 2).translate(0, 2.625, 0), color: C.dark },
  ...[0.45, 1.0, 1.7, 2.3].map((y): Part => ({ g: new THREE.CylinderGeometry(1.67, 1.67, 0.05, 20, 1, true).translate(0, y, 0), color: C.dark, smooth: true })),
]

/** One roller: a steel web inside a rubber liner, and the hub on its axle. */
const sheave = (r: number, thick: number, x: number, y: number, z: number): Part[] => [
  { g: wheel(r, thick, x, y, z, 18), color: C.rubber },
  { g: wheel(r * 0.76, thick + 0.03, x, y, z, 14), color: C.galva },
  { g: wheel(r * 0.24, thick + 0.09, x, y, z, 8), color: C.dark },
]

/** Arm, trains of rollers, catwalks and the lifting frame over them. +z along the rope, the rope at 0. */
export function headParts(spec: Pick<LiftSpec, 'type' | 'trackM' | 'tower'>, near: boolean): Part[] {
  const t = spec.trackM / 2, parts: Part[] = [], type = spec.type
  if (spec.tower === 'lattice') {
    const L = type === 'goods' ? 1.6 : 7.5, k = type === 'goods' ? 0.35 : 1
    parts.push({ g: box(t * 2 + 2.6 * k, 0.7 * k, 1.1 * k, 0, -0.95 * k, 0), color: C.steel }, { g: box(t * 1.2, 0.5 * k, 2.6 * k, 0, -1.4 * k, 0), color: C.steel })
    for (const s of [-1, 1]) {
      // The shoes the fixed ropes lie on, bent down at both ends, and the rollers of the hauling rope.
      for (const dx of type === 'goods' ? [0] : [-0.45, 0.45]) {
        parts.push({ g: box(0.18 * k, 0.34 * k, L * 0.5, s * t + dx, -0.18 * k, 0), color: C.dark })
        for (const e of [-1, 1]) parts.push({ g: box(0.18 * k, 0.3 * k, L * 0.27).rotateX(e * 0.09).translate(s * t + dx, -0.24 * k, e * L * 0.375), color: C.dark })
      }
      if (near) {
        for (let i = 0; i < 4; i++) parts.push({ g: wheel(0.2 * k, 0.12, s * t, -0.5 * k, ((i + 0.5) / 4 - 0.5) * L * 0.6), color: C.rubber })
        parts.push({ g: box(1 * k, 0.07, L * 0.9, s * (t + 1.25 * k), -0.5 * k, 0), color: C.galva })
        for (const y of [0.1, 0.6]) parts.push({ g: bar(0.03, [s * (t + 1.75 * k), y * k, -L * 0.45], [s * (t + 1.75 * k), y * k, L * 0.45], 3), color: C.galva })
        for (const z of [-0.45, -0.15, 0.15, 0.45]) parts.push({ g: bar(0.03, [s * (t + 1.75 * k), -0.5 * k, z * L], [s * (t + 1.75 * k), 0.6 * k, z * L], 3), color: C.galva })
      }
    }
    return parts
  }
  if (spec.tower === 'post') {
    const low = type === 'rope', k = low ? 0.35 : 1
    parts.push({ g: box(t * 2 + 0.3, 0.16 * k, 0.16 * k, 0, 0.42 * k, 0), color: C.steel })
    for (const s of [-1, 1]) {
      parts.push({ g: box(0.06, 0.5 * k, 0.14, s * t, 0.2 * k, 0), color: C.steel })
      if (low) { parts.push({ g: wheel(0.12, 0.06, s * t, -0.12, 0, 8), color: C.rubber }); continue }
      parts.push({ g: box(0.06, 0.1, 0.7, s * t, 0, 0), color: C.steel })
      if (near) for (const z of [-0.26, 0.26]) parts.push({ g: wheel(0.17, 0.07, s * (t + 0.07), -0.12, z, 8), color: C.rubber })
    }
    return parts
  }
  const big = type !== 'chair' && type !== 'chair-fixed', k = big ? 1 : type === 'chair' ? 0.82 : 0.64
  const trainM = big ? 4.8 : type === 'chair' ? 3.6 : 2.2, wheels = big ? 8 : type === 'chair' ? 6 : 4
  if (near) {
    // The crossarm: a box beam that grows thinner towards its ends, on a collar round the tower's head.
    const deep = 0.26 * k, L = t + 0.35 * k
    const web = new THREE.Shape()
    web.moveTo(-L, 0.86 * k); web.lineTo(-0.7 * k, 0.62 * k); web.lineTo(0.7 * k, 0.62 * k); web.lineTo(L, 0.86 * k)
    web.lineTo(L, 1.18 * k); web.lineTo(0.7 * k, 1.24 * k); web.lineTo(-0.7 * k, 1.24 * k); web.lineTo(-L, 1.18 * k)
    parts.push({ g: new THREE.ExtrudeGeometry(web, { depth: deep * 2, bevelEnabled: false }).translate(0, 0, -deep), color: C.galva })
    for (const y of [0.60, 1.24]) parts.push({ g: box(1.5 * k, 0.05, 0.86 * k, 0, y * k, 0), color: C.steel })
    for (const s of [-1, 1]) parts.push({ g: box(0.06, 0.5 * k, 0.66 * k, s * L, 1.02 * k, 0), color: C.steel })
  } else parts.push({ g: box(t * 2 + 0.6 * k, 0.42 * k, 0.5 * k, 0, 1.0 * k, 0), color: C.galva })
  for (const s of [-1, 1]) {
    if (!near) { parts.push({ g: box(0.12, 0.17 * k, trainM, s * t, 0.12 * k, 0), color: C.steel }); continue }
    parts.push({ g: box(0.16, 0.85 * k, 0.34 * k, s * t, 0.55 * k, 0), color: C.steel })
    // Rollers in pairs on short rockers, the pairs on longer ones: the train lies along the rope by itself.
    const gap = trainM / wheels, rad = gap * 0.44
    for (let i = 0; i < wheels; i++) parts.push(...sheave(rad, 0.1, s * (t + 0.09), -rad, ((i + 0.5) / wheels - 0.5) * trainM))
    const rocker = (n: number, y: number, h: number, long: number): void => {
      for (let i = 0; i < n; i++) {
        const z = ((i + 0.5) / n - 0.5) * trainM, w = long / 2, g = new THREE.Shape()
        g.moveTo(-w, y - h * 0.3); g.lineTo(w, y - h * 0.3); g.lineTo(w * 0.3, y + h * 0.7); g.lineTo(-w * 0.3, y + h * 0.7)
        parts.push({ g: new THREE.ExtrudeGeometry(g, { depth: 0.07, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * (t - 0.035) - 0.035, 0, z), color: C.steel }, { g: wheel(0.05, 0.24, s * t, y + h * 0.4, z, 8), color: C.dark })
      }
    }
    rocker(wheels / 2, -rad * 0.9, 0.24 * k, gap * 1.25)
    if (wheels >= 4) rocker(wheels / 4 >= 1 && wheels % 4 === 0 ? wheels / 4 : 1, 0.10 * k, 0.22 * k, wheels % 4 === 0 ? gap * 2.3 : trainM * 0.72)
    parts.push({ g: box(0.10, 0.12 * k, trainM * 0.56, s * t, 0.30 * k, 0), color: C.steel })
    // Catchers: if the rope ever left the rollers it would fall in these.
    for (const z of [-0.5, 0.5]) parts.push({ g: box(0.3, 0.05, 0.34, s * (t + 0.18), -rad * 2 - 0.1, z * trainM * 0.86), color: C.steel }, { g: box(0.05, 0.34, 0.34, s * (t + 0.32), -rad * 2 + 0.05, z * trainM * 0.86), color: C.steel })
    // A grating beside the rollers with its rail, for who greases them.
    parts.push({ g: box(0.55 * k, 0.05, trainM * 0.92, s * (t + 0.62 * k), 0.24 * k, 0), color: C.galva })
    parts.push({ g: bar(0.025, [s * (t + 0.9 * k), 1.15 * k, -trainM * 0.46], [s * (t + 0.9 * k), 1.15 * k, trainM * 0.46], 3), color: C.galva })
    for (const z of [-0.46, 0, 0.46]) parts.push({ g: bar(0.025, [s * (t + 0.9 * k), 0.24 * k, z * trainM], [s * (t + 0.9 * k), 1.15 * k, z * trainM], 3), color: C.galva })
    // Lifting frame.
    parts.push({ g: box(0.13, 1.5 * k, 0.13, s * t * 0.86, 1.95 * k, 0), color: C.galva })
  }
  if (near) parts.push({ g: box(t * 2 + 0.9, 0.18 * k, 0.16, 0, 2.7 * k, 0), color: C.galva })
  return parts
}
