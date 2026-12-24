// ─── water-field ──────────────────────────────────────────────────────────────
// How far every point of the district is from the nearest shore, what that shore
// is made of, and how much wind the water in front of it gets.
//
// Water and sand change within metres of the line where they meet: shallows, surf,
// a wet strip, the weed the last tide left. Carried by the vertices those bands
// came out as fans and saw teeth, or not at all where a mesh had run out of points.
// Here they are one picture both materials read per pixel, so the two sides of the
// shore always agree, and the calm of a harbour comes from what shelters it.
//
// ESTIMATES. OSM has no depth, no waves and no wind. "Deeper further out" and
// "rougher where nothing shelters it" are the rules used, and nothing more.

import * as THREE from 'three'
import { isCut, type P, type ShoreBody, type ShoreEdge } from './shoreline'
import type { Steps } from './steps'

/** Half the side of the square it covers, metres: the fetched district and its rim. */
export const FIELD_HALF_M = 820
/** Distances are kept up to this, metres, both ways. */
export const FIELD_REACH_M = 120
/** Water this far from any shelter, on every side, is open sea. */
const FETCH_M = 600

export type ShoreKind = 'sand' | 'natural' | 'built'

export interface WaterField {
  /** South-west corner and side, in the shore's local metres. */
  x0: number
  y0: number
  sideM: number
  texels: number
  /** Metres to the shore, positive in the water; `kind`: 0 built, 1 sand, 2 natural; `fetch` 0 to 1. */
  distance: Float32Array
  kind: Uint8Array
  /** On a grid of its own, FETCH_CELLS a side: shelter changes slowly. */
  fetch: Float32Array
  /** On the same grid: 0 at the rim, where the drawn water meets the map's own, to 1 well inside it. */
  inner: Float32Array
}

export const FETCH_CELLS = 48
/** Over this many metres the water goes from its own look to the map's. */
const RIM_M = 240

/** Even-odd fill of a body into a mask, a row at a time. */
function fill(mask: Uint8Array, texels: number, x0: number, y0: number, s: number, rings: ReadonlyArray<ReadonlyArray<P>>, value: number): void {
  for (let j = 0; j < texels; j++) {
    const y = y0 + (j + 0.5) * s, xs: number[] = []
    for (const r of rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++) {
      if ((r[i].y > y) !== (r[k].y > y)) xs.push(r[i].x + ((y - r[i].y) * (r[k].x - r[i].x)) / (r[k].y - r[i].y))
    }
    if (xs.length < 2) continue
    xs.sort((a, b) => a - b)
    for (let q = 0; q + 1 < xs.length; q += 2) {
      const from = Math.max(0, Math.ceil((xs[q] - x0) / s - 0.5)), to = Math.min(texels - 1, Math.floor((xs[q + 1] - x0) / s - 0.5))
      if (from <= to) mask.fill(value, j * texels + from, j * texels + to + 1)
    }
  }
}

export interface WaterFieldInput {
  bodies: ReadonlyArray<ShoreBody>
  edges: ReadonlyArray<ShoreEdge>
  centre: P
  /** What the land is just behind the shore. */
  kindAt: (x: number, y: number) => ShoreKind
  /** Breakwaters and groynes: they stop waves though the map has water under them. */
  shelters?: ReadonlyArray<ReadonlyArray<P>>
  texels?: number
}

