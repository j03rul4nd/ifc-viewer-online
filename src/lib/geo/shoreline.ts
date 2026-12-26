// ─── shoreline ────────────────────────────────────────────────────────────────
// The edge between ground and water, as straight as it is mapped.
//
// The relief is a grid of cells 6 to 14 m wide. Its vertices over the water are
// held under it (water-bed) and those on the bank are not, so between the two the
// ground came down through the water's level along the grid's own triangles: a row
// of teeth on every river and harbour, where the map has one clean line.
//
// So the grid no longer decides where the ground ends. A picture of the distance
// to the mapped shore does: whatever is ground in the water is not drawn (the
// water is opaque and there), the bank keeps its height up to the line, and a low
// wall from there down to the water closes it.
//
// The heights are the relief's. The wall is not surveyed: it is what a step
// between two known levels has to have.

import * as THREE from 'three'

export interface P { x: number; y: number }

export type ShoreKind = 'stone' | 'earth'

/** A body of water: its outline and islands in local metres, and its level. */
export interface ShoreBody { rings: ReadonlyArray<ReadonlyArray<P>>; levelM: number; isSea: boolean; levelAt?: (x: number, y: number) => number; /** What the water is says how it is edged (water-kind); else the height of its bank does. */ edge?: ShoreKind }

/** Distances are kept up to this, metres; both ways from the shore. */
export const SHORE_REACH_M = 4
/** Texels per side at most: half a metre on a river that crosses a district. */
const MAX_TEXELS = 2048
/** No finer than this, metres: it is interpolated, and the edge is straight. */
const MIN_TEXEL_M = 0.5
/** Past this from the centre nothing is cut, metres: the relief there is the far city's. */
const HALF_M = 1100

export interface ShoreMap {
  /** South-west corner and side of the square it covers, local metres. */
  x0: number
  y0: number
  sideM: number
  texels: number
  /** 128 on the shore, more on land, less in the water; row 0 at the south. */
  data: Uint8Array
}

/** A tile's straight seam or the box the sea was closed with, not a coast: exactly along a meridian or a parallel. */
export const isCut = (a: P, b: P): boolean =>
  (Math.abs(a.x - b.x) < 0.02 || Math.abs(a.y - b.y) < 0.02) && Math.hypot(a.x - b.x, a.y - b.y) > 20

/** A piece of shore, the water on the left of a → b. */
export interface ShoreEdge { a: P; b: P; levelM: number; ring: number; sea?: boolean; edge?: ShoreKind }

/** Edges of the water that are a shore: with land on one side. */
export function shoreEdges(
  bodies: ReadonlyArray<ShoreBody>, wetAt: (x: number, y: number) => boolean,
): ShoreEdge[] {
  const out: ShoreEdge[] = []
  let ring = 0
  for (const body of bodies) for (const r of body.rings) {
    ring++
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length], l = Math.hypot(q.x - p.x, q.y - p.y)
      if (l < 0.02 || (body.isSea && isCut(p, q))) continue
      const nx = -(q.y - p.y) / l, ny = (q.x - p.x) / l
      // In pieces: a basin's mouth can take up part of one edge.
      const n = Math.max(1, Math.ceil(l / 12))
      for (let k = 0; k < n; k++) {
        const at = (t: number): P => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }), m = at((k + 0.5) / n)
        const left = wetAt(m.x + nx * 0.4, m.y + ny * 0.4), right = wetAt(m.x - nx * 0.4, m.y - ny * 0.4)
        if (left === right) continue
        // The water on the left of a → b.
        const a = at(k / n), b = at((k + 1) / n)
        const levelM = body.levelAt?.(m.x, m.y) ?? body.levelM
        const more = { levelM, ring, sea: body.isSea, ...(body.edge ? { edge: body.edge } : {}) }
        out.push(left ? { a, b, ...more } : { a: b, b: a, ...more })
      }
    }
  }
  return out
}

/**
 * The distance to the shore as a picture, or null when no shore is near.
 * `works`: outlines of what stands instead of the ground (a dam's body): cut as the water is, with no wall.
 */
