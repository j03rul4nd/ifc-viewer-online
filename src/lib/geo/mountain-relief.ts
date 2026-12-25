// ─── mountain-relief ──────────────────────────────────────────────────────────
// The light of the mountains, read from the fine relief and not from the mesh.
//
// A tile of far map is a grid of some hundred metres a cell: lit by its own triangles
// a mountain is a heap of facets. The relief it stands on has a sample every 14 m, so
// that is made into a picture (which way every spot faces, whether it is a ridge or a
// gully) and every ground material reads its light there. A second picture holds the
// shade the mountains throw on each other under the look's sun.
//
// The pictures are made in mountain-picture; this owns the uniforms. Without a fine
// relief (a city) they are one texel each and the materials keep their own normal.

import * as THREE from 'three'
import type { CoarseDem } from './coarse-dem'
import { castShade, type SunEnu } from './mountain-picture'

// ── What the ground materials read ────────────────────────────────────────────

const blank = (v: readonly [number, number, number, number]): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint8Array(v), 1, 1)
  t.needsUpdate = true
  return t
}
const FLAT = blank([128, 128, 128, 128]), LIT = blank([255, 255, 255, 255])

export const MOUNTAIN = {
  uMtnOn: { value: 0 },
  /** World → (u, v) in the picture. */
  uMtnAt: { value: new THREE.Matrix4() },
  uMtnRelief: { value: FLAT as THREE.Texture },
  uMtnShade: { value: LIT as THREE.Texture },
  /** East of the map in the scene: (x, z). */
  uMtnEast: { value: new THREE.Vector2(1, 0) },
}

/** GLSL: `vec4 mtnForm`, `vec3 mtnNormal( world, fallback )`, `float mtnSun( world )`. Safe to include twice. */
export const MOUNTAIN_PARS = /* glsl */ `
#ifndef MOUNTAIN_PARS
#define MOUNTAIN_PARS
uniform float uMtnOn;
uniform mat4 uMtnAt;
uniform sampler2D uMtnRelief;
uniform sampler2D uMtnShade;
uniform vec2 uMtnEast;
vec2 mtnUv( vec3 w ) { return ( uMtnAt * vec4( w, 1.0 ) ).xy; }
// 1 inside the picture, 0 past its edge, eased.
float mtnIn( vec2 uv ) { vec2 d = min( uv, 1.0 - uv ); return uMtnOn * smoothstep( 0.0, 0.02, min( d.x, d.y ) ); }
vec4 mtnForm( vec3 w ) { return texture2D( uMtnRelief, mtnUv( w ) ); }
// The normal in the scene. Where there is no picture, the one given.
vec3 mtnNormal( vec3 w, vec3 other ) {
	vec2 uv = mtnUv( w );
	float k = mtnIn( uv );
	vec2 en = texture2D( uMtnRelief, uv ).rg * 2.0 - 1.0;
	float up = sqrt( max( 0.05, 1.0 - dot( en, en ) ) );
	vec3 n = vec3( en.x * uMtnEast.x + en.y * uMtnEast.y, up, en.x * uMtnEast.y - en.y * uMtnEast.x );
	return normalize( mix( other, n, k ) );
}
// 1 in the sun, 0 in the shade of another mountain.
float mtnSun( vec3 w ) { vec2 uv = mtnUv( w ); return mix( 1.0, texture2D( uMtnShade, uv ).r, mtnIn( uv ) ); }
#endif
`

interface Shown { dem: CoarseDem; cellM: number }
let shown: Shown | null = null
let sun: SunEnu | null = null
let shadeKey = ''
const toUv = new THREE.Matrix4(), inverse = new THREE.Matrix4()

function drop(slot: { value: THREE.Texture }, keep: THREE.Texture): void {
  if (slot.value !== keep) slot.value.dispose()
  slot.value = keep
}

/** The relief on screen, or null when it goes. `metresToN`: normalized units per metre there. */
/** `?mountains=0`: the relief without its own light and without painted woods, to compare. */
export const MOUNTAINS_OFF = (() => { try { return new URLSearchParams(globalThis.location?.search ?? '').get('mountains') === '0' } catch { return false } })()

/** Is there a mountain relief on screen, whose woods the ground paints? */
export const mountainsShown = (): boolean => MOUNTAIN.uMtnOn.value > 0

export function showMountains(dem: CoarseDem | null, picture: Uint8Array | null, metresToN: number): void {
  if (!dem || !picture || MOUNTAINS_OFF) {
    if (!shown) return
    shown = null; shadeKey = ''
    drop(MOUNTAIN.uMtnRelief, FLAT); drop(MOUNTAIN.uMtnShade, LIT)
    MOUNTAIN.uMtnOn.value = 0
    return
  }
  if (shown?.dem === dem) return
  const cellN = 1 / (2 ** dem.zoom * 256)
  shown = { dem, cellM: cellN / metresToN }
  shadeKey = ''
  const t = new THREE.DataTexture(picture, dem.size, dem.size, THREE.RGBAFormat, THREE.UnsignedByteType)
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  drop(MOUNTAIN.uMtnRelief, FLAT)
  MOUNTAIN.uMtnRelief.value = t
  // Normalized (x east, y north) → u east, v south: the picture's first row is its north edge.
  const n = 2 ** dem.zoom, w = dem.size / 256 / n
  toUv.set(
    1 / w, 0, 0, (0.5 - dem.tileX0 / n) / w,
    0, -1 / w, 0, (0.5 - dem.tileY0 / n) / w,
    0, 0, 1, 0,
    0, 0, 0, 1,
  )
  MOUNTAIN.uMtnOn.value = 1
  shade()
}

/** The look's sun, as a direction in the scene with the map unturned: x east, y up, z south. */
export function aimMountains(toSun: { x: number; y: number; z: number }): void {
  sun = { e: toSun.x, n: -toSun.z, u: toSun.y }
  shade()
}

function shade(): void {
  if (!shown || !sun) return
  const key = `${sun.e.toFixed(2)},${sun.n.toFixed(2)},${sun.u.toFixed(2)}`
  if (key === shadeKey) return
  shadeKey = key
  const { dem, cellM } = shown
  // Half the samples are plenty for a shadow thrown a kilometre, and a quarter of the work.
  const k = dem.size > 1024 ? 2 : 1, size = dem.size / k
  let heights = dem.heights
  if (k > 1) {
    heights = new Float32Array(size * size)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const o = y * k * dem.size + x * k
      heights[y * size + x] = Math.max(dem.heights[o], dem.heights[o + 1], dem.heights[o + dem.size], dem.heights[o + dem.size + 1])
    }
  }
  const t = new THREE.DataTexture(castShade(heights, size, cellM * k, sun), size, size, THREE.RedFormat, THREE.UnsignedByteType)
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  drop(MOUNTAIN.uMtnShade, LIT)
  MOUNTAIN.uMtnShade.value = t
}

/** Keep the pictures where the ground is: the map's root may move and turn. */
export function placeMountains(rootToWorld: THREE.Matrix4): void {
  if (!shown) return
  inverse.copy(rootToWorld).invert()
  MOUNTAIN.uMtnAt.value.multiplyMatrices(toUv, inverse)
  const e = rootToWorld.elements, len = Math.hypot(e[0], e[2]) || 1
  MOUNTAIN.uMtnEast.value.set(e[0] / len, e[2] / len)
}
