// ─── Living points: THREE.Points that assemble, sweep, pulse and dissolve ─────
// A PointsMaterial patched through onBeforeCompile. The look is a pure function
// of the timeline (reveal 0–1, opacity 0–1) — `livingPointsAt` — so frames are
// deterministic and testable; the shader only mirrors that state per point.
//   assemble: points rise in from scattered noise below to their place
//   sweep:    a bright band travels bottom → top while the cloud assembles
//   pulse:    point size breathes during assembly, settles at 1
//   dissolve: on fade-out points drop out in random order (no global alpha)
//   grow:     "densify" — sprites swell so the sparse cloud reads as a surface
//   glow:     soft round sprites, a touch brighter in the centre
//   exposure: dark clouds (dusk, shade) are lifted so they read on screen

import * as THREE from 'three'
import { clamp01 } from './easing'
import type { Fadeable } from './tracks'

export interface LivingPointsState {
  /** 0 = fully scattered, 1 = every point in place. */
  assemble: number
  /** Fraction of points discarded (random order), 0..1. */
  dissolve: number
  /** Height of the colour band, 0 (bottom) .. 1 (top); < 0 or > 1 = off. */
  sweep: number
  /** Point size multiplier. */
  sizeMul: number
  /** Fraction of the cloud drawn (sparse → dense). */
  density: number
  /** Colour multiplier (opening lift), 1 = as authored. */
  lift: number
}

/** Reveal span over which the opening lift fades out. */
export const LIVING_OPEN_SPAN = 0.3
/** Extra point size at the very start of the reveal. */
export const LIVING_OPEN_SIZE = 0.6
/** Extra brightness at the very start of the reveal. */
export const LIVING_OPEN_LIFT = 1.2

const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k) }

/** Size multiplier at full "grow" (densified look). */
export const LIVING_GROW_MAX = 2

/** The whole effect at a timeline instant. reveal/opacity/grow come from the tracks. */
export function livingPointsAt(reveal: number, opacity = 1, grow = 0): LivingPointsState {
  const r = clamp01(reveal)
  const assemble = smooth(r / 0.8)
  // Band starts below the cloud and leaves above it as assembly completes.
  const sweep = r <= 0 || r >= 1 ? -1 : -0.15 + 1.3 * smooth((r - 0.1) / 0.85)
  const pulse = 0.35 * Math.sin(Math.PI * r) * (0.5 + 0.5 * Math.cos(r * Math.PI * 8))
  // Opening lift: the first, still scattered points read bright and a bit
  // bigger instead of faint specks; it settles before the cloud assembles.
  const open = r <= 0 || r >= 1 ? 0 : 1 - smooth(r / LIVING_OPEN_SPAN)
  return {
    assemble,
    dissolve: 1 - clamp01(opacity),
    sweep,
    sizeMul: (1 + pulse) * (1 + LIVING_OPEN_SIZE * open) * (1 + (LIVING_GROW_MAX - 1) * smooth(grow)),
    density: 0.25 + 0.75 * smooth(r),
    lift: 1 + LIVING_OPEN_LIFT * open,
  }
}

/** Neutral state: the cloud exactly as authored. */
export const LIVING_IDLE: LivingPointsState = { assemble: 1, dissolve: 0, sweep: -1, sizeMul: 1, density: 1, lift: 1 }

/** Median sRGB brightness the exposure lift aims for (0..1). */
export const LIVING_TARGET_BRIGHTNESS = 0.5
/** Largest linear-light gain the exposure lift applies. */
export const LIVING_MAX_GAIN = 5

/**
 * Linear-light gain that lifts a dark cloud's median brightness towards
 * LIVING_TARGET_BRIGHTNESS. `linear` holds linear RGB triplets (three's
 * vertex colours); bright clouds get 1 (never darkened). Samples ≤ 4096 points.
 */
export function exposureGainFor(linear: ArrayLike<number>): number {
  const n = Math.floor(linear.length / 3)
  if (n === 0) return 1
  const step = Math.max(1, Math.floor(n / 4096))
  const lum: number[] = []
  for (let i = 0; i < n; i += step) {
    const y = 0.2126 * linear[i * 3] + 0.7152 * linear[i * 3 + 1] + 0.0722 * linear[i * 3 + 2]
    lum.push(y)
  }
  lum.sort((a, b) => a - b)
  const medLin = lum[lum.length >> 1]
  if (!(medLin > 1e-4)) return LIVING_MAX_GAIN
  const medSrgb = medLin ** (1 / 2.2)
  if (medSrgb >= LIVING_TARGET_BRIGHTNESS) return 1
  return Math.min(LIVING_MAX_GAIN, (LIVING_TARGET_BRIGHTNESS / medSrgb) ** 2.2)
}

