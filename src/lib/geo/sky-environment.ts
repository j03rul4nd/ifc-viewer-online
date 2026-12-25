// ─── sky-environment ──────────────────────────────────────────────────────────
// A procedural sky, prefiltered into an environment map.
//
// WHY THIS EXISTS AT ALL. Physically based materials get roughly half their
// light from the environment: the sky is what a wet road reflects, what puts the
// sheen on water, and what fills the shadow side of everything. This scene had
// `scene.environment` unset, which means every PBR material was lit by direct
// lights alone — the classic "plastic in a black room" look. No amount of
// shader work on the surfaces themselves fixes that; the missing term is the
// environment, and it has to exist before PBR is worth switching on.
//
// WHY PROCEDURAL AND NOT AN HDRI. The usual answer is to ship a .hdr, which is
// megabytes of download, a licence to track and a fixed time of day. This one is
// computed in a few milliseconds from the sun the user already controls, so the
// sky agrees with the terrain hillshade and moves when they move the sliders.
// It is a Preetham-style gradient, not a full atmospheric scattering model —
// enough to light a scene convincingly, and honest about being an approximation.

import * as THREE from 'three'
import { createLogger } from '../logger'
import type { SkyPalette } from './map-look'
import { equirectDirection, sunDirection } from './atmosphere'

const log = createLogger('SkyEnvironment')

export interface SkyOptions {
  /** Bearing the sun comes FROM, degrees clockwise from north. */
  sunAzimuthDeg: number
  /** Sun height above the horizon, degrees. */
  sunAltitudeDeg: number
  /**
   * The light preset's sky (map-look.ts). Omitted → the clear-day defaults
   * below, which is what every caller got before looks existed.
   */
  palette?: SkyPalette
}

/**
 * Equirectangular resolution. Small on purpose: the PMREM blur that makes this
 * usable as an irradiance source throws away high frequencies anyway, and the
 * only sharp feature is the sun disc, which survives at this size.
 */
const WIDTH = 256
const HEIGHT = 128

/**
 * How much of the sky's own colour, and of its brightness, reaches a surface
 * as fill light. Set by eye on Plaça de Catalunya: enough blue left that a
 * shadow reads as outdoors, not enough to tint a terracotta roof. Tarmac is dark,
 * and in the shade it shows nothing but this: at 0.35 it was navy blue.
 */
const SKY_LIGHT_CHROMA = 0.1
const SKY_LIGHT_GAIN = 0.95

/** Zenith, horizon and ground tones for a clear day. */
const ZENITH = new THREE.Color(0.16, 0.30, 0.62)
const HORIZON = new THREE.Color(0.62, 0.72, 0.85)
const GROUND = new THREE.Color(0.16, 0.15, 0.14)
/** The sun's own colour, warmed as it drops toward the horizon. */
const SUN_HIGH = new THREE.Color(1.0, 0.96, 0.88)
const SUN_LOW = new THREE.Color(1.0, 0.62, 0.36)

/**
 * Build the equirectangular sky as float RGBA.
 *
 * Laid out in three's own equirectangular convention (`equirectDirection` in
 * atmosphere.ts: first row = nadir, last row = zenith), so the result can be
 * fed straight to PMREMGenerator without a flip — and so it is the same sky,
 * the same way up, as the dome drawn behind the scene.
 */
