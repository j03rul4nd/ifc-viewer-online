// ─── surface-shaders ──────────────────────────────────────────────────────────
// Procedural materials for the ground layers: grass, sand, rock, water — plus
// foliage and bark, so the trees standing on them are lit by the same sun.
//
// SPLIT BY SCALE. Coarse variation (8-30 m) is evaluated procedurally: those
// wavelengths cannot repeat inside one site and cannot alias, and they carry the
// information — mowing, wear, drift, bedding. Fine detail comes from a baked
// tileable map (surface-textures) sampled with hex-tiling, because that is where
// the cost and the aliasing were, and mipmaps solve both properly. No image
// files are downloaded: the map is baked at runtime from the same noise.
//
// THESE ARE REAL PBR MATERIALS. MeshStandardMaterial extended through
// onBeforeCompile, not a hand-written ShaderMaterial. Feeding procedural values
// into three's own shader keeps energy-conserving specular, image-based lighting
// from the sky environment, received shadows, fog and tone mapping — every one
// of which a hand-rolled material reimplements badly or not at all.
//
// COORDINATES — the one thing that must not be got wrong.
// Layer geometry lives in NORMALIZED web-mercator units under a geoRoot scaled
// by ~4e7. A vertex is a number like 0.5065432 with a metre worth about 4e-8 of
// it, which is barely above float32 resolution: noise sampled from `position`
// would come out in ~1.5 m blocks. Every material here reads its pattern from
// `aSurf` instead — planar METRES relative to the layer origin, computed in
// double precision on the CPU. Nothing procedural may use `position`.

import * as THREE from 'three'
import { WATER_SETTLES_M } from './map-water'
import { OPEN_PARS, OPEN_UNIFORMS } from './city-openness'
import { FIELD_UNIFORMS, FIELD_VERTEX, FIELD_VERTEX_PARS } from './water-field'
import { BEACH_GLSL, WATER_GLSL } from './water-shaders'
import { AGGREGATE_TILE_M, surfaceTexture, TILE_M, type TextureFamily } from './surface-textures'

/**
 * \`aRough\` values of what no \`surface=*\` names: see \`asphaltSurface\`. The
 * others are SURFACE_ROUGHNESS and ROAD_CLASS_ROUGHNESS.
 */
export const GROUND_CODE = { kerb: 0.35, border: 0.585, plain: 0.31 } as const

/** The surfaces we can draw procedurally. */
export type SurfaceKind = 'grass' | 'sand' | 'rock' | 'water' | 'asphalt'

export interface SurfaceSun {
  /** Bearing the light comes FROM, degrees clockwise from north. */
  azimuthDeg: number
  /** Height above the horizon, degrees. */
  altitudeDeg: number
}

export interface SurfaceMaterialOptions {
  /**
   * Kept for callers that still pass it, and ignored: these are PBR materials
   * now and their light comes from the scene and the sky environment. The type
   * survives because facade-shader is still self-lit and shares it.
   */
  sun?: SurfaceSun
  /** Base opacity for the layer; water modulates it with fresnel. */
  opacity?: number
}

/**
 * Sun direction in the LAYER's own planar frame: +x east, +y north, +z up.
 * Same convention as terrain-sampling's `sunVector`, deliberately — the relief
 * hillshade and these surfaces must be lit from the same place or the eye reads
 * two suns.
 */
export function sunDirectionLocal(sun: SurfaceSun): THREE.Vector3 {
  const az = (sun.azimuthDeg * Math.PI) / 180
  const alt = (sun.altitudeDeg * Math.PI) / 180
  const horizontal = Math.cos(alt)
  return new THREE.Vector3(
    horizontal * Math.sin(az),
    horizontal * Math.cos(az),
    Math.sin(alt),
  )
}

// ── Shared GLSL ────────────────────────────────────────────────────────────────

/**
 * Value noise, not gradient noise. It is cheaper, and for surface breakup at
 * these scales the difference is invisible; the lacunarity is nudged off 2.0 so
 * successive octaves cannot line up into a visible grid.
 */
const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y);
}

float fbm(vec2 p, int octaves) {
  float sum = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    if (i >= octaves) break;
    sum += amp * vnoise(p);
    p *= 2.07;
    amp *= 0.5;
  }
  return sum;
}

/**
 * A noise layer AND its gradient, sharing the centre sample: three evaluations
 * instead of four. Only water needs it now — the granular families take their
 * fine detail from a baked map instead.
 */
vec3 fbmAndGrad(vec2 p, float eps, int octaves) {
  float c = fbm(p, octaves);
  return vec3(
    c,
    (fbm(p + vec2(eps, 0.0), octaves) - c) / eps,
    (fbm(p + vec2(0.0, eps), octaves) - c) / eps
  );
}
`

/**
 * Hex-tiling: sampling a tileable map so it never visibly repeats.
 *
 * A seamless tile still repeats — at ground scale the eye picks the pattern out
 * within two or three tiles, and that is the single biggest tell that a surface
 * is textured rather than real. Mikkelsen's hex-tiling (Practical Real-Time
 * Hex-Tiling, JCGT 2022, after Heitz & Neyret) lays a triangular lattice over
 * the UVs, gives every hexagonal cell its own random offset into the map, and
 * blends the three cells nearest the fragment.
 *
 * Two details are what make it work rather than look like a smudge:
 *
 *   • textureGrad with EXPLICIT derivatives. The UV jumps between cells, and
 *     automatic mip selection reads that jump as an enormous gradient and picks
 *     the blurriest mip — the surface turns to fog exactly at the cell seams.
 *   • variance-preserving blending. Averaging three offset samples averages the
 *     contrast away too; rescaling around the map's mean puts it back.
 *
 * textureGrad is core in GLSL ES 3.00, which is what three compiles to on
 * WebGL2 — the only context this viewer runs in.
 */
const HEX_TILE_GLSL = /* glsl */ `
vec2 hexHash(vec2 p) {
  vec2 r = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(r) * 43758.5453);
}