/** The field, or null when no shore is near. Pausable: it is a million texels. */
export function* waterFieldSteps(input: WaterFieldInput): Steps<WaterField | null> {
  const { bodies, edges, centre, kindAt } = input
  const texels = input.texels ?? 1024, sideM = FIELD_HALF_M * 2, s = sideM / texels
  const x0 = centre.x - FIELD_HALF_M, y0 = centre.y - FIELD_HALF_M
  const pad = FIELD_REACH_M
  const near = edges.filter(({ a, b }) => Math.max(a.x, b.x) > x0 - pad && Math.min(a.x, b.x) < x0 + sideM + pad
    && Math.max(a.y, b.y) > y0 - pad && Math.min(a.y, b.y) < y0 + sideM + pad)
  if (near.length === 0) return null

  const wet = new Uint8Array(texels * texels)
  // Each on its own: bodies may overlap.
  for (const b of bodies) { fill(wet, texels, x0, y0, s, b.rings, 1); yield }

  // The nearest piece of shore of every texel, passed from neighbour to neighbour
  // and measured exactly: the line stays as sharp as it is mapped between texels.
  const n = near.length
  const ax = new Float32Array(n), ay = new Float32Array(n), dx = new Float32Array(n), dy = new Float32Array(n), il = new Float32Array(n), what = new Uint8Array(n)
  for (let e = 0; e < n; e++) {
    const { a, b } = near[e], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    ax[e] = a.x - x0; ay[e] = a.y - y0; dx[e] = b.x - a.x; dy[e] = b.y - a.y; il[e] = 1 / (l * l)
    // The water is on the left of a → b, the land on its right.
    const k = kindAt((a.x + b.x) / 2 + ((b.y - a.y) / l) * 3, (a.y + b.y) / 2 - ((b.x - a.x) / l) * 3)
    what[e] = k === 'sand' ? 1 : k === 'natural' ? 2 : 0
    if (e % 256 === 255) yield
  }
  const who = new Int32Array(texels * texels).fill(-1), best = new Float32Array(texels * texels).fill(Infinity)
  const to2 = (e: number, i: number, j: number): number => {
    const px = (i + 0.5) * s - ax[e], py = (j + 0.5) * s - ay[e]
    const t = Math.max(0, Math.min(1, (px * dx[e] + py * dy[e]) * il[e])), qx = px - dx[e] * t, qy = py - dy[e] * t
    return qx * qx + qy * qy
  }
  const offer = (k: number, i: number, j: number, e: number): void => {
    if (e < 0 || e === who[k]) return
    const d = to2(e, i, j)
    if (d < best[k]) { best[k] = d; who[k] = e }
  }
  for (let e = 0; e < n; e++) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx[e], dy[e]) / s))
    for (let q = 0; q <= steps; q++) {
      const ci = Math.floor((ax[e] + (dx[e] * q) / steps) / s), cj = Math.floor((ay[e] + (dy[e] * q) / steps) / s)
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
        if (i >= 0 && j >= 0 && i < texels && j < texels) offer(j * texels + i, i, j, e)
      }
    }
  }
  yield
  for (let round = 0; round < 2; round++) {
    for (let j = 0; j < texels; j++) {
      const r = j * texels
      for (let i = 0; i < texels; i++) {
        const k = r + i
        if (i > 0) offer(k, i, j, who[k - 1])
        if (j > 0) { offer(k, i, j, who[k - texels]); if (i > 0) offer(k, i, j, who[k - texels - 1]); if (i < texels - 1) offer(k, i, j, who[k - texels + 1]) }
      }
      for (let i = texels - 2; i >= 0; i--) offer(r + i, i, j, who[r + i + 1])
      if (j % 128 === 127) yield
    }
    for (let j = texels - 1; j >= 0; j--) {
      const r = j * texels
      for (let i = texels - 1; i >= 0; i--) {
        const k = r + i
        if (i < texels - 1) offer(k, i, j, who[k + 1])
        if (j < texels - 1) { offer(k, i, j, who[k + texels]); if (i > 0) offer(k, i, j, who[k + texels - 1]); if (i < texels - 1) offer(k, i, j, who[k + texels + 1]) }
      }
      for (let i = 1; i < texels; i++) offer(r + i, i, j, who[r + i - 1])
      if (j % 128 === 0) yield
    }
  }
  const distance = new Float32Array(texels * texels), kind = new Uint8Array(texels * texels)
  for (let k = 0; k < distance.length; k++) {
    const d = Math.min(FIELD_REACH_M, Math.sqrt(best[k]))
    distance[k] = wet[k] ? d : -d
    kind[k] = who[k] >= 0 ? what[who[k]] : 0
  }
  yield

  // Shelter: how far the wind has run over water, from sixteen sides.
  for (const line of input.shelters ?? []) for (let q = 1; q < line.length; q++) {
    const a = line[q - 1], b = line[q], steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / s))
    for (let t = 0; t <= steps; t++) {
      const i = Math.floor((a.x + ((b.x - a.x) * t) / steps - x0) / s), j = Math.floor((a.y + ((b.y - a.y) * t) / steps - y0) / s)
      for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) {
        if (i + u >= 0 && j + v >= 0 && i + u < texels && j + v < texels) wet[(j + v) * texels + i + u] = 0
      }
    }
  }
  const C = FETCH_CELLS, fetch = new Float32Array(C * C).fill(-1), cell = texels / C, stride = 5
  for (let cj = 0; cj < C; cj++) for (let ci = 0; ci < C; ci++) {
    // Any wet texel of the cell speaks for it: a river is narrower than a cell.
    let at = -1
    for (let v = 1; v < 8 && at < 0; v++) for (let u = 1; u < 8 && at < 0; u++) {
      const k = Math.floor((cj + ((v * 3) % 8) / 8) * cell) * texels + Math.floor((ci + ((u * 3) % 8) / 8) * cell)
      if (wet[k]) at = k
    }
    if (at < 0) continue
    let sum = 0
    for (let q = 0; q < 16; q++) {
      const c = Math.cos((q * Math.PI) / 8) * stride, d = Math.sin((q * Math.PI) / 8) * stride
      let x = at % texels, y = Math.floor(at / texels), run = 0
      for (;;) {
        x += c; y += d; run += stride * s
        if (run >= FETCH_M || x < 0 || y < 0 || x >= texels || y >= texels) { run = FETCH_M; break }
        if (!wet[Math.floor(y) * texels + Math.floor(x)]) break
      }
      sum += run / FETCH_M
    }
    fetch[cj * C + ci] = sum / 16
  }
  yield
  // Land takes the shelter of the water beside it, or it would calm every shore.
  for (let round = 0; round < 3; round++) {
    const was = fetch.slice()
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
      if (was[j * C + i] >= 0) continue
      let sum = 0, m = 0
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        const f = i + u >= 0 && j + v >= 0 && i + u < C && j + v < C ? was[(j + v) * C + i + u] : -1
        if (f >= 0) { sum += f; m++ }
      }
      if (m) fetch[j * C + i] = sum / m
    }
  }
  for (let k = 0; k < fetch.length; k++) if (fetch[k] < 0) fetch[k] = 0
  // The rim is the edge of this square, or the line where the fetched sea was cut.
  const cuts = bodies.flatMap((b) => (b.isSea ? b.rings : [])).flatMap((r) => r.map((p, i) => [p, r[(i + 1) % r.length]] as const)).filter(([p, q]) => isCut(p, q))
  const inner = new Float32Array(C * C), c = sideM / C
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
    const x = x0 + (i + 0.5) * c, y = y0 + (j + 0.5) * c
    let d = Math.min(x - x0, y - y0, x0 + sideM - x, y0 + sideM - y)
    for (const [p, q] of cuts) {
      const ux = q.x - p.x, uy = q.y - p.y, t = Math.max(0, Math.min(1, ((x - p.x) * ux + (y - p.y) * uy) / (ux * ux + uy * uy || 1)))
      d = Math.min(d, Math.hypot(x - p.x - ux * t, y - p.y - uy * t))
    }
    inner[j * C + i] = Math.max(0, Math.min(1, (d - c) / RIM_M))
  }
  return { x0, y0, sideM, texels, distance, kind, fetch, inner }
}

