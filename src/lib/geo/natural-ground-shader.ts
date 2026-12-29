// ─── Natural ground: the terrain drape's shader half ──────────────────────────
//
// See natural-ground.ts for the why. This file only rewires the drape material:
// a per-vertex `aNature` colour (altitude/slope belt, baked on the CPU) replaces
// the drape's EMPTY-LAND colour, and deepens its pale wood/grass tints, with two
// octaves of value noise in metres so open ground is never one flat tone.
//
// Composes with terrain-detail-layer: it wraps whatever onBeforeCompile is
// already there instead of replacing it.

import * as THREE from 'three'
import type { MapStyleId } from './basemap/map-styles'
import { getSceneMapStyle } from './basemap/map-styles'
import { OPEN_PARS, OPEN_UNIFORMS } from './city-openness'
import { surfaceTexture } from './surface-textures'
import { SUN_SHADE, SUN_SHADE_PARS } from './sun-cascade'
import { MOUNTAIN, MOUNTAIN_PARS } from './mountain-relief'
import { FOREST, FOREST_PARS, readyForest } from './forest-shader'
import { attachSkiGround } from '../ski/ski-ground-shader'

/** Styles whose empty land is "unknown ground" rather than a drawing sheet. */
const NATURAL_STYLES: ReadonlySet<MapStyleId> = new Set(['standard', 'light'])

export function natureEnabledFor(styleId: MapStyleId | null | undefined): boolean {
  return !!styleId && NATURAL_STYLES.has(styleId)
}

export interface NatureUniforms {
  uNatureOn: { value: number }
  uNatureBg: { value: THREE.Color }
  uNatureWood: { value: THREE.Color }
  uNatureGrass: { value: THREE.Color }
  uNaturePark: { value: THREE.Color }
  uNatureMetres: { value: number }
  /**
   * > 0 = also take any pale, near-neutral colour as empty land, up to this
   * chroma (sRGB, 0-1). The flat tiles mix a
   * hillshade raster into their paint, so their empty land is the background
   * colour times a shade, and an exact match misses most of it.
   */
  uNatureLoose: { value: number }
  /** 1 = a town: what nobody mapped is yards and worn earth, not meadow. */
  uTownGround: { value: number }
  /** What grows on open ground nobody mapped, x how much of it shows, y how dry it is (natural-ground, wildGround). */
  uWildGround: { value: THREE.Vector2 }
}

export function createNatureUniforms(metresPerUnit: number): NatureUniforms {
  return {
    uNatureOn: { value: 0 },
    uNatureBg: { value: new THREE.Color() },
    uNatureWood: { value: new THREE.Color() },
    uNatureGrass: { value: new THREE.Color() },
    uNaturePark: { value: new THREE.Color() },
    uNatureMetres: { value: metresPerUnit },
    uNatureLoose: { value: 0 },
    uTownGround: { value: 0 },
    uWildGround: { value: new THREE.Vector2(0, 0) },
  }
}

/**
 * The effect is on only when BOTH hold: the style draws empty land as unknown
 * ground, and the site is in the mountains. In a city, unmapped land is mostly
 * paved, and turning it to meadow would be a lie about Shanghai or Barcelona.
 */
const gates = new WeakMap<NatureUniforms, { style: boolean; montane: boolean }>()
function gate(u: NatureUniforms): { style: boolean; montane: boolean } {
  let g = gates.get(u)
  if (!g) { g = { style: false, montane: false }; gates.set(u, g) }
  return g
}

export function setNatureMontane(u: NatureUniforms, montane: boolean): void {
  const g = gate(u)
  g.montane = montane
  u.uNatureOn.value = g.style && g.montane ? 1 : 0
}

/** Point the uniforms at a style's palette, or switch the effect off. */
export function setNatureStyle(u: NatureUniforms, styleId: MapStyleId | null | undefined): void {
  const g = gate(u)
  g.style = natureEnabledFor(styleId)
  u.uNatureOn.value = g.style && g.montane ? 1 : 0
  if (!g.style) return
  const pal = getSceneMapStyle(styleId!).palette
  // THREE.Color.set takes sRGB hex and stores linear — the space the drape
  // texture is sampled in.
  u.uNatureBg.value.set(pal.background)
  u.uNatureWood.value.set(pal.wood)
  u.uNatureGrass.value.set(pal.grass)
  u.uNaturePark.value.set(pal.park)
}