void triangleGrid(vec2 uv, out vec3 w, out vec2 v1, out vec2 v2, out vec2 v3) {
  uv *= 3.4641016;                                  // 2 * sqrt(3)
  vec2 s = mat2(1.0, 0.0, -0.5773503, 1.1547005) * uv;
  vec2 base = floor(s);
  vec3 t = vec3(fract(s), 0.0);
  t.z = 1.0 - t.x - t.y;
  if (t.z > 0.0) {
    w = vec3(t.z, t.y, t.x);
    v1 = base;
    v2 = base + vec2(0.0, 1.0);
    v3 = base + vec2(1.0, 0.0);
  } else {
    w = vec3(-t.z, 1.0 - t.y, 1.0 - t.x);
    v1 = base + vec2(1.0, 1.0);
    v2 = base + vec2(1.0, 0.0);
    v3 = base + vec2(0.0, 1.0);
  }
}

vec4 hexSample(sampler2D map, vec2 uv) {
  vec2 dx = dFdx(uv);
  vec2 dy = dFdy(uv);

  // Once a pixel covers a good fraction of a tile, every hex cell resolves to
  // the same mip level and the same mean, so the three fetches all return the
  // same answer. Taking one instead is not an approximation — the mip pyramid
  // has already done the blending. It matters because the expensive frames are
  // exactly the distant ones, where the terrain fills the screen.
  //
  // The branch is safe here only because textureGrad carries its own explicit
  // derivatives; a plain texture() in non-uniform control flow would be
  // undefined. And the footprint varies smoothly across the screen, so the
  // branch stays coherent within a wavefront.
  if (max(length(dx), length(dy)) > 0.28) return textureGrad(map, uv, dx, dy);

  vec3 w;
  vec2 v1, v2, v3;
  triangleGrid(uv, w, v1, v2, v3);
  vec4 c1 = textureGrad(map, uv + hexHash(v1), dx, dy);
  vec4 c2 = textureGrad(map, uv + hexHash(v2), dx, dy);
  vec4 c3 = textureGrad(map, uv + hexHash(v3), dx, dy);

  // Sharpen so one cell usually dominates; a soft blend is what smears detail.
  w = w * w * w;
  w /= (w.x + w.y + w.z);

  vec4 blended = w.x * c1 + w.y * c2 + w.z * c3;
  // Normal XY and albedo are centred on 0.5 by construction, so that is the
  // mean to rescale around. Roughness is left linear: restoring its variance
  // would push it outside [0,1] at cell centres.
  float gain = inversesqrt(dot(w, w));
  vec4 centre = vec4(0.5, 0.5, blended.b, 0.5);
  return (blended - centre) * gain + centre;
}
`

// ── The surfaces themselves ────────────────────────────────────────────────────

/**
 * Three material families, as plain functions of a planar position in METRES.
 *
 * Each is split by SCALE, and the split is the whole design:
 *
 *   • COARSE (8–30 m) stays procedural. Wavelengths that long cannot repeat
 *     inside one site and cannot alias, and this is where the information lives
 *     — mowing, wear, drift, bedding. Two fbm calls.
 *   • FINE (under a few metres) comes from the baked detail map. This is where
 *     all the cost and all the aliasing used to be, and it is exactly what
 *     mipmaps and anisotropic filtering are for.
 *
 * They are functions rather than whole shaders because the terrain BLENDS them —
 * a mountainside is grass low down, rock on the crags and snow on top, and that
 * boundary has to be a gradient rather than a seam. The standalone layer
 * materials are thin wrappers around the same code, so a park and the hillside
 * behind it are literally the same grass.
 */
const SURFACE_FN_GLSL = /* glsl */ `
const float AGGREGATE_TILE = ${AGGREGATE_TILE_M.toFixed(2)};
struct Surface {
  vec3 albedo;
  vec2 grad;
  float roughness;
};

/** Unpack a detail sample into a slope and a roughness. */
vec2 detailSlope(vec4 d, float strength) {
  return (d.rg - 0.5) * -2.0 * strength;
}

/**
 * Lawn, meadow, forest floor. \`rough\` moves it from a mown pitch to heath and
 * scrub — it drives the grain SIZE, which is what actually distinguishes them.
 */
Surface grassSurface(sampler2D grassMap, sampler2D shrubMap, vec2 p, float rough, vec3 tone) {
  float meadow = fbm(p * 0.035, 3);          // 30 m — drainage, aspect, mowing
  float wear   = fbm(p * 0.13, 3);           // 8 m  — paths, bare patches

  // Dry grass is yellower and lighter. A small move — a park is still green.
  vec3 dry = tone * vec3(1.34, 1.18, 0.70);
  vec3 albedo = mix(tone, dry, smoothstep(0.38, 0.80, meadow) * 0.5);
  albedo *= 0.80 + 0.42 * wear;

  // OSM already says whether this is a mown pitch or a scrub hillside, and it
  // arrives as the rough parameter. They are not the same surface at any grain
  // size — one is dense and fine, the other lumpy with real gaps between bushes —
  // so they get different maps and are blended across the middle.
  float bushy = smoothstep(0.52, 0.84, rough);

  vec4 d = vec4(0.5, 0.5, 0.9, 0.5);
  vec2 slope = vec2(0.0);
  if (bushy < 0.996) {
    vec4 g = hexSample(grassMap, p / mix(1.5, 3.4, rough));
    d = mix(g, d, bushy);
    slope += detailSlope(g, mix(0.55, 0.85, rough)) * (1.0 - bushy);
  }
  if (bushy > 0.004) {
    // Bushes are bigger than tufts, so the same map is stretched further.
    vec4 b = hexSample(shrubMap, p / mix(3.0, 6.5, rough));
    d = mix(d, b, bushy);
    slope += detailSlope(b, 1.15) * bushy;
    // Where the ground between is dry earth and needles, the scrub stands on it in dark cushions.
    float arid = bushy * smoothstep(1.02, 1.12, tone.r / max(tone.g, 1e-3));
    float cushion = smoothstep(0.34, 0.52, fbm(p * 0.31 + 7.0, 3) * 0.75 + meadow * 0.25);
    albedo = mix(albedo, vec3(0.082, 0.112, 0.044) * (0.8 + 0.5 * wear), arid * cushion * 0.88);
    // Shade collects under a shrub canopy the way it never does in turf.
    albedo *= 1.0 - bushy * 0.22 * (1.0 - b.a);
  }

  albedo *= 1.0 + (d.a - 0.5) * mix(0.60, 0.92, bushy);
  return Surface(albedo, slope, d.b);
}