export function buildSkyTexture(opts: SkyOptions): THREE.DataTexture {
  const data = new Float32Array(WIDTH * HEIGHT * 4)

  const alt = (opts.sunAltitudeDeg * Math.PI) / 180
  // Same frame as everything else in the geo system: +x east, +y north, +z up,
  // then mapped into three's Y-up world where north is −Z.
  const s = sunDirection(opts.sunAzimuthDeg, opts.sunAltitudeDeg)
  const sun = new THREE.Vector3(s.x, s.y, s.z).normalize()

  const pal = opts.palette
  const zenith = pal ? new THREE.Color(pal.zenith) : ZENITH
  const horizon = pal ? new THREE.Color(pal.horizon) : HORIZON
  const ground = pal ? new THREE.Color(pal.ground) : GROUND
  const fill = pal?.intensity ?? 1

  // A low sun is redder and dimmer; a high one is near-white and strong.
  const lowness = 1 - Math.min(1, Math.max(0, opts.sunAltitudeDeg / 35))
  const sunColor = (pal ? new THREE.Color(pal.sunHigh) : SUN_HIGH.clone())
    .lerp(pal ? new THREE.Color(pal.sunLow) : SUN_LOW, lowness)
  const sunIntensity = 22 * (0.35 + 0.65 * Math.sin(Math.max(0.05, alt)))

  const dir = new THREE.Vector3()
  const colour = new THREE.Color()

  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      // The direction three will sample this texel FOR — not one derived here.
      // This loop used to run its rows from the zenith and its columns from
      // north, which is neither: a DataTexture's first row is the nadir. The
      // environment came out upside down and a quarter turn round, so roofs
      // and roads were lit by the ground colour and soffits by the sky.
      const d = equirectDirection(x, y, WIDTH, HEIGHT)
      dir.set(d.x, d.y, d.z)

      const up = dir.y
      if (up >= 0) {
        // Sky: zenith to horizon, with the horizon band compressed the way the
        // real one is — most of the gradient happens in the lowest 20°.
        const t = Math.pow(1 - up, 3)
        colour.copy(zenith).lerp(horizon, t)
        // Forward scattering: the sky brightens and warms around the sun.
        const cosGamma = Math.max(0, dir.dot(sun))
        colour.lerp(sunColor, Math.pow(cosGamma, 6) * 0.45 * (1 - up * 0.4))
        // AS A LIGHT, the sky is paler than it looks. What fills a shadow
        // outdoors is the whole hemisphere — blue sky, bright haze, and sunlight
        // bounced off everything — and the sum is close to white. Lighting with
        // the palette's own saturated zenith turned every roof and pavement
        // lilac the moment this map was the right way up.
        const lum = 0.2126 * colour.r + 0.7152 * colour.g + 0.0722 * colour.b
        colour.setRGB(
          (lum + (colour.r - lum) * SKY_LIGHT_CHROMA) * SKY_LIGHT_GAIN,
          (lum + (colour.g - lum) * SKY_LIGHT_CHROMA) * SKY_LIGHT_GAIN,
          (lum + (colour.b - lum) * SKY_LIGHT_CHROMA) * SKY_LIGHT_GAIN,
        )
      } else {
        // Below the horizon: the ground bounce. Dim, and tinted by nothing in
        // particular — this is the term that keeps undersides from going black.
        colour.copy(ground).lerp(horizon, Math.pow(1 + up, 8) * 0.5)
      }

      // The sun disc itself. Half a degree across in reality; widened here
      // because at 256 px a true-size disc lands between texels and flickers.
      const cosGamma = dir.dot(sun)
      const disc = Math.pow(Math.max(0, cosGamma), 2200)
      if (disc > 1e-4) {
        colour.r += sunColor.r * disc * sunIntensity
        colour.g += sunColor.g * disc * sunIntensity
        colour.b += sunColor.b * disc * sunIntensity
      }

      const o = (y * WIDTH + x) * 4
      data[o] = colour.r * fill
      data[o + 1] = colour.g * fill
      data[o + 2] = colour.b * fill
      data[o + 3] = 1
    }
  }

  const texture = new THREE.DataTexture(data, WIDTH, HEIGHT, THREE.RGBAFormat, THREE.FloatType)
  texture.mapping = THREE.EquirectangularReflectionMapping
  // Linear working space: this is radiance, not an sRGB image.
  texture.colorSpace = THREE.LinearSRGBColorSpace
  texture.needsUpdate = true
  return texture
}