/**
 * Where the noise is anchored, in normalized units, for a mesh at `nx, ny`:
 * its offset from a coarse 1/256 grid. Done on the CPU in doubles because a
 * normalized coordinate is ~0.5 and float32 has about 2 m of precision there —
 * the fine mottle would turn to blocks. Seams fall every ~150 km.
 */
export function natureOffset(nx: number, ny: number): THREE.Vector2 {
  return new THREE.Vector2(nx - Math.floor(nx * 256) / 256, ny - Math.floor(ny * 256) / 256)
}

/**
 * One light for every natural-ground material (T-364). The painted ground is
 * unlit (MeshBasic over a drape), which made the slopes a flat, plasticky green.
 * This adds a soft, wrapped key light from the look's own sun with a warm/cool
 * split: lit faces take the key colour, faces turned away the sky's cool fill.
 * `uNatureLit` stays 0 until geo-system aims it, so nothing changes elsewhere.
 */
export const NATURE_LIGHT = {
  uNatureLit: { value: 0 },
  uNatureSun: { value: new THREE.Vector3(0, 1, 0) },
  uNatureKey: { value: new THREE.Color(1, 1, 1) },
  uNatureCool: { value: new THREE.Color(1, 1, 1) },
}

/** Aim the ground light: world direction TO the sun, key and fill colours (sRGB hex). */
export function setNatureLight(dir: THREE.Vector3 | null, key?: string, cool?: string): void {
  if (!dir) { NATURE_LIGHT.uNatureLit.value = 0; return }
  NATURE_LIGHT.uNatureLit.value = 1
  NATURE_LIGHT.uNatureSun.value.copy(dir).normalize()
  if (key) NATURE_LIGHT.uNatureKey.value.set(key)
  if (cool) NATURE_LIGHT.uNatureCool.value.set(cool)
}

/** The grass and the scrub of the mapped meadows (surface-textures), made when wild ground is first drawn. */
const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1)
blank.needsUpdate = true
const WILD_PICTURES = { uWildGrass: { value: blank }, uWildScrub: { value: blank } }
export function wildPictures(): void {
  WILD_PICTURES.uWildGrass.value = surfaceTexture('grass')
  WILD_PICTURES.uWildScrub.value = surfaceTexture('shrub')
}

/** Already wired: a material is never wrapped twice. */
const ATTACHED = Symbol('nature')

export function attachNature(
  material: THREE.MeshBasicMaterial, u: NatureUniforms, offset = new THREE.Vector2(),
): void {
  const tagged = material as THREE.MeshBasicMaterial & { [ATTACHED]?: { value: THREE.Vector2 } }
  if (tagged[ATTACHED]) { tagged[ATTACHED].value.copy(offset); return }
  const uOffset = { value: offset.clone() }
  tagged[ATTACHED] = uOffset
  const prev = material.onBeforeCompile
  const prevKey = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer)
    readyForest()
    Object.assign(shader.uniforms, u, NATURE_LIGHT, SUN_SHADE, OPEN_UNIFORMS, WILD_PICTURES, MOUNTAIN, FOREST, { uNatureOffset: uOffset })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aNature;
varying vec3 vNature;
varying vec2 vNatureM;
varying vec3 vNatW;
uniform float uNatureMetres;
uniform vec2 uNatureOffset;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vNature = aNature;
vNatureM = ( position.xy + uNatureOffset ) * uNatureMetres;`)
      .replace('#include <project_vertex>', `vNatW = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