/**
 * Beach, dune, shingle, mud — and wind-packed snow, which behaves the same way:
 * a granular surface the wind carves into regular ripples.
 */
Surface sandSurface(sampler2D detail, vec2 p, float rough, vec3 tone) {
  float drift = fbm(p * 0.035, 3);           // 28 m — where it piles and scours

  vec3 albedo = tone * (0.90 + 0.24 * drift);
  vec4 d = hexSample(detail, p / mix(1.4, 5.0, rough));
  albedo *= 1.0 + (d.a - 0.5) * 0.44;
  // A low sun raking across the ripple crests is most of what sells sand, so
  // this family leans harder on its normal than the others.
  return Surface(albedo, detailSlope(d, mix(0.55, 1.0, rough)), d.b);
}

/** How much of a pixel a joint takes, filtered over the pixel's own reach along \`u\`. */
float seam(float u, float period, float width, float reach) {
  float d = abs(fract(u / period + 0.5) - 0.5) * period;
  float w = max(width, reach);
  float line = (1.0 - smoothstep(w * 0.5, w * 0.5 + reach * 0.75, d)) * width / w;
  return mix(line, width / period, smoothstep(0.28, 0.6, reach / period));
}

/**
 * Carriageway, pavement, kerb stone, gravel, ballast, bridge deck.
 *
 * The tone arrives per vertex and already says what the way is; \`rough\` says
 * what it is made of (SURFACE_ROUGHNESS, GROUND_CODE). Everything is laid at its
 * real size and read from ONE map at two scales: the aggregate, which is what is
 * seen at one's feet, and the weathering, which is what is left of a street from
 * a roof. Each line knows its own reach across AND along the view, so the joints
 * that run away from the eye stay sharp while those across it settle into the
 * mean: one reach for both made paving a grey blur ten metres off.
 */
Surface asphaltSurface(sampler2D detail, vec2 p, float rough, vec3 tone) {
  vec4 grain = texture2D(detail, p / AGGREGATE_TILE);
  float worn = texture2D(detail, mat2(0.80, 0.60, -0.60, 0.80) * p / 17.0).b - 0.5;
  vec2 reach = fwidth(p);

  // Slabs and setts (0.45 to 0.6, 0.71 to 0.73, 0.79 to 0.81), kerb stones (0.35).
  float slab = step(0.45, rough) * step(rough, 0.595);
  float sett = step(0.71, rough) * step(rough, 0.735) + step(0.79, rough) * step(rough, 0.81);
  float kerb = step(0.335, rough) * step(rough, 0.365);
  float laid = slab + sett + kerb;
  // What is neither laid nor tarmac is loose: coarser, and it stands prouder.
  float loose = (1.0 - laid) * step(0.6, rough);

  // From a roof whole streets are seen at once, and full stains would be clouds.
  float high = smoothstep(0.03, 0.25, max(reach.x, reach.y));
  vec3 albedo = tone * (1.0 + worn * (0.24 - 0.13 * laid - 0.12 * loose) * (1.0 - 0.6 * high));
  albedo *= 1.0 + (grain.a - 0.5) * (0.55 - 0.36 * laid);

  if (laid > 0.5) {
    // PAVING IS LAID, NOT POURED: slabs of 60 by 40 cm in a running bond, setts
    // of 20 by 14, kerb stones a metre long (their x runs along the kerb).
    vec2 size = kerb > 0.5 ? vec2(1.0, 50.0) : sett > 0.5 ? vec2(0.20, 0.14) : vec2(0.60, 0.40);
    // The border course of a square: bigger stones, laid square to each other.
    float border = step(0.575, rough) * slab;
    if (border > 0.5) size = vec2(0.90);
    float course = floor(p.y / size.y);
    vec2 q = vec2(p.x + (1.0 - max(border, kerb)) * mod(course, 2.0) * 0.5 * size.x, p.y);
    float width = sett > 0.5 ? 0.014 : 0.008;
    float joint = max(seam(q.x, size.x, width, reach.x), (1.0 - kerb) * seam(q.y, size.y, width, reach.y));
    vec2 id = vec2(floor(q.x / size.x), course);
    float stone = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453) - 0.5;
    float far = smoothstep(0.12, 0.5, max(reach.x / size.x, reach.y / size.y));
    albedo *= (1.0 + stone * 0.15 * (1.0 - far)) * (1.0 - 0.5 * joint);
    // From a roof the slabs are gone and a square was one flat card: the panels it was
    // laid in, six metres a side, each a shade of its own, and the drain between them.
    if (kerb < 0.5) {
      vec2 cell = floor(p / 6.0);
      float panel = fract(sin(dot(cell, vec2(41.3, 289.1))) * 43758.5453) - 0.5;
      float wide = smoothstep(0.5, 2.6, max(reach.x, reach.y));
      albedo *= (1.0 + 0.10 * panel * (1.0 - wide)) * (1.0 - 0.11 * max(seam(p.x, 6.0, 0.09, reach.x), seam(p.y, 6.0, 0.09, reach.y)));
    }
  } else if (rough < 0.29) {
    // Tarmac is mended: a trench here, a patch there, darker while it is new.
    vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p / vec2(7.5, 3.1), cell = floor(q);
    vec2 e = min(fract(q), 1.0 - fract(q)) * vec2(7.5, 3.1);
    float mend = step(0.90, fract(sin(dot(cell, vec2(91.7, 37.3))) * 43758.5453));
    albedo *= 1.0 - 0.13 * mend * smoothstep(0.35, 0.42 + max(reach.x, reach.y), min(e.x, e.y)) * (1.0 - high);
  }

  // Chippings are millimetres of relief; a strong normal here turned tarmac into
  // gravel, and a cut slab has next to none.
  return Surface(albedo, detailSlope(grain, 0.16 - 0.12 * laid + 0.25 * loose),
    clamp(0.90 - 0.06 * laid - worn * 0.10 - (grain.a - 0.5) * 0.10, 0.6, 1.0));
}