/**
 * Prefilter the sky into an environment map ready for `scene.environment`.
 *
 * The caller owns the result and must dispose it. PMREM generation is the
 * expensive part (a few ms), which is why the sky is rebuilt only when the sun
 * actually moves rather than every frame. The generator itself is kept, one
 * per renderer, until `releaseSkyShaders`.
 *
 * Returns null when the renderer cannot prefilter — a stubbed renderer under
 * test, or a context that has been lost. Ambient light is an ENHANCEMENT, and
 * losing it must not take map mode down with it.
 */
export function buildSkyEnvironment(
  renderer: THREE.WebGLRenderer, opts: SkyOptions,
): THREE.Texture | null {
  const equirect = buildSkyTexture(opts)
  try {
    const target = stateFor(renderer).pmrem.fromEquirectangular(equirect)
    return target.texture
  } catch (e) {
    log.warn('sky environment unavailable; falling back to direct lights only', e)
    // A generator that failed half-way is not worth keeping.
    releaseSkyShaders(renderer)
    return null
  } finally {
    // The source is scaffolding: only the cube target's texture outlives this
    // call. The generator is kept (see "Shader warm-up" below).
    equirect.dispose()
  }
}

// ── Shader warm-up ────────────────────────────────────────────────────────────
//
// The first sky of a session used to cost most of a second of frozen page on
// the frame the map opened. Not the maths: the SHADERS. Two sets of programs
// were compiled and linked synchronously inside that one task, and again on
// every rebuild:
//
//   • the PMREM prefilter. A fresh PMREMGenerator per call, disposed after, so
//     its programs were deleted and relinked every time the sky was rebuilt;
//   • three's equirect→cube conversion of the sky dome (`scene.background`).
//     three builds and disposes that material per texture, so the program was
//     deleted and relinked for every new dome.
//
// Now one generator lives per renderer, and both sets are compiled ahead of
// time through `compileAsync` (KHR_parallel_shader_compile: the driver links
// off the main thread). A keeper material holds the conversion program alive,
// so three finds it in its program cache instead of relinking. The pixels do
// not change: the same shaders run on the same inputs.
//
// Where the extension is missing (some iPhone Safari builds) `compileAsync`
// still resolves, after a short timer; the link wait then lands on first use,
// as it always did. The warm-up never rejects and never waits beyond its
// timeout.

/**
 * three r184 `WebGLCubeRenderTarget.fromEquirectangularTexture`, verbatim. The
 * program cache is keyed by source, so a copy that drifts from three's only
 * costs a useless program, never a different picture.
 */
const CUBE_FROM_EQUIRECT_VERTEX = /* glsl */`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`
const CUBE_FROM_EQUIRECT_FRAGMENT = /* glsl */`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`

interface SkyShaders {
  pmrem: THREE.PMREMGenerator
  /** Materials whose programs must stay alive between rebuilds. */
  keepers: THREE.Material[]
  warm: Promise<void> | null
  ready: boolean
}

/** PMREMGenerator internals reached into here. Each one is checked first. */
interface PmremInternals {
  _setSize?: (cubeSize: number) => void
  _allocateTargets?: () => THREE.WebGLRenderTarget
  _compileMaterial?: (m: THREE.Material) => void
  _pingPongRenderTarget?: THREE.WebGLRenderTarget | null
  _ggxMaterial?: THREE.Material | null
  _equirectMaterial?: THREE.Material | null
}

const shaders = new WeakMap<THREE.WebGLRenderer, SkyShaders>()

/**
 * The renderer's one PMREMGenerator (three's own advice: a generator reuses its
 * programs and scratch target across calls).
 */
function stateFor(renderer: THREE.WebGLRenderer): SkyShaders {
  let s = shaders.get(renderer)
  if (!s) {
    s = { pmrem: new THREE.PMREMGenerator(renderer), keepers: [], warm: null, ready: false }
    shaders.set(renderer, s)
  }
  return s
}