export function shoreMap(mapped: ReadonlyArray<ShoreBody>, shore: ReadonlyArray<{ a: P; b: P }>, centre: P, works: ReadonlyArray<ReadonlyArray<P>> = []): ShoreMap | null {
  const bodies = works.length === 0 ? mapped : [...mapped, ...works.map((r): ShoreBody => ({ rings: [r], levelM: 0, isSea: false }))]
  const edges = works.length === 0 ? shore : [...shore, ...works.flatMap((r) => r.map((a, i) => ({ a, b: r[(i + 1) % r.length] })))]
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const { a, b } of edges) for (const p of [a, b]) {
    if (Math.abs(p.x - centre.x) > HALF_M || Math.abs(p.y - centre.y) > HALF_M) continue
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y)
  }
  if (x0 === Infinity) return null
  const pad = SHORE_REACH_M * 2
  const sideM = Math.max(x1 - x0, y1 - y0) + 2 * pad
  x0 -= pad; y0 -= pad
  const texels = Math.min(MAX_TEXELS, Math.max(64, Math.ceil(sideM / MIN_TEXEL_M / 4) * 4)), s = sideM / texels
  const wet = new Uint8Array(texels * texels)
  // Inside or not, a row at a time. Bodies may overlap: each is filled on its own.
  for (const body of bodies) for (let j = 0; j < texels; j++) {
    const y = y0 + (j + 0.5) * s, xs: number[] = []
    for (const r of body.rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++) {
      if ((r[i].y > y) !== (r[k].y > y)) xs.push(r[i].x + ((y - r[i].y) * (r[k].x - r[i].x)) / (r[k].y - r[i].y))
    }
    if (xs.length < 2) continue
    xs.sort((a, b) => a - b)
    for (let q = 0; q + 1 < xs.length; q += 2) {
      const from = Math.max(0, Math.ceil((xs[q] - x0) / s - 0.5)), to = Math.min(texels - 1, Math.floor((xs[q + 1] - x0) / s - 0.5))
      if (from <= to) wet.fill(1, j * texels + from, j * texels + to + 1)
    }
  }
  // Where the fetched sea was cut no wall closes the edge: the ground goes on three
  // metres under the water, or the sky shows between the two as a bright line.
  for (const body of bodies) if (body.isSea) for (const r of body.rings) for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length]
    if (!isCut(p, q)) continue
    const at = (v: number, o: number): number => Math.floor((v - o) / s), m = Math.ceil(3 / s)
    const i0 = Math.max(0, at(Math.min(p.x, q.x), x0) - m), i1 = Math.min(texels - 1, at(Math.max(p.x, q.x), x0) + m)
    const j0 = Math.max(0, at(Math.min(p.y, q.y), y0) - m), j1 = Math.min(texels - 1, at(Math.max(p.y, q.y), y0) + m)
    for (let j = j0; j <= j1; j++) if (i0 <= i1) wet.fill(0, j * texels + i0, j * texels + i1 + 1)
  }
  const far = new Uint8Array(texels * texels).fill(127)
  for (const { a, b } of edges) {
    const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - SHORE_REACH_M - x0) / s)), i1 = Math.min(texels - 1, Math.ceil((Math.max(a.x, b.x) + SHORE_REACH_M - x0) / s))
    const j0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - SHORE_REACH_M - y0) / s)), j1 = Math.min(texels - 1, Math.ceil((Math.max(a.y, b.y) + SHORE_REACH_M - y0) / s))
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + (i + 0.5) * s - a.x, py = y0 + (j + 0.5) * s - a.y, t = Math.max(0, Math.min(1, (px * dx + py * dy) / l2))
      const d = Math.round((Math.hypot(px - dx * t, py - dy * t) / SHORE_REACH_M) * 127), k = j * texels + i
      if (d < far[k]) far[k] = d
    }
  }
  for (let k = 0; k < far.length; k++) far[k] = wet[k] ? 128 - far[k] : 128 + far[k]
  return { x0, y0, sideM, texels, data: far }
}

/** Metres to the shore as the shader reads it: positive on land. */
export function shoreDistanceM(m: ShoreMap, x: number, y: number): number {
  const s = m.sideM / m.texels
  const u = Math.max(0, Math.min(m.texels - 1.001, (x - m.x0) / s - 0.5)), v = Math.max(0, Math.min(m.texels - 1.001, (y - m.y0) / s - 0.5))
  const i = Math.floor(u), j = Math.floor(v), at = (a: number, b: number): number => m.data[b * m.texels + a]
  const f = u - i, g = v - j
  return (((at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g - 128) / 127) * SHORE_REACH_M
}

// ── What the ground's materials share ─────────────────────────────────────────

const none = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat)
none.needsUpdate = true

const uniforms = {
  uShore: { value: none as THREE.Texture },
  uShoreOn: { value: 0 },
  /** From the world to the picture. */
  uShoreM: { value: new THREE.Matrix4() },
}
let current: ShoreMap | null = null
const toPicture = new THREE.Matrix4()

/** The picture in force. `toLocal`: the map's own planar units to the picture's metres. */
export function setShore(m: ShoreMap | null, toLocal: { ox: number; oy: number; mToN: number } | null): void {
  if (current === m) return
  current = m
  if (uniforms.uShore.value !== none) uniforms.uShore.value.dispose()
  uniforms.uShore.value = none
  if (!m || !toLocal) { current = null; uniforms.uShoreOn.value = 0; return }
  const t = new THREE.DataTexture(m.data, m.texels, m.texels, THREE.RedFormat)
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  uniforms.uShore.value = t
  // The subtraction first: single precision cannot hold the world's own units to the metre.
  const k = 1 / (toLocal.mToN * m.sideM)
  toPicture.makeScale(k, k, 1).multiply(new THREE.Matrix4().makeTranslation(-(toLocal.ox + m.x0 * toLocal.mToN), -(toLocal.oy + m.y0 * toLocal.mToN), 0))
}