/** Bare rock, scree, glacier ice. */
Surface rockSurface(sampler2D detail, vec2 p, float rough, vec3 tone) {
  float bed = fbm(p * 0.03, 3);              // 33 m — the shape of the massif

  vec3 albedo = tone * (0.80 + 0.34 * bed);
  vec4 d = hexSample(detail, p / mix(1.2, 3.4, rough));
  albedo *= 1.0 + (d.a - 0.5) * 0.68;
  // Ice is smooth and keeps a highlight; scree is neither. The map's own
  // roughness is pulled toward the family's floor as \`rough\` drops.
  float roughness = mix(min(d.b, 0.35), d.b, clamp(rough * 1.6, 0.0, 1.0));
  return Surface(albedo, detailSlope(d, mix(0.45, 1.15, rough)), roughness);
}
`

// ── Injection into three's PBR shader ──────────────────────────────────────────

/**
 * Everything below extends MeshStandardMaterial through `onBeforeCompile`
 * rather than replacing it with a ShaderMaterial.
 *
 * This is the whole point of the PBR rewrite. A hand-written material has to
 * reimplement — badly — every one of: energy-conserving specular, image-based
 * lighting from the environment, shadow reception, light probes, fog and tone
 * mapping. Feeding procedural values INTO three's own shader keeps all of that
 * and costs only the few lines that say what the surface is made of.
 *
 * The three hooks used, in the order they appear in meshphysical_frag:
 *   map_fragment          → what colour the surface is
 *   roughnessmap_fragment → how rough it is
 *   normal_fragment_maps  → which way it faces, in the small
 * Everything after those is three's, untouched.
 */

/** Declarations shared by the vertex half of every surface material. */
function vertexInjection(water: boolean, shore: boolean): { head: string; body: string } {
  return {
    head: /* glsl */ `
      attribute vec2 aSurf;
      attribute float aRough;
      ${water ? 'attribute float aShore;' : ''}
      varying vec2 vSurf;
      varying float vRough;
      ${water ? 'varying float vShore;' : ''}
      ${shore ? FIELD_VERTEX_PARS : ''}
      varying vec3 vTanX;
      varying vec3 vTanY;
      ${water ? '' : 'varying vec3 vCityW;'}
    `,
    body: /* glsl */ `
      vSurf = aSurf;
      vRough = aRough;
      ${water ? 'vShore = aShore;' : ''}
      ${shore ? FIELD_VERTEX : ''}
      // The layer's own axes, in VIEW space — the frame the bump gradient is
      // expressed in, and the space three's \`normal\` already lives in.
      vTanX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
      vTanY = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
      ${water ? '' : 'vCityW = ( modelMatrix * vec4( position, 1.0 ) ).xyz;'}
    `,
  }
}

/** Patch a shader in place. Throws loudly if three moved a chunk we rely on. */
function replaceChunk(source: string, chunk: string, replacement: string): string {
  const token = `#include <${chunk}>`
  if (!source.includes(token)) {
    // Silent failure here would look like "the material just stopped working"
    // after a three upgrade, which is a miserable thing to debug.
    throw new Error(`surface-shaders: three no longer emits <${chunk}>`)
  }
  return source.replace(token, replacement)
}

// ── Street light ──────────────────────────────────────────────────────────────
//
// After dark a street is lit by its own lamps, not by the moon. Under the moon
// alone tarmac came out black and the city was windows floating over a hole.
// No lamp is placed: OSM maps few of them, so the light is even along the street.
// One uniform for every street, near and far, lit or plain; zero by day.

/**
 * Where a street's light gathers and where it thins: pools some twenty metres apart,
 * one on average, so the street is as bright as before. They stand for no lamp.
 */
const LAMP_POOLS_GLSL = /* glsl */ `
  float lampPools(vec2 p) {
    float sum = 0.0;
    vec2 q = p / 21.0;
    for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
      vec2 c = floor(q - 0.5) + vec2(float(i), float(j));
      vec2 at = c + 0.5 + 0.34 * (fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453) - 0.5);
      float d = length(q - at);
      sum += pow(max(0.0, 1.0 - d * 1.18), 1.6);
    }
    return 0.42 + 1.75 * sum;
  }
`
export const STREET_GLOW = { value: new THREE.Color(0, 0, 0) }
const LAMP = new THREE.Color()
/** Lamplight that does not depend on the surface: tarmac is not lost beside paving. */
const STREET_GLOW_GLSL = 'uStreetGlow * (0.23 + ALBEDO)'

/** `amount`: a look's window glow, 0 by day and 1 at night. Squared: lamps come on late. */
export function setStreetGlow(color: string, amount: number): void {
  // Paler than the windows: whole, the lamp's amber painted every street brown.
  const c = STREET_GLOW.value.set(color)
  const grey = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  c.lerp(LAMP.setRGB(grey, grey, grey), 0.55).multiplyScalar(0.11 * amount * amount)
}