/** Metres to the shore at a point, positive in the water; the far value outside. */
export function fieldDistanceM(f: WaterField, x: number, y: number): number {
  const s = f.sideM / f.texels, i = Math.floor((x - f.x0) / s), j = Math.floor((y - f.y0) / s)
  return i < 0 || j < 0 || i >= f.texels || j >= f.texels ? -FIELD_REACH_M : f.distance[j * f.texels + i]
}

export function fetchAt(f: WaterField, x: number, y: number): number {
  const c = f.sideM / FETCH_CELLS, i = Math.max(0, Math.min(FETCH_CELLS - 1, Math.floor((x - f.x0) / c))), j = Math.max(0, Math.min(FETCH_CELLS - 1, Math.floor((y - f.y0) / c)))
  return f.fetch[j * FETCH_CELLS + i]
}

// ── What the materials share ──────────────────────────────────────────────────

const none = new THREE.DataTexture(new Uint8Array(4), 1, 1)
none.needsUpdate = true

/** One field for the scene, like the shoreline's own picture. */
export const FIELD_UNIFORMS = {
  uField: { value: none as THREE.Texture },
  uFetch: { value: none as THREE.Texture },
  uFieldOn: { value: 0 },
  uFieldM: { value: new THREE.Matrix4() },
}
let current: WaterField | null = null
const toField = new THREE.Matrix4(), inverse = new THREE.Matrix4()