/** CPU mirror of the scatter offset length for a point with hash `h` (0..1). */
export function scatterDistance(h: number, assemble: number, radius: number): number {
  const k = 1 - clamp01(assemble)
  return radius * k * k * (0.4 + h)
}

const VERT_HEAD = /* glsl */ `
uniform float uLpAssemble; uniform float uLpScatter; uniform float uLpSizeMul;
uniform float uLpSweep; uniform float uLpSweepWidth; uniform float uLpYMin; uniform float uLpYMax;
varying float vLpRand; varying float vLpSweep;
float lpHash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3)) * 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
`
const VERT_BODY = /* glsl */ `
#include <begin_vertex>
float lpR = lpHash(position);
vec3 lpDir = vec3(lpHash(position + 1.7), lpHash(position + 3.1), lpHash(position + 5.3)) - 0.5;
// Mostly from below: the cloud rises into place (the reels' look), with some spread.
lpDir.y = -abs(lpDir.y) * 1.6 - 0.35;
lpDir = normalize(lpDir + vec3(1e-4));
float lpK = 1.0 - uLpAssemble;
transformed += lpDir * uLpScatter * lpK * lpK * (0.4 + lpR);
vLpRand = lpR;
float lpY = (modelMatrix * vec4(transformed, 1.0)).y;
float lpH = clamp((lpY - uLpYMin) / max(1e-4, uLpYMax - uLpYMin), 0.0, 1.0);
vLpSweep = 1.0 - smoothstep(0.0, uLpSweepWidth, abs(lpH - uLpSweep));
`
const FRAG_HEAD = /* glsl */ `
uniform float uLpDissolve; uniform vec3 uLpSweepColor; uniform float uLpGain; uniform float uLpLift;
varying float vLpRand; varying float vLpSweep;
`
const FRAG_BODY = /* glsl */ `
#include <color_fragment>
if (vLpRand < uLpDissolve) discard;
float lpD = length(gl_PointCoord - 0.5) * 2.0;
if (lpD > 1.0) discard;
diffuseColor.rgb *= uLpGain * uLpLift;
diffuseColor.rgb = mix(diffuseColor.rgb, uLpSweepColor, vLpSweep * 0.5);
diffuseColor.rgb *= 1.0 + 0.45 * (1.0 - lpD * lpD);
diffuseColor.a *= 1.0 - smoothstep(0.55, 1.0, lpD);
`

/** The patched shaders, for tests: every injection point must exist in three's chunk. */
export function patchPointsShaders(vertex: string, fragment: string): { vertex: string; fragment: string } {
  return {
    vertex: VERT_HEAD + vertex
      .replace('#include <begin_vertex>', VERT_BODY)
      .replace('gl_PointSize = size;', 'gl_PointSize = size * uLpSizeMul * (1.0 + 0.8 * vLpSweep);'),
    fragment: FRAG_HEAD + fragment.replace('#include <color_fragment>', FRAG_BODY),
  }
}

export interface LivingPointsOptions {
  /** World-space height range the sweep travels. */
  yMin: number
  yMax: number
  /** How far points start from home, world units. */
  scatter: number
  sweepColor?: THREE.ColorRepresentation
  /** Linear colour gain (exposure lift), default 1. */
  gain?: number
}

function makeUniforms() {
  return {
    uLpAssemble: { value: 1 }, uLpScatter: { value: 1 }, uLpSizeMul: { value: 1 },
    uLpSweep: { value: -1 }, uLpSweepWidth: { value: 0.08 }, uLpYMin: { value: 0 }, uLpYMax: { value: 1 },
    uLpDissolve: { value: 0 }, uLpGain: { value: 1 }, uLpLift: { value: 1 }, uLpSweepColor: { value: new THREE.Color(0xbff4ff) },
  }
}
type LpUniforms = ReturnType<typeof makeUniforms>
const UNIFORMS = new WeakMap<THREE.Material, LpUniforms>()
function setUniforms(u: LpUniforms, s: LivingPointsState): void {
  u.uLpAssemble.value = s.assemble
  u.uLpDissolve.value = s.dissolve
  u.uLpSweep.value = s.sweep
  u.uLpSizeMul.value = s.sizeMul
  u.uLpLift.value = s.lift
}