/** The same light on a plain (simple detail) street. Call before it is first drawn. */
export function applyStreetGlow<M extends THREE.MeshBasicMaterial>(material: M): M {
  if (material.userData.streetGlow || !material.vertexColors) return material
  material.userData.streetGlow = true
  const prev = material.onBeforeCompile
  const prevKey = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer)
    shader.uniforms.uStreetGlow = STREET_GLOW
    shader.fragmentShader = replaceChunk(
      shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uStreetGlow;'),
      'opaque_fragment', `outgoingLight += ${STREET_GLOW_GLSL.replace('ALBEDO', 'vColor.rgb')};\n#include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `${prevKey}+street-glow`
  return material
}

// ── OSM ground layers ──────────────────────────────────────────────────────────

const SURFACE_FN: Record<Exclude<SurfaceKind, 'water'>, string> = {
  grass: 'grassSurface',
  sand: 'sandSurface',
  rock: 'rockSurface',
  asphalt: 'asphaltSurface',
}

/**
 * Default opacity per surface. All of them opaque, water included.
 *
 * WATER WAS 0.62 HERE, on the same reasoning the simple path used at 0.72: a
 * river shows what is under it. True of a river over a modelled bed, false of
 * everything this viewer draws — there is no bathymetry, so what showed through
 * was never depth. It was the basemap photograph, and over a harbour that
 * photograph has street names and road casings printed on it. Measured live on
 * Port Vell, "Ciutat Vella" and "Passeig de Colom" read straight across the
 * open water.
 *
 * For water this is the FLOOR, not the alpha: the shader mixes it up to 1.0
 * with fresnel and foam (see `normal_fragment_maps` below), so a value of 1
 * makes the surface opaque at every angle while leaving that machinery intact.
 * The reflection, which is what should make water read as water, is unaffected
 * — it comes from three's dielectric response to the sky environment, not from
 * seeing the ground through the surface.
 *
 * Note this is a SEPARATE constant from the simple path's, and that is how the
 * first attempt at this fix missed: `buildSimpleSurface` and
 * `buildDetailedSurface` build their materials independently, so a change to
 * one is invisible in the other — and `showcase`, which is what a client demo
 * runs, uses the detailed one.
 */
const DEFAULT_OPACITY: Record<SurfaceKind, number> = {
  grass: 1, sand: 1, rock: 1, water: 1, asphalt: 1,
}

/** Uniforms a caller may want to reach later, kept on `material.userData`. */
export interface SurfaceUniforms {
  uTime: { value: number }
  uOpacity: { value: number }
  uShallowColor: { value: THREE.Color }
  uFoamM: { value: number }
  uShallowM: { value: number }
  /** Water: what it settles into far off, and how (0 nothing, 1 that colour, 2 clear). */
  uMapWater: { value: THREE.Color }
  uMapWaterMode: { value: number }
  uMetresPerUnit: { value: number }
  /** Ground span of one baked tile, so shaders can rescale its slopes. */
  uTileM: { value: number }
}

function makeUniforms(opacity: number): SurfaceUniforms {
  return {
    uTime: { value: 0 },
    uOpacity: { value: opacity },
    uShallowColor: { value: new THREE.Color(0.20, 0.36, 0.34) },
    uFoamM: { value: 3.2 },
    uShallowM: { value: 22 },
    uMapWater: { value: new THREE.Color() },
    uMapWaterMode: { value: 0 },
    uMetresPerUnit: { value: 1 },
    uTileM: { value: TILE_M },
  }
}

/**
 * Build the material for one ground layer.
 *
 * `transparent` + `depthWrite: false` is NOT a styling choice — it is the
 * contract every ground layer in this scene obeys. They are coplanar with the
 * basemap and with each other, centimetres apart, and a depth buffer at city
 * scale cannot separate them; the render order is what makes the stack
 * deterministic instead of a flicker that changes with the camera.
 */
export function createSurfaceMaterial(
  kind: SurfaceKind, opts: SurfaceMaterialOptions,
): THREE.MeshStandardMaterial {
  const uniforms = makeUniforms(opts.opacity ?? DEFAULT_OPACITY[kind])
  const water = kind === 'water'
  // The two that meet at the shore read it from one picture (water-field).
  const shore = water || kind === 'sand'
  // Water is animated and cannot come from a static tile; the rest share the
  // three baked maps between every layer and the terrain.
  // Water's map is a wave field rather than a granular detail map, but it is
  // baked, tiled and mipmapped by exactly the same machinery.
  const detail = surfaceTexture(kind as TextureFamily)

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    metalness: 0,
    roughness: 1,
    // AND A DEPTH BIAS, because render order alone is not enough any more.
    //
    // The contract above resolves the ground layers against each OTHER and
    // against the flat basemap, neither of which writes depth. The 3D terrain
    // patch does, and it is opaque: a layer sitting five centimetres over it
    // has to pass a depth TEST that, at city scale, cannot tell five
    // centimetres from zero. Which surface wins then depends on the camera, so
    // the water and the map tile under it alternate as you orbit — and the same
    // for every park, beach and carriageway.
    //
    // polygonOffset biases in DEPTH-BUFFER units rather than metres, so it
    // holds at any distance, any zoom and any terrain exaggeration. A lift
    // measured in metres cannot: whatever value works close up is invisible
    // from the air, which is why the metre-scale lifts are kept for what they
    // were tuned for — separating the ground layers from one another — and this
    // is what separates all of them from the terrain.
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
  })
  if (water) {
    // Water is mostly a mirror, and its whole appearance is the sky in it. The
    // default environment weight leaves it looking like tinted glass; pushing
    // it up is what makes the reflection the dominant term it should be.
    material.envMapIntensity = 1.7
  }
  material.name = `surface-${kind}`
  material.userData.uniforms = uniforms
  material.userData.animated = shore
  // Without this, three reuses one compiled program for every material that
  // looks alike — and all four of these look alike to the cache key.
  material.customProgramCacheKey = () => `surface-${kind}`

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.uniforms.uDetail = { value: detail }
    if (!water) Object.assign(shader.uniforms, OPEN_UNIFORMS)
    if (kind === 'asphalt') shader.uniforms.uStreetGlow = STREET_GLOW
    if (shore) Object.assign(shader.uniforms, FIELD_UNIFORMS)
    // Greenery carries a second map: scrub and heath are bushes, not long grass.
    shader.uniforms.uShrub = { value: surfaceTexture(kind === 'grass' ? 'shrub' : 'grass') }
    const v = vertexInjection(water, shore)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${v.head}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${v.body}`)

    const declarations = /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uShallowColor;
      uniform float uFoamM;
      uniform float uShallowM;
      ${kind === 'asphalt' ? `uniform vec3 uStreetGlow;\n${LAMP_POOLS_GLSL}` : ''}
      ${water ? 'uniform vec3 uMapWater;\n      uniform float uMapWaterMode;' : ''}
      varying vec2 vSurf;
      varying float vRough;
      ${water ? 'varying float vShore;' : ''}
      varying vec3 vTanX;
      varying vec3 vTanY;
      uniform sampler2D uDetail;
      uniform sampler2D uShrub;
      ${NOISE_GLSL}
      ${water ? '' : HEX_TILE_GLSL}
      ${water ? '' : SURFACE_FN_GLSL}
      ${water ? '' : `varying vec3 vCityW;\n${OPEN_PARS}`}
      ${water ? WATER_GLSL : kind === 'sand' ? BEACH_GLSL : ''}
    `

    let f = shader.fragmentShader.replace('#include <common>', `#include <common>\n${declarations}`)

    if (water) {
      f = replaceChunk(f, 'map_fragment', /* glsl */ `
        Water w = waterSurface(
          uDetail, vSurf, uTime, vShore,
          #ifdef USE_COLOR
            vColor.rgb,
          #else
            vec3(0.052, 0.130, 0.160),
          #endif
          uShallowColor, uFoamM, uShallowM, clamp((vRough - 0.4) / 0.6, 0.0, 1.0));
        diffuseColor.rgb = w.albedo;
      `)
      // The tone has already been consumed as the deep-water colour; letting
      // three multiply it in again would square it.
      f = replaceChunk(f, 'color_fragment', '')
      f = replaceChunk(f, 'roughnessmap_fragment', 'float roughnessFactor = w.roughness;')
      f = replaceChunk(f, 'normal_fragment_maps', /* glsl */ `
        normal = normalize(normal - w.grad.x * vTanX - w.grad.y * vTanY);
        // Fresnel decides how SEE-THROUGH the water is. The reflection itself
        // is three's — a smooth dielectric against the sky environment — which
        // is exactly the term a hand-written water shader always gets wrong.
        float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 5.0);
        diffuseColor.a = mix(uOpacity, 1.0, max(fres, w.foam));
      `)
      // Waves bend the mirror, not the light coming back up out of the water: lit
      // by the wave normal, a low sun turned the river into a woven cloth.
      f = replaceChunk(f, 'lights_fragment_end', /* glsl */ `
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float onWaves = 1.0e-4, onLevel = 1.0e-4;
          #pragma unroll_loop_start
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
            onWaves += directionalLights[i].color.g * clamp(dot(normal, directionalLights[i].direction), 0.0, 1.0);
            onLevel += directionalLights[i].color.g * clamp(dot(nonPerturbedNormal, directionalLights[i].direction), 0.0, 1.0);
          }
          #pragma unroll_loop_end
          reflectedLight.directDiffuse *= clamp(mix(1.0, onLevel / onWaves, 0.75), 0.4, 2.5);
        #endif
      `)
      // Far off it is the map's own water (map-water): mixed in as light that
      // leaves the surface, so neither sun nor sky tints it away from the paint.
      f = replaceChunk(f, 'opaque_fragment', /* glsl */ `
        float settled = uMapWaterMode < 0.5 ? 0.0
          : smoothstep(${WATER_SETTLES_M[0].toFixed(1)}, ${WATER_SETTLES_M[1].toFixed(1)}, length(vViewPosition));
        if (uMapWaterMode > 1.5) diffuseColor.a *= 1.0 - settled;
        else {
          // The shore and its foam stay; and inside the field so does some of the sky.
          vec3 paint = mix(uMapWater * w.shade, vec3(min(1.0, 1.35 * dot(uMapWater, vec3(0.2126, 0.7152, 0.0722)))), w.foam * 0.85);
          // Looking down one sees into it, along it the sky: with the waves' own normal, so
          // their faces still show where the light no longer picks them out one by one.
          float along = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
          vec3 into = mix(vec3(1.0), mix(vec3(0.76, 0.86, 0.92), vec3(1.05), along), fieldAt().inner);
          paint *= into;
          #ifdef USE_COLOR
            // The moat keeps its green and the reservoir its depth (water-kind); at the rim of what
            // was fetched it is the map's own water again. A park lake of Shanghai (1.0) has a tone of its own.
            if (vRough < 0.95) paint *= mix(vec3(1.0), clamp(vColor.rgb / vec3(0.052, 0.130, 0.160), 0.45, 2.0), fieldAt().inner * (1.0 - w.foam));
          #endif
          #ifdef USE_FOG
            // Far off and low, water is the colour of the air over it.
            paint = mix(paint, fogColor * 0.92, 0.42 * along * fieldAt().inner);
          #endif
          // The same up close: lit by the whole sky a river was one pale sheet from the bridge.
          outgoingLight *= mix(into * w.shade, vec3(1.0), w.foam);
          // Never brighter than a pale sky: a spark that size is a whole wave face.
          vec3 lit = min(outgoingLight, paint * 2.2 + 0.05);
          outgoingLight = mix(outgoingLight, mix(paint, lit, 0.30 * fieldAt().near), settled);
        }
        #include <opaque_fragment>
      `)
    } else {
      f = replaceChunk(f, 'map_fragment', /* glsl */ `
        vec2 laidAt = vSurf;
        ${kind === 'asphalt' ? /* glsl */ `
        // A rail or the side of a slab stands up: read by the plan alone its grain ran down
        // it in streaks. There the height is the second axis. (Kerbs already carry their own.)
        vec3 across = cross(dFdx(vCityW), dFdy(vCityW));
        across /= max(length(across), 1e-9);
        if (abs(across.y) < 0.5 && (vRough < 0.335 || vRough > 0.365)) laidAt += across.xz * vCityW.y;` : ''}
        Surface surf = ${SURFACE_FN[kind]}(
          ${kind === 'grass' ? 'uDetail, uShrub,' : 'uDetail,'} laidAt, vRough,
          #ifdef USE_COLOR
            vColor.rgb
          #else
            vec3(0.5)
          #endif
        );
        ${kind === 'sand' ? 'beach(surf, vSurf, vRough, uTime);' : ''}
        diffuseColor.rgb = surf.albedo;
        diffuseColor.a = uOpacity;
      `)
      f = replaceChunk(f, 'color_fragment', '')
      // Roughness now comes off the baked map, per texel, so a crevice can be
      // rougher than the crest beside it.
      f = replaceChunk(f, 'roughnessmap_fragment',
        'float roughnessFactor = clamp(surf.roughness, 0.05, 1.0);')
      f = replaceChunk(f, 'normal_fragment_maps',
        'normal = normalize(normal - surf.grad.x * vTanX - surf.grad.y * vTanY);')
      // Between walls less of the sky is seen (city-openness). The sun is not touched.
      f = replaceChunk(f, 'aomap_fragment', /* glsl */ `
        #include <aomap_fragment>
        {
          float seen = cityOpen(vCityW).x;
          reflectedLight.indirectDiffuse *= seen;
          reflectedLight.indirectSpecular *= seen;
        }
      `)
      // On what faces up only: the underside of a deck has no lamp over it.
      if (kind === 'asphalt') f = replaceChunk(f, 'emissivemap_fragment', /* glsl */ `
        #include <emissivemap_fragment>
        // By day the lamps are off, and so is the sum of them.
        if (uStreetGlow.r > 0.0) totalEmissiveRadiance += ${STREET_GLOW_GLSL.replace('ALBEDO', 'surf.albedo')} * clamp(dot(normal, cross(vTanX, vTanY)), 0.0, 1.0) * lampPools(vCityW.xz);
      `)
    }

    shader.fragmentShader = f
  }

  return material
}

