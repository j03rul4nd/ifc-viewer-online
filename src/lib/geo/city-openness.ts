// ─── city openness ────────────────────────────────────────────────────────────
// How much sky each place of the district sees.
//
// A shaded street, a courtyard and an open square were filled with the same light,
// so everything out of the sun was one flat grey: the eye reads the depth of a city
// from how the light dies between its walls. Screen-space occlusion would be a pass
// over the whole picture on every frame. This is worked out once, from the outlines
// and heights already loaded, into one small picture the materials look up.
//
// For every texel, the horizon is looked for in a few directions over a grid of
// heights; what is left above it, weighed as light falls on a level surface, is the
// share of sky. The ground and the roofs are kept apart, each spread under the edge
// of the other, or the brightness of a roof would leak into the alley beside it.
//
// The heights are as good as the map's: guessed ones give a guessed shade. Trees and
// bridges are not in it (tree-contact and the sun's own shadows have them).

import * as THREE from 'three'
import { cosLatScale, latLonToNormalized, WEB_MERCATOR_WORLD_M } from './geo-math'
import type { BuildingLike } from './building-mesh'
import type { Steps } from './steps'

/** Half the side of the square, metres: the district and its rim. */
export const OPEN_HALF_M = 760
/** Side of the picture, texels: a little over two metres each. */
export const OPEN_TEXELS = 704
/** Where the horizon is looked for, metres. */
const REACH_M = [2.6, 6, 11, 19, 32, 52]
const DIRECTIONS = 12
/** What a closed place still gets back from the walls round it. */
const BOUNCE = 0.22

export interface Openness {
  texels: number
  sideM: number
  /** Ground, then roof, 0–255 per texel. */
  data: Uint8Array
  origin: { nx: number; ny: number }
  mToN: number
}

/** Highest thing in every texel, metres over the ground. */
function* heightGrid(buildings: ReadonlyArray<BuildingLike>, lat: number, lon: number, n: number): Steps<Float32Array> {
  const h = new Float32Array(n * n), mToN = 1 / (WEB_MERCATOR_WORLD_M * cosLatScale(lat)), o = latLonToNormalized(lat, lon)
  const s = (OPEN_HALF_M * 2) / n
  const at = (p: { lat: number; lon: number }): { x: number; y: number } => {
    const q = latLonToNormalized(p.lat, p.lon)
    return { x: ((q.nx - o.nx) / mToN + OPEN_HALF_M) / s, y: ((q.ny - o.ny) / mToN + OPEN_HALF_M) / s }
  }
  for (const [i, b] of buildings.entries()) {
    if (i % 128 === 0) yield
    // What stands in the air lets the light in under it.
    if (b.style?.openCanopy || b.height.minHeightM > 3 || b.ring.length < 3 || !(b.height.heightM > 0)) continue
    const rings = [b.ring, ...(b.holes ?? [])].map((r) => r.map(at))
    let y0 = Infinity, y1 = -Infinity
    for (const p of rings[0]) { if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y }
    for (let j = Math.max(0, Math.floor(y0)); j <= Math.min(n - 1, Math.ceil(y1)); j++) {
      const y = j + 0.5, xs: number[] = []
      for (const r of rings) for (let a = 0, c = r.length - 1; a < r.length; c = a++) {
        if ((r[a].y > y) !== (r[c].y > y)) xs.push(r[a].x + ((y - r[a].y) * (r[c].x - r[a].x)) / (r[c].y - r[a].y))
      }
      xs.sort((p, q) => p - q)
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const from = Math.max(0, Math.ceil(xs[k] - 0.5)), to = Math.min(n - 1, Math.floor(xs[k + 1] - 0.5))
        for (let q = from; q <= to; q++) if (h[j * n + q] < b.height.heightM) h[j * n + q] = b.height.heightM
      }
    }
  }
  return h
}