#include <project_vertex>`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vNature;
varying vec2 vNatureM;
varying vec3 vNatW;
${SUN_SHADE_PARS}
${MOUNTAIN_PARS}
${FOREST_PARS}
${OPEN_PARS}
uniform float uNatureLit;
uniform vec3 uNatureSun;
uniform vec3 uNatureKey;
uniform vec3 uNatureCool;
uniform float uNatureOn;
uniform vec3 uNatureBg;
uniform vec3 uNatureWood;
uniform vec3 uNatureGrass;
uniform vec3 uNaturePark;
uniform float uNatureLoose;
uniform float uTownGround;
uniform vec2 uWildGround;
uniform sampler2D uWildGrass;
uniform sampler2D uWildScrub;
float natHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float natNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( natHash( i ), natHash( i + vec2( 1, 0 ) ), f.x ),
	            mix( natHash( i + vec2( 0, 1 ) ), natHash( i + vec2( 1, 1 ) ), f.x ), f.y );
}
// A hash that a rounding does not turn over: with the other, compilers that sum the corners of a
// cell in another order drew its edges as steps.
float wildHash( vec2 p ) { vec3 h = fract( vec3( p.xyx ) * 0.1031 ); h += dot( h, h.yzx + 33.33 ); return fract( ( h.x + h.y ) * h.z ); }
float wildNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( wildHash( i ), wildHash( i + vec2( 1, 0 ) ), f.x ), mix( wildHash( i + vec2( 0, 1 ) ), wildHash( i + vec2( 1, 1 ) ), f.x ), f.y );
}
// Open ground outside a city: dry grass, green where water stays, earth where it is trodden or washed.
// Every scale goes before it is finer than a pixel.
vec3 wildGround( vec2 m, float dry, float mpp ) {
	float far = 1.0 - smoothstep( 2.0, 7.0, mpp ), mid = 1.0 - smoothstep( 0.5, 1.8, mpp );
	// Each scale turned against the last, or the squares of the noise line up into bricks.
	vec2 q = mat2( 0.80, 0.60, -0.60, 0.80 ) * m, r = mat2( 0.34, -0.94, 0.94, 0.34 ) * m;
	float swell = wildNoise( m / 83.0 + 3.7 ), field = wildNoise( q / 27.0 + 11.3 ), clump = wildNoise( r / 8.3 + 5.9 ) * 0.6 + wildNoise( q / 3.7 + 1.9 ) * 0.4;
	// The same grass and scrub as on a mapped meadow, from its own pictures.
	// Gone before their repeats show as a weave from the air.
	float tuft = mix( 0.5, texture2D( uWildScrub, q / 8.5 ).a, 1.0 - smoothstep( 0.16, 0.50, mpp ) );
	vec4 g1 = texture2D( uWildGrass, m / 2.4 ), g2 = texture2D( uWildScrub, r / 5.1 );
	float close = 1.0 - smoothstep( 0.05, 0.22, mpp ), blade = mix( 0.5, g1.a * 0.55 + g2.a * 0.45, close );
	// The map has no light of its own to rake over them: the side of each tuft that looks north is darker.
	float side = ( ( g1.g - 0.5 ) * 0.6 + ( g2.g - 0.5 ) ) * close;
	float wet = swell * 0.55 + field * 0.30 + mix( 0.5, clump, far ) * 0.15;
	vec3 straw = mix( vec3( 0.610, 0.492, 0.275 ), vec3( 0.500, 0.422, 0.240 ), clump );
	vec3 green = mix( vec3( 0.235, 0.290, 0.105 ), vec3( 0.300, 0.330, 0.140 ), field );
	vec3 earth = mix( vec3( 0.530, 0.375, 0.240 ), vec3( 0.610, 0.480, 0.340 ), clump );
	float lush = smoothstep( mix( 0.20, 0.42, dry ), mix( 0.62, 0.84, dry ), wet );
	vec3 c = mix( straw, green, lush );
	// Bare in patches of a few metres, more of them where it is dry.
	float bare = smoothstep( mix( 0.72, 0.54, dry ), 0.86, wildNoise( q / 11.0 + 8.8 ) * 0.62 + mix( 0.5, clump, far ) * 0.38 );
	c = mix( c, earth, bare * 0.8 );
	// Scrub in dark cushions, then the tussocks between them.
	// Their edge is broken by the tussocks, or they are spots on a hide.
	float bush = smoothstep( 0.55, 0.70, wildNoise( q / 2.9 + 4.4 ) * 0.42 + tuft * 0.22 + clump * 0.20 + field * 0.16 ) * ( 1.0 - bare );
	c = mix( c, vec3( 0.170, 0.185, 0.080 ), bush * 0.70 * mid );
	c *= 1.0 + ( field - 0.5 ) * 0.24 + ( swell - 0.5 ) * 0.16 + ( clump - 0.5 ) * 0.26 * far + ( tuft - 0.5 ) * 0.75 * ( 1.0 - 0.4 * bare ) + ( ( blade - 0.5 ) * 1.25 + side * 0.9 ) * ( 1.0 - 0.4 * bare );
	return c;
}
float natNear( vec3 a, vec3 b, float lo, float hi ) { return 1.0 - smoothstep( lo, hi, distance( a, b ) ); }`)
      // The sun's shadows on the map itself: they used to stop where the paving did.
      .replace('#include <opaque_fragment>', `vec3 natSun = sunShade( vNatW );