// ── Foliage and bark ───────────────────────────────────────────────────────────

export interface FoliageOptions extends SurfaceMaterialOptions {
  /** 0 = flat colour, 1 = full leaf clumping. Bark uses a low value. */
  clump?: number
  /** Base colour, multiplied by the per-instance colour. */
  tint?: THREE.Color
}

/**
 * Tree canopies, and trunks with the clumping turned down.
 *
 * The clumping noise runs in OBJECT space, so every tree gets its own pattern
 * instead of one field sliding across the whole forest. Under PBR the canopy
 * also picks up sky light from above and bounce from the ground below, which is
 * most of what used to be faked with a hand-rolled hemispheric term.
 */
export function createFoliageMaterial(opts: FoliageOptions): THREE.MeshStandardMaterial {
  const clump = opts.clump ?? 1
  const material = new THREE.MeshStandardMaterial({
    color: opts.tint ?? new THREE.Color(1, 1, 1),
    metalness: 0,
    // Leaves are matte, bark more so. Nothing in a tree is polished.
    roughness: 0.92,
  })
  material.name = 'surface-foliage'
  material.customProgramCacheKey = () => `foliage-${clump.toFixed(2)}`
  // Wind sway rides the map's clock (setSurfaceTime): `uniforms` + `animated`
  // are what the RAF looks for. Bark (low clump) stays still.
  const uniforms = makeUniforms(1)
  material.userData.uniforms = uniforms
  material.userData.animated = clump >= 0.5

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uClump = { value: clump }
    shader.uniforms.uTime = uniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vObj;
        uniform float uTime;
        uniform float uClump;`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vObj = position;
        #ifdef USE_INSTANCING
          // Painted-world breeze: the crown leans and breathes, more at the top,
          // each tree on its own phase (from where it stands) so a wood ripples
          // instead of marching in step. Object units = crown widths.
          vec2 seat = instanceMatrix[3].xy * 4.0e5;
          float ph = (fract(seat.x) + fract(seat.y * 1.31)) * 6.2832;
          float h = clamp(position.z, 0.0, 1.2);
          float gust = sin(uTime * 1.3 + ph) * 0.6 + sin(uTime * 2.9 + ph * 1.7) * 0.25;
          transformed.xy += vec2(0.8, 0.45) * gust * 0.045 * h * h * step(0.5, uClump);
        #endif`)

    shader.fragmentShader = replaceChunk(
      shader.fragmentShader.replace('#include <common>', /* glsl */ `
        #include <common>
        uniform float uClump;
        varying vec3 vObj;
        ${NOISE_GLSL}
      `),
      'map_fragment', /* glsl */ `
        // The canopy geometry is a unit blob, so these frequencies are in
        // "crown widths" rather than metres. Soft, painterly masses: few
        // octaves, wide contrast, no speckle.
        float masses = fbm(vObj.xy * 4.0 + vObj.z * 2.3, 2);
        float shade = 0.64 + 0.32 * masses;
        float up = clamp(vObj.z, 0.0, 1.0);
        // Sunlit tops warm toward yellow-green, the skirt cools toward teal:
        // the colour, not only the value, turns with the form.
        vec3 warm = vec3(1.10, 1.06, 0.78);
        vec3 cool = vec3(0.78, 0.92, 1.02);
        vec3 grade = mix(cool, warm, smoothstep(0.15, 0.95, up));
        diffuseColor.rgb *= mix(vec3(1.0), grade * shade, uClump);
      `,
    )
    // Soft rim: the crown's edge glows against the sky, the cue that turns a
    // green blob into a backlit tree.
    shader.fragmentShader = replaceChunk(shader.fragmentShader, 'emissivemap_fragment', /* glsl */ `
      #include <emissivemap_fragment>
      float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.92, 0.7) * rim * 0.55 * uClump;
    `)
  }

  return material
}