/** The picture, or null where nothing stands. */
export function* opennessSteps(
  buildings: ReadonlyArray<BuildingLike>, at: { lat: number; lon: number }, texels = OPEN_TEXELS,
): Steps<Openness | null> {
  const n = texels, s = (OPEN_HALF_M * 2) / n
  const h = yield* heightGrid(buildings, at.lat, at.lon, n)
  const data = new Uint8Array(n * n * 2).fill(255)
  const dirs = Array.from({ length: DIRECTIONS }, (_, d) => {
    const a = ((d + 0.5) / DIRECTIONS) * Math.PI * 2
    return REACH_M.map((r) => ({ i: Math.round((Math.cos(a) * r) / s), j: Math.round((Math.sin(a) * r) / s), k: 1 / r }))
  })
  let any = false
  // How far either side of a wall the other's value has to be there for the filter.
  const rim = 2
  const known = new Uint8Array(n * n)
  for (let j = 0; j < n; j++) {
    if (j % 8 === 0) yield
    for (let i = 0; i < n; i++) {
      const own = h[j * n + i]
      let sky = 0
      for (const dir of dirs) {
        let t = 0
        for (const p of dir) {
          const x = i + p.i, y = j + p.j
          if (x < 0 || y < 0 || x >= n || y >= n) break
          const up = (h[y * n + x] - own) * p.k
          if (up > t) t = up
        }
        // Level ground weighs the sky by the sine: cos² of the horizon is left.
        sky += 1 / (1 + t * t)
      }
      if (own > 0) any = true
      known[j * n + i] = own > 0 ? 2 : 1
      const open = sky / DIRECTIONS
      data[(j * n + i) * 2 + (own > 0 ? 1 : 0)] = Math.round(255 * (open + (1 - open) * BOUNCE))
    }
  }
  if (!any) return null
  // Each side spread under the other's edge, nearest first.
  for (let round = 0; round < rim; round++) {
    yield
    const was = known.slice()
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const k = j * n + i
      if (was[k] === 3) continue
      const want = was[k] === 1 ? 2 : 1, c = want - 1
      let sum = 0, m = 0
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        const q = k + v * n + u
        if (was[q] & want) { sum += data[q * 2 + c]; m++ }
      }
      if (m) { data[k * 2 + c] = sum / m; known[k] = 3 }
    }
  }
  const o = latLonToNormalized(at.lat, at.lon)
  return { texels: n, sideM: OPEN_HALF_M * 2, data, origin: { nx: o.nx, ny: o.ny }, mToN: 1 / (WEB_MERCATOR_WORLD_M * cosLatScale(at.lat)) }
}

/** Share of sky at a point in metres east and north of the centre. */
export function opennessAt(o: Openness, x: number, y: number, roof = false): number {
  const s = o.sideM / o.texels, i = Math.floor((x + o.sideM / 2) / s), j = Math.floor((y + o.sideM / 2) / s)
  return i < 0 || j < 0 || i >= o.texels || j >= o.texels ? 1 : o.data[(j * o.texels + i) * 2 + (roof ? 1 : 0)] / 255
}

// ── What the materials share ──────────────────────────────────────────────────

const none = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
none.needsUpdate = true

/** One city on screen, one picture of it. */
export const OPEN_UNIFORMS = {
  uOpen: { value: none as THREE.Texture },
  uOpenOn: { value: 0 },
  uOpenM: { value: new THREE.Matrix4() },
}
const toPicture = new THREE.Matrix4(), inverse = new THREE.Matrix4()

/** `?openness=0` turns it off, to compare or to rule it out. */
export function opennessWanted(search = typeof window === 'undefined' ? '' : window.location.search): boolean {
  try { return new URLSearchParams(search).get('openness') !== '0' } catch { return true }
}

export function setOpenness(o: Openness | null): void {
  if (OPEN_UNIFORMS.uOpen.value !== none) OPEN_UNIFORMS.uOpen.value.dispose()
  OPEN_UNIFORMS.uOpen.value = none
  OPEN_UNIFORMS.uOpenOn.value = o ? 1 : 0
  if (!o) return
  const t = new THREE.DataTexture(o.data, o.texels, o.texels, THREE.RGFormat, THREE.UnsignedByteType)
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  OPEN_UNIFORMS.uOpen.value = t
  const k = 1 / (o.mToN * o.sideM)
  toPicture.makeTranslation(0.5, 0.5, 0)
    .multiply(new THREE.Matrix4().makeScale(k, k, 1))
    .multiply(new THREE.Matrix4().makeTranslation(-o.origin.nx, -o.origin.ny, 0))
}

/** Where the map stands now: the picture follows its placement. */
export function placeOpenness(root: THREE.Object3D): void {
  if (OPEN_UNIFORMS.uOpenOn.value) OPEN_UNIFORMS.uOpenM.value.multiplyMatrices(toPicture, inverse.copy(root.matrixWorld).invert())
}

/**
 * `cityOpen(where)` in world coordinates: the share of sky over the ground there
 * (`.x`) and over the roof there (`.y`). 1 outside the picture, and off it.
 */
export const OPEN_PARS = /* glsl */ `
uniform sampler2D uOpen;
uniform float uOpenOn;
uniform mat4 uOpenM;
vec2 cityOpen( vec3 where ) {
	if ( uOpenOn < 0.5 ) return vec2( 1.0 );
	vec2 uv = ( uOpenM * vec4( where, 1.0 ) ).xy;
	vec2 e = min( uv, 1.0 - uv );
	return mix( vec2( 1.0 ), texture2D( uOpen, uv ).rg, smoothstep( 0.0, 0.06, min( e.x, e.y ) ) );
}
`