export function setWaterField(f: WaterField | null, at: { ox: number; oy: number; mToN: number } | null): void {
  if (f === current) return
  for (const u of [FIELD_UNIFORMS.uField, FIELD_UNIFORMS.uFetch]) { if (u.value !== none) u.value.dispose(); u.value = none }
  current = at ? f : null
  FIELD_UNIFORMS.uFieldOn.value = current ? 1 : 0
  if (!current || !at) return
  const { fetch, inner } = current
  const px = new Uint16Array(current.distance.length * 4), half = THREE.DataUtils.toHalfFloat, one = half(1)
  for (let k = 0; k < current.distance.length; k++) {
    px[k * 4] = half(current.distance[k])
    if (current.kind[k]) px[k * 4 + current.kind[k]] = one
  }
  const picture = (data: Uint16Array | Uint8Array, n: number, format: THREE.PixelFormat, type: THREE.TextureDataType): THREE.DataTexture => {
    const t = new THREE.DataTexture(data, n, n, format, type)
    t.minFilter = t.magFilter = THREE.LinearFilter
    t.unpackAlignment = 1
    t.needsUpdate = true
    return t
  }
  FIELD_UNIFORMS.uField.value = picture(px, current.texels, THREE.RGBAFormat, THREE.HalfFloatType)
  FIELD_UNIFORMS.uFetch.value = picture(Uint8Array.from({ length: current.fetch.length * 2 }, (_, i) => Math.round((i % 2 ? inner : fetch)[i >> 1] * 255)), FETCH_CELLS, THREE.RGFormat, THREE.UnsignedByteType)
  const k = 1 / (at.mToN * current.sideM)
  toField.makeScale(k, k, 1).multiply(new THREE.Matrix4().makeTranslation(-(at.ox + current.x0 * at.mToN), -(at.oy + current.y0 * at.mToN), 0))
}

export const waterField = (): WaterField | null => current

/** Where the map stands now: it follows its placement. */
export function placeWaterField(root: THREE.Object3D): void {
  if (current) FIELD_UNIFORMS.uFieldM.value.multiplyMatrices(toField, inverse.copy(root.matrixWorld).invert())
}

export const FIELD_VERTEX_PARS = 'uniform mat4 uFieldM;\nvarying vec2 vField;'
export const FIELD_VERTEX = 'vField = ( uFieldM * ( modelMatrix * vec4( transformed, 1.0 ) ) ).xy;'

/**
 * `fieldAt()` gives metres to the shore (positive in the water), sand and natural
 * bank from 0 to 1, and the shelter; `near` is 0 past the edge of the field, where
 * everything has to look like the map beyond it, and `inner` goes there gently.
 */
export const FIELD_FRAGMENT_PARS = /* glsl */ `
uniform sampler2D uField;
uniform sampler2D uFetch;
uniform float uFieldOn;
varying vec2 vField;
struct Shore { float d; float sand; float natural; float fetch; float near; float inner; };
Shore fieldAt() {
  vec2 e = min( vField, 1.0 - vField );
  float near = uFieldOn * smoothstep( 0.0, 0.05, min( e.x, e.y ) );
  vec4 f = texture2D( uField, vField );
  vec2 wide = texture2D( uFetch, vField ).rg;
  return Shore( f.r, f.g, f.b, wide.r, near, near * wide.g );
}`