// Between walls the sky's share goes, and only that: what the sun reaches stays lit.
natSun -= ( uSunShade.g > 0.995 ? vec3( 0.25 ) : uSunShade ) * ( 1.0 - cityOpen( vNatW ).x );
outgoingLight *= natSun;
#include <opaque_fragment>`)
      .replace('#include <color_fragment>', `#ifdef USE_MAP
if ( uNatureOn > 0.5 ) {
	vec3 s = sampledDiffuseColor.rgb;
	vec2 natGx = dFdx( vNatureM ), natGy = dFdy( vNatureM );
	// Broad drifts (~60 m: drainage, grazing) and fine mottle (~9 m).
	float broad = natNoise( vNatureM / 60.0 ) * 0.65 + natNoise( vNatureM / 23.0 ) * 0.35;
	float fine = natNoise( vNatureM / 9.0 );
	vec3 base = vNature;
	// Drier, yellower drifts; lusher, deeper hollows. Saturation, not just value.
	base *= mix( vec3( 0.86, 0.91, 0.92 ), vec3( 1.10, 1.07, 0.90 ), broad );
	// A slower swell (~250 m): sunlit dry slopes against lusher, cooler swales,
	// so an open hillside reads as painted rather than flat-filled (T-364).
	float swell = natNoise( vNatureM / 250.0 + 3.7 );
	base *= mix( vec3( 0.88, 0.95, 0.90 ), vec3( 1.08, 1.04, 0.86 ), swell );
	base *= 0.95 + 0.08 * fine;
	// Empty land is either painted in the background colour (the terrain
	// drape) or left transparent for the underlay to show (the flat tiles).
	float isBg = max( natNear( s, uNatureBg, 0.012, 0.035 ), 1.0 - sampledDiffuseColor.a );
	if ( uNatureLoose > 0.0 ) {
		vec3 g = sqrt( max( s, vec3( 0.0 ) ) ); // ~sRGB, where the palette was chosen
		float chroma = max( g.r, max( g.g, g.b ) ) - min( g.r, min( g.g, g.b ) );
		float lum = dot( g, vec3( 0.2126, 0.7152, 0.0722 ) );
		float neutral = 1.0 - smoothstep( uNatureLoose, uNatureLoose * 1.3, chroma );
		// On the patch pure white is a road and is kept. The far tiles' roads
		// are a pixel wide, while their sunlit empty slopes reach white.
		float hi = uNatureLoose > 0.05 ? 2.0 : 0.985;
		float pale = smoothstep( 0.55, 0.65, lum ) * ( 1.0 - smoothstep( hi, hi + 0.013, lum ) );
		isBg = max( isBg, neutral * pale );
	}
	float isWood = natNear( s, uNatureWood, 0.02, 0.06 );
	float isGrass = max( natNear( s, uNatureGrass, 0.02, 0.06 ), natNear( s, uNaturePark, 0.02, 0.06 ) );
	// A wood without its trees drawn yet is a deep, cool understorey.
	// Gentle shifts, not cut-outs (T-364): the landcover polygons are drawn
	// with hard edges, so a strong contrast between them reads as pasted-on
	// patches. A wood's floor is a deeper, cooler note of the same ground.
	// Meadow patches (T-366): ~35 m blotches of lusher blue-green and sun-dried
	// gold over the open ground, so a meadow is painted, not one flat green.
	float patchN = natNoise( vNatureM / 35.0 + 11.3 );
	base *= mix( vec3( 0.90, 1.02, 0.94 ), vec3( 1.09, 1.03, 0.84 ), smoothstep( 0.3, 0.75, patchN ) );
	// Wildflower drifts: soft ~18 m sweeps tinted white, buttercup or violet,
	// visible from afar as colour, close up resolved into specks below.
	float drift = smoothstep( 0.62, 0.86, natNoise( vNatureM / 18.0 + 5.1 ) );
	float dpick = natNoise( vNatureM / 90.0 + 2.2 );
	vec3 dtint = dpick < 0.4 ? vec3( 1.08, 1.08, 1.02 ) : dpick < 0.7 ? vec3( 1.14, 1.08, 0.78 ) : vec3( 1.03, 0.95, 1.10 );
	vec3 open0 = base * mix( vec3( 1.0 ), dtint, drift * 0.8 );
	// Forest floor fades into the meadow (T-366): a mottled, lighter understorey
	// so the hard edge of the landcover polygon dissolves into brush and shade.
	float floorN = natNoise( vNatureM / 6.0 + 1.7 );
	vec3 wood = base * mix( vec3( 0.83, 0.90, 0.84 ), vec3( 0.96, 0.99, 0.94 ), floorN );
	vec3 grass = open0 * vec3( 0.99, 1.02, 0.97 );
	vec3 c = diffuseColor.rgb;
	c = mix( c, open0, isBg );
	c = mix( c, wood, isWood );
	c = mix( c, grass, isGrass );
	{
		// Wildflower specks and grass tufts on open ground, only where a pixel
		// is finer than ~0.4 m (close views): further out they would shimmer.
		float mpp = length( fwidth( vNatureM ) );
		float near = 1.0 - smoothstep( 0.12, 0.4, mpp );
		if ( near > 0.0 ) {
			float open = max( isBg, isGrass ) * ( 1.0 - isWood );
			vec2 cell = floor( vNatureM / 0.7 );
			float h = natHash( cell );
			float meadow = smoothstep( 0.45, 0.75, natNoise( vNatureM / 14.0 ) );
			vec2 fc = fract( vNatureM / 0.7 ) - 0.5;
			float dotm = 1.0 - smoothstep( 0.12, 0.22, length( fc ) );
			float flower = step( 0.9 - 0.14 * drift, h ) * max( meadow, drift ) * dotm;
			float pick = natHash( cell + 17.0 );
			vec3 bloom = pick < 0.45 ? vec3( 0.95, 0.93, 0.82 ) : pick < 0.75 ? vec3( 0.98, 0.80, 0.25 ) : vec3( 0.62, 0.50, 0.85 );
			// Tufts: darker, cooler strokes in a finer grid.
			float tuft = smoothstep( 0.55, 0.9, natNoise( vNatureM * vec2( 3.1, 0.9 ) ) ) * 0.12;
			c *= 1.0 - tuft * open * near;
			// Undergrowth: a scrubby, darker mottle along the wood's margin, so
			// the canopy stands in brush rather than on a mown lawn.
			float margin = isWood * ( 1.0 - isWood ) * 4.0 + isWood * 0.35;
			float scrub = smoothstep( 0.45, 0.8, natNoise( vNatureM / 1.6 ) ) * margin;
			c = mix( c, c * vec3( 0.62, 0.72, 0.55 ), clamp( scrub, 0.0, 1.0 ) * near * 0.8 );
			c = mix( c, bloom, flower * open * near );
		}
	}
	if ( uNatureLoose > 0.05 ) {
		// Far tiles: their tracks and paths are pure white hairlines that net
		// the whole mountainside. Paint them as worn earth instead.
		vec3 gw = sqrt( max( s, vec3( 0.0 ) ) );
		float lw = dot( gw, vec3( 0.2126, 0.7152, 0.0722 ) );
		float cw = max( gw.r, max( gw.g, gw.b ) ) - min( gw.r, min( gw.g, gw.b ) );
		float trail = smoothstep( 0.86, 0.95, lw ) * ( 1.0 - smoothstep( 0.05, 0.1, cw ) ) * ( 1.0 - isBg );
		c = mix( c, base * vec3( 1.18, 1.08, 0.86 ), trail * 0.8 );
	}
	if ( uNatureLit > 0.5 ) {
		// Wrapped (half-Lambert) key from the look's sun, toon-soft: the slope
		// facing the light warms and lifts, the far side cools into the sky's
		// fill. Never black, never a hard terminator.
		vec3 nn = normalize( cross( dFdx( vNatW ), dFdy( vNatW ) ) );
		if ( nn.y < 0.0 ) nn = -nn;
		nn = mtnNormal( vNatW, nn );
		float wrap = clamp( dot( nn, uNatureSun ) * 0.55 + 0.45, 0.0, 1.0 );
		wrap = mix( min( wrap, 0.3 ), wrap, mtnSun( vNatW ) );
		vec3 tone = mix( mix( vec3( 1.0 ), uNatureCool, 0.3 ), mix( vec3( 1.0 ), uNatureKey, 0.5 ), smoothstep( 0.2, 0.8, wrap ) );
		c *= tone * mix( mix( 0.80, 0.60, uMtnOn ), mix( 1.10, 1.17, uMtnOn ), wrap );
		if ( uMtnOn > 0.5 ) {
			// Ribs dry out and catch the light, gullies stay green and dark. Scree under
			// the crags, in the falls of the slope.
			vec4 form = ( mtnForm( vNatW ) - 0.502 ) * 2.0 * mtnIn( mtnUv( vNatW ) );
			c *= mix( vec3( 0.70, 0.80, 0.68 ), vec3( 1.20, 1.13, 1.04 ), clamp( 0.5 + 0.7 * form.b + 0.4 * form.a, 0.0, 1.0 ) );
			float scree = smoothstep( 0.86, 0.78, nn.y + ( natNoise( vNatureM / 26.0 ) - 0.5 ) * 0.10 ) * ( 1.0 - isWood ) * 0.34;
			c = mix( c, vec3( 0.40, 0.38, 0.345 ) * ( 0.55 + 0.75 * wrap ) * ( 0.86 + 0.28 * natNoise( vNatureM / 5.0 ) ), scree );
		}
		// Painted mountains (T-368): steep faces read as rock, not stretched
		// grass. Warm stone with soft horizontal strata, cooler where shaded;
		// a scree skirt blends in from ~35 degrees, bare rock past ~50.
		// Only high ground: lower down the steep faces are graded track cuts and
		// would band the meadow with grey strips (T-369).
		float steep = smoothstep( 0.78, 0.6, nn.y ) * 0.85 * max( uMtnOn, smoothstep( 600.0, 1000.0, vNatW.y ) );
		if ( steep > 0.0 ) {
			float strata = natNoise( vec2( vNatW.y / 3.5, natNoise( vNatureM / 40.0 ) * 3.0 ) );
			float grain = natNoise( vNatureM / 4.0 + 7.7 );
			vec3 rock = mix( vec3( 0.50, 0.46, 0.40 ), vec3( 0.72, 0.67, 0.58 ), strata * 0.7 + grain * 0.3 );
			rock *= mix( uNatureCool * 0.78, uNatureKey * 1.12, smoothstep( 0.15, 0.85, wrap ) );
			// Grass keeps clinging to ledges: patchy, not a hard cut.
			float ledge = smoothstep( 0.55, 0.8, natNoise( vNatureM / 12.0 + 3.3 ) ) * ( 1.0 - steep );
			c = mix( c, rock, steep * ( 1.0 - ledge ) * ( 1.0 - 0.6 * isWood ) );
		}
		// A mountain's woods as trees and not as a tint, where the ski ground does not paint them.
		if ( uMtnOn * uFirOn > 0.5 && uFirApart < 0.5 && isWood > 0.02 ) {
			vec3 eye = normalize( cameraPosition - vNatW );
			vec2 north = vec2( uMtnEast.y, -uMtnEast.x );
			float mpp = max( 1e-3, length( abs( natGx ) + abs( natGy ) ) * 0.71 );
			vec4 stand = firs( vNatureM, natGx, natGy, vec3( dot( eye.xz, uMtnEast ), dot( eye.xz, north ), eye.y ), vec3( dot( nn.xz, uMtnEast ), dot( nn.xz, north ), nn.y ),
				vec3( dot( uNatureSun.xz, uMtnEast ), dot( uNatureSun.xz, north ), uNatureSun.y ), mpp, isWood, 0.0, mix( 0.35, 1.0, mtnSun( vNatW ) ), 0.0 );
			c = mix( c, stand.rgb, stand.a );
		}
		// Aerial perspective: far ridges recede into a blue, lighter, less
		// saturated haze, so the valley stacks in layers of depth.
		float dist = distance( vNatW, cameraPosition );
		float air = ( 1.0 - exp( -max( dist - 350.0, 0.0 ) / 4200.0 ) ) * 0.6 * ( 1.0 - 0.6 * uFirApart );
		float gl = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
		c = mix( c, mix( vec3( gl ), c, 0.4 ), air );
		c = mix( c, vec3( 0.24, 0.36, 0.62 ), air * 0.8 );
	}
	diffuseColor.rgb = c;
	diffuseColor.a = max( diffuseColor.a, isBg );
} else if ( uTownGround > 0.5 || uWildGround.x > 0.0 ) {
	// The inside of a block, a yard, a school's ground: a mapped colour and
	// nothing else, which beside laid paving was a sheet of grey card. Trodden
	// earth and gravel at three scales, each gone before it is finer than a
	// pixel. Water, lawns and the painted roads keep their own colour.
	vec3 g = sqrt( max( sampledDiffuseColor.rgb, vec3( 0.0 ) ) );
	float chroma = max( g.r, max( g.g, g.b ) ) - min( g.r, min( g.g, g.b ) );
	float pale = smoothstep( 0.52, 0.62, g.g ) * ( 1.0 - smoothstep( 0.07, 0.11, chroma ) );
	if ( pale > 0.0 ) {
		float mpp = length( fwidth( vNatureM ) );
		float n = ( natNoise( vNatureM / 19.0 ) - 0.5 ) * 0.17 + ( natNoise( vNatureM / 5.3 + 7.1 ) - 0.5 ) * 0.15 * ( 1.0 - smoothstep( 1.2, 3.0, mpp ) );
		if ( mpp < 0.5 ) n += ( natNoise( vNatureM / 0.9 + 3.3 ) - 0.5 ) * 0.10 * ( 1.0 - smoothstep( 0.2, 0.5, mpp ) );
		if ( mpp < 0.045 ) n += ( natHash( floor( vNatureM / 0.045 ) ) - 0.5 ) * 0.22 * ( 1.0 - smoothstep( 0.015, 0.045, mpp ) );
		// Between the houses of an estate and past the last of them it is no yard but dry grass and earth.
		// What the map has as works or as an airfield is bluish, and keeps its ground.
		float wild = uWildGround.x > 0.0 ? uWildGround.x * ( 1.0 - smoothstep( 0.20, 0.62, cityBuilt( vNatW ) + ( wildNoise( vNatureM / 23.0 ) - 0.5 ) * 0.10 ) ) * ( 1.0 - smoothstep( 0.004, 0.016, g.b - g.g ) ) * ( 1.0 - smoothstep( 0.965, 0.988, min( g.r, g.b ) ) ) : 0.0;
		vec3 town = diffuseColor.rgb * mix( vec3( 1.0 ), mix( vec3( 0.99, 0.965, 0.92 ), vec3( 0.88, 0.89, 0.88 ), smoothstep( 0.35, 0.7, natNoise( vNatureM / 31.0 + 2.9 ) ) ) * ( 1.0 + n ), pale * uTownGround );
		diffuseColor.rgb = wild > 0.0 ? mix( town, wildGround( vNatureM, uWildGround.y, mpp ) * clamp( dot( g, vec3( 0.36 ) ), 0.82, 1.06 ), wild * pale ) : town;
	}
}
#endif
#include <color_fragment>`)
  }
  material.customProgramCacheKey = () => `${prevKey}+nature`
  material.needsUpdate = true
  // Winter ground and pistes, only while a ski area is loaded.
  attachSkiGround(material, { world: 'vNatW', before: 'outgoingLight *= natSun;', shadow: 'natSun', shaped: true })
}

/**
 * The flat map's own copy, for the far hills the coarse relief lifts the
 * basemap tiles onto (tile-displace). One set for every tile; the engine
 * points it at the current style and geo-system switches it on for montane
 * sites only.
 */
export const TILE_NATURE: NatureUniforms = createNatureUniforms(1)
// Far tiles also fade their landcover in at low zoom, a pale grey-green.
TILE_NATURE.uNatureLoose.value = 0.12