// ── Terrain ────────────────────────────────────────────────────────────────────

export interface TerrainMaterialOptions extends SurfaceMaterialOptions {
  /** Metres per unit of patch-local geometry — the pattern's only scale. */
  metresPerUnit: number
}

/**
 * The relief patch, drawn with the same three material families blended per
 * vertex: vegetation low down, rock on the crags, snow on top.
 *
 * Two things make it different from a layer material.
 *
 * 1. Patch geometry is a PlaneGeometry centred on zero and about 1e-4 units
 *    wide, so — unlike the OSM layers, whose vertices are absolute mercator
 *    coordinates near 0.5 — it can read metres straight off `position` without
 *    falling off the float32 cliff. No `aSurf` attribute needed.
 * 2. `aGround.w` carries the SKY-VIEW FACTOR baked per vertex on the CPU. That
 *    is a real ambient-occlusion term and it is the one thing a fragment cannot
 *    work out for itself — it needs the horizon in every direction. It is fed
 *    into the indirect light, which is exactly what gives a valley floor its
 *    depth once the directional part is handled by real lighting.
 */
export function createTerrainMaterial(opts: TerrainMaterialOptions): THREE.MeshStandardMaterial {
  const uniforms = makeUniforms(1)
  const maps = {
    uGrassMap: { value: surfaceTexture('grass') },
    uShrubMap: { value: surfaceTexture('shrub') },
    uRockMap: { value: surfaceTexture('rock') },
    uSandMap: { value: surfaceTexture('sand') },
  }
  uniforms.uMetresPerUnit.value = opts.metresPerUnit

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    // The patch edge fades out into the flat basemap tiles, and that fade lives
    // in the vertex alpha.
    transparent: true,
    metalness: 0,
    roughness: 1,
  })
  material.name = 'surface-terrain'
  material.userData.uniforms = uniforms
  material.customProgramCacheKey = () => 'surface-terrain'

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, maps)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        attribute vec4 aGround;
        uniform float uMetresPerUnit;
        varying vec4 vGround;
        varying vec2 vSurf;
        varying vec3 vTanX;
        varying vec3 vTanY;
      `)
      .replace('#include <begin_vertex>', /* glsl */ `
        #include <begin_vertex>
        vSurf = position.xy * uMetresPerUnit;
        vGround = aGround;
        vTanX = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
        vTanY = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
      `)

    let f = shader.fragmentShader.replace('#include <common>', /* glsl */ `
      #include <common>
      varying vec4 vGround;
      varying vec2 vSurf;
      varying vec3 vTanX;
      varying vec3 vTanY;
      uniform sampler2D uGrassMap;
      uniform sampler2D uShrubMap;
      uniform sampler2D uRockMap;
      uniform sampler2D uSandMap;
      ${NOISE_GLSL}
      ${HEX_TILE_GLSL}
      ${SURFACE_FN_GLSL}
    `)

    f = replaceChunk(f, 'map_fragment', /* glsl */ `
      float veg = vGround.x;
      float mineral = vGround.y;
      float snow = clamp(1.0 - veg - mineral, 0.0, 1.0);
      float beltRough = vGround.z;
      vec3 tone = vColor.rgb;

      vec3 groundAlbedo = vec3(0.0);
      vec2 groundGrad = vec2(0.0);
      float groundRough = 0.0;
      // Skipping a family whose weight is nil keeps the cost of three materials
      // near the cost of one: a wavefront inside a forest never evaluates the
      // rock or the snow branch, and the belts are large and coherent on screen.
      if (veg > 0.004) {
        Surface s = grassSurface(uGrassMap, uShrubMap, vSurf, beltRough, tone);
        groundAlbedo += s.albedo * veg;
        groundGrad += s.grad * veg;
        groundRough += s.roughness * veg;
      }
      if (mineral > 0.004) {
        Surface s = rockSurface(uRockMap, vSurf, beltRough, tone);
        groundAlbedo += s.albedo * mineral;
        groundGrad += s.grad * mineral;
        groundRough += s.roughness * mineral;
      }
      if (snow > 0.004) {
        // Wind-packed snow is a granular surface the wind carves into regular
        // ripples — sastrugi. That is the sand family, not the rock one.
        Surface s = sandSurface(uSandMap, vSurf, beltRough, tone);
        groundAlbedo += s.albedo * snow;
        groundGrad += s.grad * snow;
        groundRough += s.roughness * snow;
      }
      diffuseColor.rgb = groundAlbedo;
      diffuseColor.a = vColor.a;
    `)
    f = replaceChunk(f, 'color_fragment', '')
    f = replaceChunk(f, 'roughnessmap_fragment',
      'float roughnessFactor = clamp(groundRough, 0.05, 1.0);')
    f = replaceChunk(f, 'normal_fragment_maps',
      'normal = normalize(normal - groundGrad.x * vTanX - groundGrad.y * vTanY);')
    // The sky-view factor, applied where an AO map would be.
    f = replaceChunk(f, 'aomap_fragment', /* glsl */ `
      reflectedLight.indirectDiffuse *= vGround.w;
      reflectedLight.indirectSpecular *= vGround.w;
    `)

    shader.fragmentShader = f
  }

  return material
}

// ── Live updates ───────────────────────────────────────────────────────────────

/** Advance the animated materials (water) to an absolute time in seconds. */
export function setSurfaceTime(root: THREE.Object3D, seconds: number): void {
  forEachSurfaceMaterial(root, (m) => {
    if (m.userData.animated) (m.userData.uniforms as SurfaceUniforms).uTime.value = seconds
  })
}

/** True when anything under `root` needs a per-frame uniform update. */
export function hasAnimatedMaterial(root: THREE.Object3D): boolean {
  let found = false
  forEachSurfaceMaterial(root, (m) => { if (m.userData.animated) found = true })
  return found
}

function forEachSurfaceMaterial(
  root: THREE.Object3D, fn: (m: THREE.Material) => void,
): void {
  root.traverse((o) => {
    const mat = (o as THREE.Mesh).material
    for (const m of Array.isArray(mat) ? mat : [mat]) {
      if (m && m.userData && m.userData.uniforms) fn(m)
    }
  })
}