/** Patch a PointsMaterial. Returns `set(state)` and `uninstall()` (stock program back). */
export function installLivingPoints(mat: THREE.PointsMaterial, o: LivingPointsOptions): { set(s: LivingPointsState): void; uninstall(): void } {
  // One uniform set per material, reused across installs: three keeps the
  // compiled program per material + cache key and does NOT call onBeforeCompile
  // again on a re-install, so fresh uniform objects would never reach the GPU
  // (a second clip drew with the first clip's final, fully dissolved state).
  let u = UNIFORMS.get(mat)
  if (!u) { u = makeUniforms(); UNIFORMS.set(mat, u) }
  u.uLpScatter.value = o.scatter; u.uLpYMin.value = o.yMin; u.uLpYMax.value = o.yMax
  u.uLpSweepColor.value.set(o.sweepColor ?? 0xbff4ff)
  u.uLpGain.value = o.gain ?? 1
  setUniforms(u, LIVING_IDLE)
  const uu = u
  const prevCompile = mat.onBeforeCompile
  const prevKey = mat.customProgramCacheKey
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uu)
    const p = patchPointsShaders(shader.vertexShader, shader.fragmentShader)
    shader.vertexShader = p.vertex
    shader.fragmentShader = p.fragment
  }
  mat.customProgramCacheKey = () => 'living-points-v5'
  mat.needsUpdate = true
  return {
    set(s) { setUniforms(uu, s) },
    uninstall() {
      setUniforms(uu, LIVING_IDLE)
      uu.uLpGain.value = 1
      mat.onBeforeCompile = prevCompile
      mat.customProgramCacheKey = prevKey
      mat.needsUpdate = true
    },
  }
}

/**
 * A THREE.Points cloud (PointsMaterial) as a cinematic layer with the living
 * effect. The patch is installed on first use and removed on restore().
 */
/** Sparse SfM clouds read thin at 1080p: points draw this much bigger during a clip. */
export const LIVING_SIZE_BOOST = 2.2
/** Dense clouds already cover their surfaces: the boost tapers to this. */
export const LIVING_SIZE_BOOST_DENSE = 1.2
/** Clip boost for a cloud of `count` points, given the reference sparse count. */
export function livingSizeBoostFor(count: number, refCount: number): number {
  if (!(count > refCount)) return LIVING_SIZE_BOOST
  return Math.max(LIVING_SIZE_BOOST_DENSE, LIVING_SIZE_BOOST * Math.sqrt(refCount / count))
}

export interface LivingPointsFrame {
  /** How far points start from home, world units (default 35 % of the cloud's box diagonal). */
  scatter?: number
  /** World-space height range of the sweep (default the cloud's box). */
  yMin?: number
  yMax?: number
  /** Size multiplier during the clip (default LIVING_SIZE_BOOST). */
  sizeBoost?: number
}

/**
 * Pass `frame` for SfM clouds: their raw box includes far outliers, which
 * would throw the assembling points out of frame and squash the sweep.
 */
export function livingPointsFadeable(points: THREE.Points, frame: LivingPointsFrame = {}): Fadeable {
  const mat = points.material as THREE.PointsMaterial
  const geom = points.geometry
  const total = geom.getAttribute('position')?.count ?? 0
  let range = { start: geom.drawRange.start, count: geom.drawRange.count }
  let origVisible = points.visible
  let origSize = mat.size
  let fx: ReturnType<typeof installLivingPoints> | null = null
  let reveal = 1, opacity = 1, grow = 0
  let origBlend = { transparent: mat.transparent, depthWrite: mat.depthWrite }
  const ensure = () => {
    if (fx) return fx
    range = { start: geom.drawRange.start, count: geom.drawRange.count }
    origVisible = points.visible
    origSize = mat.size
    mat.size = origSize * (frame.sizeBoost ?? LIVING_SIZE_BOOST)
    origBlend = { transparent: mat.transparent, depthWrite: mat.depthWrite }
    // Soft sprite edges need blending; no depth writes so edges don't punch holes.
    mat.transparent = true; mat.depthWrite = false
    const box = new THREE.Box3().setFromObject(points)
    const size = box.isEmpty() ? 1 : box.getSize(new THREE.Vector3()).length()
    const col = geom.getAttribute('color')
    const gain = mat.vertexColors && col ? exposureGainFor(col.array as ArrayLike<number>) : 1
    fx = installLivingPoints(mat, { yMin: frame.yMin ?? box.min.y, yMax: frame.yMax ?? box.max.y, scatter: frame.scatter ?? size * 0.35, gain })
    return fx
  }
  const apply = () => {
    const f = ensure()
    const s = livingPointsAt(reveal, opacity, grow)
    f.set(s)
    geom.setDrawRange(0, Math.floor(total * s.density))
    points.visible = origVisible && opacity > 0.004
  }
  return {
    setOpacity(v) { opacity = clamp01(v); apply() },
    setRevealProgress(v) { reveal = clamp01(v); apply() },
    setGrow(v) { grow = clamp01(v); apply() },
    restore() {
      if (!fx) return
      fx.uninstall(); fx = null
      mat.size = origSize
      mat.transparent = origBlend.transparent; mat.depthWrite = origBlend.depthWrite; mat.needsUpdate = true
      reveal = 1; opacity = 1; grow = 0
      points.visible = origVisible
      geom.setDrawRange(range.start, range.count)
    },
  }
}