function canWarm(renderer: THREE.WebGLRenderer | null | undefined): renderer is THREE.WebGLRenderer {
  return typeof (renderer as { compileAsync?: unknown } | null | undefined)?.compileAsync === 'function'
}

/**
 * True when a sky can be built without compiling on the spot: the warm-up has
 * finished (or timed out), or this renderer cannot warm up at all (a stub under
 * test), in which case waiting would gain nothing.
 */
export function isSkyWarm(renderer: THREE.WebGLRenderer | null | undefined): boolean {
  if (!canWarm(renderer)) return true
  return shaders.get(renderer)?.ready === true
}

/**
 * Compile the sky's shaders before the first sky. Idempotent per renderer;
 * never rejects; resolves after at most about `timeoutMs`.
 */
export function warmSkyShaders(renderer: THREE.WebGLRenderer, timeoutMs = 1500): Promise<void> {
  if (!canWarm(renderer)) return Promise.resolve()
  const s = stateFor(renderer)
  if (s.warm) return s.warm
  s.warm = (async () => {
    try {
      const meshes = collectSkyMaterials(s).map((m) => new THREE.Mesh(new THREE.BufferGeometry(), m))
      const scene = new THREE.Scene()
      for (const m of meshes) scene.add(m)
      // Program keys depend on the bound target (output colour space, tone
      // mapping): compile the way the sky's own passes draw, into a target.
      const target = (s.pmrem as unknown as PmremInternals)._pingPongRenderTarget ?? null
      const previous = renderer.getRenderTarget()
      let pending: Promise<unknown>
      try {
        renderer.setRenderTarget(target)
        pending = renderer.compileAsync(scene, new THREE.OrthographicCamera())
      } finally {
        renderer.setRenderTarget(previous)
      }
      await Promise.race([pending, new Promise((r) => setTimeout(r, timeoutMs))])
      for (const m of meshes) m.geometry.dispose()
    } catch (e) {
      // The first sky compiles on the spot instead, as it always did.
      log.warn('sky shader warm-up skipped', e)
    } finally {
      s.ready = true
    }
  })()
  return s.warm
}

/** Build (without compiling) every material the sky will draw with. */
function collectSkyMaterials(s: SkyShaders): THREE.Material[] {
  const out: THREE.Material[] = []
  const p = s.pmrem as unknown as PmremInternals
  if (typeof p._setSize === 'function' && typeof p._allocateTargets === 'function'
      && typeof p._compileMaterial === 'function') {
    // The size `fromEquirectangular` picks for this sky (width / 4), so the GGX
    // material's defines — and with them its program — match.
    p._setSize(WIDTH / 4)
    p._allocateTargets().dispose()
    // `compileEquirectangularShader` builds the material AND compiles it on the
    // spot; keep the first half and leave the second to compileAsync.
    const compileMaterial = p._compileMaterial
    p._compileMaterial = () => {}
    try { s.pmrem.compileEquirectangularShader() } finally { p._compileMaterial = compileMaterial }
    if (p._equirectMaterial) out.push(p._equirectMaterial)
    if (p._ggxMaterial) out.push(p._ggxMaterial)
  }
  if (s.keepers.length === 0) {
    s.keepers.push(new THREE.ShaderMaterial({
      name: 'CubemapFromEquirect',
      uniforms: { tEquirect: { value: null } },
      vertexShader: CUBE_FROM_EQUIRECT_VERTEX,
      fragmentShader: CUBE_FROM_EQUIRECT_FRAGMENT,
      side: THREE.BackSide,
      blending: THREE.NoBlending,
    }))
  }
  out.push(...s.keepers)
  return out
}

/** Free the generator and the kept programs. The next sky warms up again. */
export function releaseSkyShaders(renderer: THREE.WebGLRenderer | null | undefined): void {
  if (!renderer) return
  const s = shaders.get(renderer)
  if (!s) return
  shaders.delete(renderer)
  try { s.pmrem.dispose() } catch { /* the context is already gone */ }
  for (const m of s.keepers) m.dispose()
}