export const hasShore = (): boolean => current !== null
export function showShore(on: boolean): void { uniforms.uShoreOn.value = on && current ? 1 : 0 }

const inverse = new THREE.Matrix4()
/** Where the map stands now: it follows its placement. */
export function placeShore(root: THREE.Object3D): void {
  if (current) uniforms.uShoreM.value.multiplyMatrices(toPicture, inverse.copy(root.matrixWorld).invert())
}

const attached = new WeakSet<THREE.Material>()

/** Ground of this material stops at the shore. Chains what the material already does to its shader. */
export function attachShore(material: THREE.Material): void {
  if (attached.has(material)) return
  attached.add(material)
  const prev = material.onBeforeCompile, key = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uShoreM;\nvarying vec2 vShore;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvShore = ( uShoreM * ( modelMatrix * vec4( transformed, 1.0 ) ) ).xy;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uShore;\nuniform float uShoreOn;\nvarying vec2 vShore;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
	// A hand into the water: the wall stands there, and nothing shows between.
	if ( uShoreOn > 0.5 && vShore == clamp( vShore, 0.0, 1.0 ) && texture2D( uShore, vShore ).r * 255.0 < ${(128 - (0.12 / SHORE_REACH_M) * 127).toFixed(2)} ) discard;`)
  }
  material.customProgramCacheKey = () => `${key}+shore`
  material.needsUpdate = true
}

// ── The wall ──────────────────────────────────────────────────────────────────

const STONE = [0.392, 0.366, 0.307], EARTH = [0.196, 0.178, 0.104]
/** A bank lower than this is a bank of earth; higher, in a town, a built edge. */
const BUILT_FROM_M = 1
const COPING_M = 0.45
const STEP_M = 2.5
/** Down past the water's level, metres: no gap at the foot of a wave. */
const FOOT_M = 0.6

export interface ShoreWall { positions: Float32Array; normals: Float32Array; colors: Float32Array }

/** The wall along the shore, in local metres: `topM` is the ground as drawn there, or null outside it. */
export function shoreWall(
  edges: ReadonlyArray<ShoreEdge>, topM: (x: number, y: number) => number | null,
): ShoreWall {
  const pos: number[] = [], nor: number[] = [], col: number[] = []
  const byRing = new Map<number, ShoreEdge[]>()
  for (const e of edges) { const l = byRing.get(e.ring); if (l) l.push(e); else byRing.set(e.ring, [e]) }
  for (const list of byRing.values()) {
    const rises = list.map((e) => (topM((e.a.x + e.b.x) / 2, (e.a.y + e.b.y) / 2) ?? NaN) - e.levelM).filter(Number.isFinite).sort((a, b) => a - b)
    if (!rises.length) continue
    const built = list[0].edge ? list[0].edge === 'stone' : rises[rises.length >> 1] >= BUILT_FROM_M, tone = built ? STONE : EARTH
    for (const { a, b, levelM } of list) {
      const l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(l / STEP_M))
      // Water on the left of a → b: the wall faces it.
      const nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l
      const at = Array.from({ length: n + 1 }, (_, i) => {
        const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n
        return { x, y, z: topM(x, y) }
      })
      for (let i = 0; i < n; i++) {
        const p = at[i], q = at[i + 1]
        if (p.z === null || q.z === null || Math.max(p.z, q.z) < levelM + 0.02) continue
        const zp = p.z + 0.03, zq = q.z + 0.03, foot = levelM - FOOT_M
        for (const [v, z] of [[q, foot], [p, foot], [p, zp], [q, foot], [p, zp], [q, zq]] as const) {
          pos.push(v.x, v.y, z); nor.push(nx, ny, 0)
          // Wet and dark at the foot.
          const k = z === foot ? 0.6 : 0.95
          col.push(tone[0] * k, tone[1] * k, tone[2] * k)
        }
        if (!built) continue
        const back = (v: P): P => ({ x: v.x - nx * COPING_M, y: v.y - ny * COPING_M }), pb = back(p), qb = back(q)
        for (const [v, z] of [[p, zp], [pb, zp], [qb, zq], [p, zp], [qb, zq], [q, zq]] as const) {
          pos.push(v.x, v.y, z + 0.05); nor.push(0, 0, 1); col.push(tone[0] * 1.12, tone[1] * 1.12, tone[2] * 1.12)
        }
      }
    }
  }
  return { positions: new Float32Array(pos), normals: new Float32Array(nor), colors: new Float32Array(col) }
}
