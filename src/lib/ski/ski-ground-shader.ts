// ─── ski-ground-shader ────────────────────────────────────────────────────────
// Winter ground and pistes, painted by the ground's own material.
//
// Every unlit ground of the map (the relief patch, the lifted map tiles) and the
// Grandvalira drape call `attachSkiGround`. While no ski area is loaded the
// material is exactly what it was: the code is compiled in only when `showSkiGround`
// is given one, so a city pays nothing, not even a uniform.
//
// What it draws, in this order: snow by altitude, slope and aspect; rock on the
// steep faces; woods seen from above; then the pistes, from the distance field
// (piste-field), so they follow the relief to the pixel.
//
// ILLUSTRATIVE: where the snow lies is a rule, not a measurement of today's snow.

import { SNOW_KNOTS } from './measured-snow'
import * as THREE from 'three'
import type { Steps } from '../geo/steps'
import { MOUNTAIN, MOUNTAIN_PARS } from '../geo/mountain-relief'
import { FOREST, FOREST_PARS, readyForest } from '../geo/forest-shader'
import { TRAILS, TRAIL_PARS, showTrails } from '../geo/trail-shader'
import type { TrailField } from '../geo/trail-field'
import { FAR_M, type PisteField } from './piste-field'

export const MAX_SKI_COLORS = 24

const blank = (): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1)
  t.needsUpdate = true
  return t
}

/** One set for every ground material: the pistes do not end where a tile does. */
export const SKI_GROUND = {
  /** World → the area's own metres: x east, z south, and elevation. */
  uSkiBox: { value: new THREE.Matrix4() },
  uSkiDist: { value: null as THREE.Texture | null },
  uSkiCls: { value: null as THREE.Texture | null },
  /** Normal x, normal z, wood, sky seen: the area's relief, smooth across every tile edge. */
  uSkiRelief: { value: null as THREE.Texture | null },
  /** Corner and 1/size, metres: of the piste field, and of the relief, which reaches further. */
  uSkiFieldAt: { value: new THREE.Vector4(0, 0, 1, 1) },
  uSkiReliefAt: { value: new THREE.Vector4(0, 0, 1, 1) },
  uSkiTexel: { value: new THREE.Vector2(1, 1) },
  /** Colour and, in w, whether that class has an edge line at all (1) and what snow it is (2 × PISTE_SNOW). */
  uSkiColors: { value: Array.from({ length: MAX_SKI_COLORS }, () => new THREE.Vector4(0.5, 0.5, 0.5, 0)) },
  /** 1 = winter, 0 = the ground as the map has it. */
  uSkiSnow: { value: 1 },
  /** Elevation from which snow lies, metres. */
  uSkiLine: { value: 1500 },
  /** Depth of the snow by height, x metres above the sea and y centimetres, from what was measured; only with SKI_DEEP. */
  uSkiDeep: { value: Array.from({ length: SNOW_KNOTS }, () => new THREE.Vector2()) },
  /** Elevation at which woods give way to dwarf pine, turf and stones, metres; far above everything = not here. */
  uSkiTrees: { value: 1e5 },
  /** 0..1: it is night, and the masts of the lit runs are on. */
  uSkiLamp: { value: 0 },
  /** Red: closed, green: nobody said, blue: open. Over the field's box; only with SKI_STATES. */
  uSkiStates: { value: null as THREE.Texture | null },
  /** 0..1: pistes filled with their colour, for a plan view. */
  uSkiOverlay: { value: 0 },
  /** Direction TO the sun and the light of the look. */
  uSkiSun: { value: new THREE.Vector3(0.4, 0.5, 0.77) },
  uSkiKey: { value: new THREE.Color(1, 0.98, 0.95) },
  /** East of the area's own frame in the scene: (cos, sin). */
  uSkiEast: { value: new THREE.Vector2(1, 0) },
  /** The painted map's water, to freeze it. */
  uSkiWater: { value: new THREE.Color(-1, -1, -1) },
  /** And its woods: past the lifts nobody asked for their outlines, and the map still knows them. */
  uSkiWood: { value: new THREE.Color(-1, -1, -1) },
}

/** Counts up when the code has to go in or out of the materials. */
let active = false, stated = false
const known = new Set<THREE.Material>()

/** Is a ski area being drawn on the ground now? */
export function skiGroundActive(): boolean { return active }

/**
 * How far above white paint the snow is lit. Every film curve holds a plain white back to a
 * light grey, and AgX (what the viewer draws the city with) much further than ACES: there
 * 1.3 still comes out as 215 of 255. Read when a program is built: three.js builds another
 * one when the curve changes.
 */
function snowLift(renderer: { toneMapping?: THREE.ToneMapping } | undefined): string {
  return (renderer?.toneMapping === THREE.AgXToneMapping ? 1.6 : 0.42).toFixed(2)
}

const PARS = /* glsl */ `
${MOUNTAIN_PARS}
${FOREST_PARS}
uniform mat4 uSkiBox;
uniform sampler2D uSkiDist;
uniform sampler2D uSkiCls;
uniform sampler2D uSkiRelief;
uniform vec4 uSkiFieldAt;
uniform vec4 uSkiReliefAt;
uniform vec2 uSkiTexel;
uniform vec4 uSkiColors[ ${MAX_SKI_COLORS} ];
uniform float uSkiSnow;
uniform float uSkiLine;
uniform float uSkiTrees;
uniform float uSkiOverlay;
#ifdef SKI_STATES
uniform sampler2D uSkiStates;
#endif
#ifdef SKI_DEEP
uniform vec2 uSkiDeep[ ${SNOW_KNOTS} ];
float skiDeep( float up ) {
	float cm = uSkiDeep[ 0 ].y;
	for ( int i = 1; i < ${SNOW_KNOTS}; i ++ ) cm = mix( cm, uSkiDeep[ i ].y, clamp( ( up - uSkiDeep[ i - 1 ].x ) / max( 1.0, uSkiDeep[ i ].x - uSkiDeep[ i - 1 ].x ), 0.0, 1.0 ) );
	return cm;
}
#endif
uniform float uSkiLamp;
uniform vec3 uSkiSun;
uniform vec3 uSkiKey;
uniform vec2 uSkiEast;
uniform vec3 uSkiWater;
uniform vec3 uSkiWood;
float skiHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float skiNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( skiHash( i ), skiHash( i + vec2( 1, 0 ) ), f.x ), mix( skiHash( i + vec2( 0, 1 ) ), skiHash( i + vec2( 1, 1 ) ), f.x ), f.y );
}
${TRAIL_PARS}
// The pools under the masts of a lit run: four texels of the class picture, smoothed by hand.
float skiPools( vec2 fuv ) {
	vec2 p = fuv * uSkiTexel - 0.5, i = floor( p ), f = p - i;
	ivec2 q = ivec2( clamp( i, vec2( 0.0 ), uSkiTexel - 2.0 ) );
	return mix( mix( texelFetch( uSkiCls, q, 0 ).g, texelFetch( uSkiCls, q + ivec2( 1, 0 ), 0 ).g, f.x ),
		mix( texelFetch( uSkiCls, q + ivec2( 0, 1 ), 0 ).g, texelFetch( uSkiCls, q + ivec2( 1, 1 ), 0 ).g, f.x ), f.y );
}
// Light on snow: never white all over, or the relief is gone. The shade is the sky's blue.
// Against level ground and not against the sun itself: a winter sun is low all day, and
// an eye (or a camera) opens up for that. Level snow stays short of white, so that a face
// turned to the sun still has somewhere to go.
vec3 skiLit( vec3 n, float sunny ) {
	vec3 to = normalize( uSkiSun + vec3( 0.0, 0.24, 0.0 ) );
	float d = dot( n, to ) / to.y;
	d = mix( min( d * 0.62, 0.48 ), d, sunny );
	vec3 c = mix( vec3( 0.30, 0.415, 0.66 ), vec3( 0.655, 0.700, 0.770 ), smoothstep( -0.10, 1.0, d ) );
	return mix( c, vec3( 0.985, 0.978, 0.962 ) * mix( vec3( 1.0 ), uSkiKey, 0.08 ), smoothstep( 0.90, 2.1, d ) );
}
// A look dims and warms the map's paint. Snow keeps its white by day and is as dark as the rest at night.
vec3 skiTint( vec3 tint ) {
	float top = max( tint.r, max( tint.g, tint.b ) );
	vec3 cool = mix( tint, vec3( dot( tint, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.55 );
	return min( vec3( 1.0 ), cool * mix( 1.0, 1.0 / max( top, 0.05 ), smoothstep( 0.22, 0.55, top ) * 0.92 ) );
}
// ground: what the map has there, unlit. mapPaint: the raw texel (or -1). Returns the winter ground.
vec3 skiGround( vec3 ground, vec3 mapPaint, vec3 world, vec3 tint, float keepBase ) {
	vec3 q = ( uSkiBox * vec4( world, 1.0 ) ).xyz;
	vec2 m = q.xy;
	vec2 gx = dFdx( m ), gy = dFdy( m );
	float mpp = max( 1e-3, length( abs( gx ) + abs( gy ) ) * 0.71 );
	vec2 fuv = ( m - uSkiFieldAt.xy ) * uSkiFieldAt.zw, ruv = ( m - uSkiReliefAt.xy ) * uSkiReliefAt.zw;
	vec4 in4 = vec4( step( vec2( 0.002 ), fuv ), step( fuv, vec2( 0.998 ) ) );
	float box = in4.x * in4.y * in4.z * in4.w;
	vec4 rel = textureLod( uSkiRelief, clamp( ruv, 0.002, 0.998 ), 0.0 );
	vec3 n = vec3( rel.x * 2.0 - 1.0, 0.0, rel.y * 2.0 - 1.0 );
	n.y = sqrt( max( 0.05, 1.0 - dot( n, n ) ) );
	n = vec3( n.x * uSkiEast.x - n.z * uSkiEast.y, n.y, n.x * uSkiEast.y + n.z * uSkiEast.x );
	n = mtnNormal( world, n );
	#ifdef SKI_LEVEL
	// A deck: the ground under it is a river's bed.
	n = vec3( 0.0, 1.0, 0.0 );
	#endif
	float sunny = mtnSun( world );
	float broad = skiNoise( m / 70.0 ), mid = skiNoise( m / 19.0 );
	float speck = broad * 0.6 + mid * 0.4;

	// Where the pistes are.
	vec2 d = box > 0.5 ? textureLod( uSkiDist, fuv, 0.0 ).rg : vec2( -64.0, 64.0 );
	float inside = d.x;
	vec4 mark = inside > -8.0 ? uSkiColors[ int( texelFetch( uSkiCls, ivec2( fuv * uSkiTexel ), 0 ).r * 255.0 + 0.5 ) ] : vec4( 0.0 );
	// What snow the run has: 0 groomed, 1 as it fell, 2 moguls, 3 between trees.
	float made = floor( mark.w * 0.5 + 0.01 );
	mark.w -= 2.0 * made;
	// The edge is where a blade passed, not a ruled line: loose snow in tufts lies over it.
	float ragged = inside > -8.0 ? ( mid - 0.5 ) * 1.4 + ( 1.0 - smoothstep( 0.3, 1.6, mpp ) ) * ( ( skiNoise( m / 1.7 + 9.0 ) - 0.5 ) * 1.5 + ( skiNoise( m / 0.45 ) - 0.5 ) * 0.5 ) : 0.0;
	float groomed = smoothstep( -1.6, 0.8, inside + ragged );
	float mown = made < 0.5 ? groomed : 0.0;

	// Natural snow: higher on faces turned to the noon sun, in tongues, not at a contour.
	vec2 noon = uSkiEast.yx * vec2( -1.0, 1.0 );
	// Gullies keep it, ribs and windy knolls lose it, and close by the edge is made of tufts.
	vec4 form = ( mtnForm( world ) - 0.502 ) * 2.0 * mtnIn( mtnUv( world ) );
	#ifdef SKI_LEVEL
	form = vec4( 0.0 );
	#endif
	float tufts = mpp < 3.0 ? ( skiNoise( m / 2.3 ) - 0.5 ) * ( 1.0 - smoothstep( 0.8, 3.0, mpp ) ) : 0.0;
	float line = uSkiLine + dot( n.xz, noon ) * 250.0 + ( broad - 0.5 ) * 90.0 + ( mid - 0.5 ) * 80.0 + tufts * 70.0 + form.b * 90.0;
	float snow = uSkiSnow * smoothstep( -34.0, 34.0, q.z - line );
	#ifdef SKI_DEEP
	// Measured depth: what it does not bury shows. Turf takes little, ribs and what the wind sweeps take more, and the sun eats a share.
	float cm = skiDeep( q.z ) * ( 1.0 - 0.3 * dot( n.xz, noon ) );
	snow *= smoothstep( -5.0, 8.0, cm - ( 3.0 + 13.0 * mid + 9.0 * broad + 24.0 * clamp( form.b, 0.0, 1.0 ) + 16.0 * tufts ) );
	#endif
	// Wind-carved surface: long low drifts, and a fine grain close by. Off the pistes only.
	float drift = 1.0 - smoothstep( 1.5, 9.0, mpp );
	float grain = 1.0 - smoothstep( 0.10, 0.9, mpp );
	// Ribs catch the light and gullies lose it, at a scale the relief's own grid is too wide for.
	vec3 bump = n;
	if ( drift > 0.0 ) {
		vec2 p = m / 11.0 + vec2( broad * 2.0 );
		bump.xz += ( vec2( skiNoise( p + vec2( 0.35, 0.0 ) ), skiNoise( p + vec2( 0.0, 0.35 ) ) ) - skiNoise( p ) ) * 0.55 * drift;
	}
	if ( grain > 0.0 ) {
		vec2 p = m / 1.3;
		bump.xz += ( vec2( skiNoise( p + vec2( 0.4, 0.0 ) ), skiNoise( p + vec2( 0.0, 0.4 ) ) ) - skiNoise( p ) ) * 0.30 * grain;
	}
	float carved = min( 1.06, 1.0 + 0.26 * clamp( form.b, -1.0, 1.0 ) + 0.14 * clamp( form.a, -1.0, 1.0 ) );
	vec3 white = skiLit( normalize( bump ), sunny ) * vec3( 0.945, 0.962, 0.985 ) * ( 0.93 + 0.10 * speck ) * carved;

	// Below the snow the grass is asleep: the same ground, straw instead of green.
	float lum = dot( ground, vec3( 0.2126, 0.7152, 0.0722 ) );
	vec3 bare = mix( ground, lum * vec3( 1.16, 1.02, 0.72 ), 0.55 * uSkiSnow );
	if ( made > 0.5 && inside > -2.0 && drift > 0.0 ) {
		float on = groomed * uSkiSnow;
		if ( made > 1.5 && made < 2.5 ) {
			// Moguls: rows of rounded bumps, each row shifted half a bump, three to four metres apart.
			vec2 g = m / 3.4 + ( vec2( mid, broad ) - 0.5 ) * 0.9;
			vec2 s = vec2( sin( g.x * 6.2832 ) * cos( g.y * 6.2832 * 0.58 ), cos( g.x * 6.2832 ) * sin( g.y * 6.2832 * 0.58 ) );
			bump.xz += s * 0.55 * on * ( 1.0 - smoothstep( 1.0, 3.2, mpp ) );
			white = skiLit( normalize( bump ), sunny ) * ( 0.95 + 0.05 * speck );
		} else {
			// Powder people have skied: pairs of tracks that wander down it, never two alike.
			float side = d.y + ( skiNoise( m / 9.0 ) - 0.5 ) * 7.0 + ( skiNoise( m / 27.0 + 4.0 ) - 0.5 ) * 9.0;
			float one = abs( fract( side / 4.6 ) - 0.5 ) * 4.6, which = skiHash( vec2( floor( side / 4.6 ), 3.0 ) );
			float cut = ( 1.0 - smoothstep( 0.10, 0.24 + mpp, abs( one - 0.35 ) ) ) * step( 0.35, which + 0.25 * mid );
			white *= mix( vec3( 1.0 ), vec3( 0.72, 0.80, 0.94 ), cut * 0.55 * on * ( 1.0 - smoothstep( 0.5, 2.6, mpp ) ) );
		}
	}

	// Rock where snow does not hold, with snow on its ledges.
	float steep = smoothstep( 0.80, 0.68, n.y + ( mid - 0.5 ) * 0.10 );
	float strata = skiNoise( vec2( q.z / 6.0, ( m.x + m.y ) / 60.0 ) );
	float ledge = smoothstep( 0.52, 0.72, strata * 0.6 + skiNoise( m / 7.0 ) * 0.4 );
	vec3 rock = mix( vec3( 0.20, 0.19, 0.185 ), vec3( 0.38, 0.36, 0.335 ), strata * 0.7 + mid * 0.3 ) * mix( 0.62, 1.25, clamp( dot( n, uSkiSun ) * 0.7 * sunny + 0.3, 0.0, 1.0 ) );
	vec3 cover = mix( white, rock, steep * ( 1.0 - ledge * 0.85 ) );
	#ifndef SKI_LEVEL
	// Close by, the ground's own slope: a cut bank or the side of a river is too narrow for the
	// relief's grid. Snow slides off it and leaves earth, stones and dead grass showing.
	if ( mpp < 0.9 && inside < 0.0 ) {
		vec3 face = normalize( cross( dFdx( world ), dFdy( world ) ) );
		face *= face.y < 0.0 ? -1.0 : 1.0;
		#ifdef SKI_FACE
		// The triangles of a bank turn this way and that: taken one by one they drew a row of teeth.
		face = normalize( face * 0.15 + vSkiFace );
		#endif
		// Measured on the face itself: seen from above, a wall has no width to paint on.
		vec2 wall = vec2( abs( face.x ) > abs( face.z ) ? world.z : world.x, q.z );
		float crumb = skiNoise( wall / 0.85 + 6.0 ), clod = skiNoise( wall / vec2( 0.42, 0.26 ) );
		float cut = smoothstep( 0.84, 0.64, abs( face.y ) + ( mid - 0.5 ) * 0.12 + ( crumb - 0.5 ) * 0.22 + ( clod - 0.5 ) * 0.16 ) * ( 1.0 - smoothstep( 0.32, 0.9, mpp ) );
		vec3 earth = mix( vec3( 0.115, 0.092, 0.070 ), vec3( 0.300, 0.262, 0.215 ), 0.45 * clod + 0.35 * crumb + 0.2 * mid ) * mix( 0.55, 1.15, clamp( dot( normalize( n + face ), uSkiSun ) * 0.8 * sunny + 0.35, 0.0, 1.0 ) );
		// Stones washed out of it, each with a hat of snow.
		float stone = smoothstep( 0.62, 0.74, skiNoise( wall / vec2( 1.5, 0.9 ) + 21.0 ) );
		earth = mix( earth, vec3( 0.33, 0.325, 0.31 ) * mix( 0.6, 1.15, clamp( dot( face, uSkiSun ) * sunny + 0.35, 0.0, 1.0 ) ) * ( 0.8 + 0.4 * clod ), stone * 0.8 );
		// What snow stays on a bank is lit as the bank is, not as the valley.
		float turned = smoothstep( 0.94, 0.78, face.y ) * ( 1.0 - smoothstep( 0.32, 0.9, mpp ) );
		cover = mix( cover, skiLit( normalize( n * 0.35 + face ), sunny ) * vec3( 0.935, 0.955, 0.985 ) * ( 0.94 + 0.10 * crumb ), turned );
		cover = mix( cover, earth, cut * 0.92 );
	}
	#endif

	float stones = smoothstep( 0.80, 0.95, rel.a );
	// Above the last trees: dwarf pine in cushions, turf, and the mountain's own gravel.
	float high = q.z - uSkiTrees + ( broad - 0.5 ) * 170.0 + ( mid - 0.5 ) * 110.0;
	float alp = smoothstep( -120.0, 60.0, high + ( skiNoise( m / 6.5 + 3.0 ) - 0.5 ) * 70.0 );
	if ( max( alp, stones ) > 0.0 && snow < 0.99 ) {
		float lam = mix( 0.42, 1.16, clamp( dot( n, uSkiSun ) * sunny + 0.12, 0.0, 1.0 ) ) * ( 1.0 + 0.30 * form.b );
		// Four scales, each gone before it is finer than a pixel: patches with ragged rims, no camouflage.
		float bush = skiNoise( m / 6.5 + 3.0 ), tuft = mix( 0.5, skiNoise( m / 1.9 + 5.0 ), 1.0 - smoothstep( 0.7, 2.4, mpp ) );
		float blade = mix( 0.5, 0.6 * skiNoise( m / 0.42 ) + 0.4 * skiNoise( m / 0.11 ), 1.0 - smoothstep( 0.05, 0.35, mpp ) );
		vec3 turf = mix( vec3( 0.088, 0.104, 0.040 ), vec3( 0.178, 0.168, 0.076 ), 0.45 * mid + 0.25 * bush + 0.30 * tuft ) * ( 0.62 + 0.76 * blade );
		vec3 pine = mix( vec3( 0.030, 0.050, 0.022 ), vec3( 0.082, 0.112, 0.042 ), 0.35 * bush + 0.65 * tuft ) * ( 0.45 + 1.10 * blade );
		float cushions = smoothstep( 0.36, 0.60, 0.34 * broad + 0.28 * mid + 0.22 * bush + 0.16 * tuft + 0.04 - high / 1700.0 );
		vec3 gravel = mix( vec3( 0.135, 0.110, 0.092 ), vec3( 0.275, 0.232, 0.195 ), 0.35 * mid + 0.25 * bush + 0.40 * tuft ) * ( 0.55 + 0.90 * smoothstep( 0.25, 0.75, blade ) );
		float worn = max( smoothstep( 0.30, 0.65, stones + ( tuft - 0.5 ) * 0.5 ), smoothstep( 0.58, 0.80, 0.44 * broad + 0.30 * mid + 0.18 * bush + 0.10 * tuft + 0.7 * max( 0.0, 0.82 - n.y ) ) * 0.75 );
		bare = mix( bare, mix( mix( turf, pine, cushions * 0.9 ), gravel, worn ) * lam * mix( 1.0, 0.8, uSkiSnow ), max( alp, stones ) );
	}

	vec3 c = mix( bare, cover, snow );
	if ( keepBase > 0.0 ) c = mix( c, ground, keepBase );

	#ifdef SKI_MAP_PAINT
	// A lake is ice under snow: flat and a shade colder than the slopes.
	float water = ( 1.0 - smoothstep( 0.03, 0.09, distance( sqrt( max( mapPaint, 0.0 ) ), sqrt( max( uSkiWater, 0.0 ) ) ) ) ) * step( 0.0, uSkiWater.r );
	// Level ground only: the painted river is a metre wider than the bed, and on the bank beside
	// it that metre ran up the slope as a row of white teeth.
	vec3 lie = cross( dFdx( world ), dFdy( world ) );
	water *= smoothstep( 0.90, 0.97, abs( lie.y ) / max( 1e-9, length( lie ) ) );
	c = mix( c, skiLit( vec3( 0.0, 1.0, 0.0 ), sunny ) * vec3( 0.86, 0.94, 1.0 ) * ( 0.95 + 0.08 * broad ), water * snow );
	#endif

	// Woods, where the trees themselves are not modelled (forest-shader): by the outlines
	// asked for round the lifts, and past those by the map's own paint.
	float wood = rel.z;
	#ifdef SKI_MAP_PAINT
	wood = max( wood, ( 1.0 - smoothstep( 0.035, 0.085, distance( sqrt( max( mapPaint, 0.0 ) ), sqrt( max( uSkiWood, 0.0 ) ) ) ) ) * step( 0.0, uSkiWood.r ) );
	#endif
	wood *= ( 1.0 - alp ) * ( 1.0 - stones );
	// A run between trees keeps some of them.
	wood *= mix( ( 1.0 - groomed ) * smoothstep( 0.5, -6.0, inside ), 1.0, made > 2.5 ? 0.42 : 0.0 );
	Trod trod = trailAt( m );
	// Under a groomer's pass there is no path left.
	if ( trod.look >= 0 && ( uSkiSnow < 0.5 || mown < 0.9 ) ) {
		float way = uTrailLook[ trod.look ].x;
		c = trailGround( c, trod, m, mpp, clamp( dot( n, uSkiSun ) * 0.9 * sunny + 0.32, 0.0, 1.1 ), vec2( dot( uSkiSun.xz, uSkiEast ), dot( uSkiSun.xz, vec2( -uSkiEast.y, uSkiEast.x ) ) ), snow );
		// The strip a forest road is felled in.
		wood *= smoothstep( way, way + 2.2, abs( trod.off ) + ( mid - 0.5 ) * 1.4 );
	}
	// Under birches the floor is dwarf bamboo to the knee, not a lawn.
	if ( wood > 0.02 && rel.a > 0.02 && snow < 0.99 && mpp < 0.5 ) {
		float leafy = 0.55 * skiNoise( m / 0.33 + 2.0 ) + 0.45 * skiNoise( m / vec2( 0.07, 0.16 ) ), knee = skiNoise( m / 1.4 + 8.0 );
		vec3 sasa = mix( vec3( 0.030, 0.050, 0.014 ), vec3( 0.130, 0.170, 0.056 ), clamp( leafy * 1.3 + 0.35 * knee - 0.25, 0.0, 1.0 ) ) * mix( 0.6, 1.1, clamp( dot( n, uSkiSun ) * sunny + 0.2, 0.0, 1.0 ) );
		float clear = trod.look >= 0 ? smoothstep( 0.0, 0.7, abs( trod.off ) - uTrailLook[ trod.look ].x + ( leafy - 0.5 ) * 0.5 ) : 1.0;
		c = mix( c, sasa, smoothstep( 0.1, 0.5, wood ) * clear * ( 1.0 - snow ) * ( 1.0 - smoothstep( 0.18, 0.5, mpp ) ) );
	}
	if ( wood > 0.02 ) {
		float away = firPainted( world );
		vec3 eye = normalize( cameraPosition - world );
		vec2 south = vec2( -uSkiEast.y, uSkiEast.x );
		vec4 firsHere = firs( m, gx, gy, vec3( dot( eye.xz, uSkiEast ), dot( eye.xz, south ), eye.y ), vec3( dot( n.xz, uSkiEast ), dot( n.xz, south ), n.y ),
			vec3( dot( uSkiSun.xz, uSkiEast ), dot( uSkiSun.xz, south ), uSkiSun.y ), mpp, wood, snow, mix( 0.35, 1.0, sunny ), min( 1.0, rel.a * 1.275 ) * ( 1.0 - stones ) );
		c = mix( c, c * mix( vec3( 1.0 ), vec3( 0.40, 0.48, 0.62 ), snow ), wood * 0.85 * ( 1.0 - away ) );
		c = mix( c, firsHere.rgb, firsHere.a * away );
	}

	float marked = 0.0;
	if ( inside > -8.0 ) {
		float on = max( uSkiSnow, 0.0 );
		// The bank a groomer leaves: a low shoulder of loose snow just outside.
		float bank = smoothstep( -4.5, -1.6, inside ) * ( 1.0 - smoothstep( -1.4, 0.6, inside ) ) * ( 1.0 - smoothstep( 2.0, 6.0, mpp ) );
		c = mix( c, white * 0.90, bank * on * ( made < 0.5 ? 0.65 : 0.0 ) );
		// Groomed: the relief's own light with nothing on it, a satin a touch brighter than the wild snow.
		vec3 satin = skiLit( n, sunny ) * 1.045;
		float lane = abs( fract( d.y / 5.4 ) - 0.5 ) * 2.0;
		// Where two passes meet, a low windrow: a lit side and a shaded one.
		satin *= 1.0 - 0.17 * smoothstep( 0.90, 0.985, lane ) * ( 1.0 - smoothstep( 0.4, 1.8, mpp ) ) * ( 0.6 + 0.8 * mid );
		// One pass up and the next one down: the ridges lean the other way and shine less.
		satin *= 1.0 + 0.042 * ( smoothstep( 0.46, 0.54, fract( d.y / 10.8 ) ) - 0.5 ) * 2.0 * ( 1.0 - smoothstep( 2.0, 7.0, mpp ) );
		// Corduroy: ridges a hand apart along the way down, lit from the side the sun is on, each
		// scale only where a pixel is finer than it. Skis have worn it here and there.
		float cut_ = gx.x * gy.y - gx.y * gy.x;
		vec2 dd = vec2( dFdx( d.y ), dFdy( d.y ) ), across = vec2( dd.x * gy.y - dd.y * gx.y, dd.y * gx.x - dd.x * gy.x ) / ( abs( cut_ ) < 1e-9 ? 1e-9 : cut_ );
		vec2 sunAt = vec2( dot( uSkiSun.xz, uSkiEast ), dot( uSkiSun.xz, vec2( -uSkiEast.y, uSkiEast.x ) ) );
		float side = clamp( dot( across, sunAt ) * 1.6, -1.0, 1.0 ); side = side < 0.0 ? min( side, -0.45 ) : max( side, 0.45 );
		float worn = mix( 1.0, 0.35, smoothstep( 0.45, 0.75, skiNoise( m / 6.0 + 11.0 ) * 0.7 + mid * 0.3 ) );
		float ridge = sin( d.y * 40.0 ) * 0.24 * ( 1.0 - smoothstep( 0.022, 0.070, mpp ) ) + sin( d.y * 10.0 ) * 0.05 * smoothstep( 0.02, 0.07, mpp ) * ( 1.0 - smoothstep( 0.10, 0.30, mpp ) );
		satin *= 1.0 + ridge * side * worn;
		// Tracks skied since: pairs of thin grooves that swing across the pass.
		float swing = d.y + sin( ( m.x * 0.8 + m.y * 0.6 ) / 5.2 ) * 2.2 + ( mid - 0.5 ) * 6.0, trk = abs( fract( swing / 7.3 ) - 0.5 ) * 7.3;
		satin *= 1.0 - 0.15 * ( 1.0 - smoothstep( 0.05, 0.10 + mpp, min( abs( trk - 0.22 ), abs( trk - 0.62 ) ) ) ) * ( 1.0 - smoothstep( 0.10, 0.45, mpp ) ) * smoothstep( 0.35, 0.6, broad );
		vec3 turf = ground * vec3( 1.10, 1.10, 0.92 );
		c = mix( c, mix( turf, satin, on ), mown * mix( 0.55, 1.0, on ) );
		// The colour of its grade: a thin line inside the edge, as wide as a pixel needs from afar.
		float wide = clamp( 1.5 * mpp, 0.30, 7.0 );
		float aa = max( 0.12, mpp * 0.7 );
		float edge = smoothstep( 0.5 - aa, 0.5 + aa, inside ) * ( 1.0 - smoothstep( 0.5 + wide - aa, 0.5 + wide + aa, inside ) );
		// Close by there is no paint on the snow: the poles say it, and the line is a breath of colour.
		float seen = mix( 0.13, 1.0, smoothstep( 0.10, 1.3, mpp ) ) * mark.w;
		// Snow nobody grooms is marked by poles and not by an edge: its line is broken.
		if ( made > 0.5 ) seen *= smoothstep( 0.42, 0.52, abs( fract( ( m.x + m.y ) / max( 14.0, 12.0 * mpp ) ) - 0.5 ) * 2.0 );
		// From a whole valley away the two edges are finer than a pixel: the run itself takes its colour, as on a piste map.
		float map = max( uSkiOverlay * 0.55, 0.85 * smoothstep( 5.0, 13.0, mpp ) ) * smoothstep( 0.0, 1.0, inside );
		marked = max( edge * seen, map * mark.w );
		#ifdef SKI_STATES
		// What a source says of the run, over the colour of its grade and never in its place. Open:
		// the run as it is, with its colour laid thinly over it. Closed: barred across with bands of
		// that colour and dark ones. Unknown: dots, and an edge that is hardly there.
		vec3 said = textureLod( uSkiStates, fuv, 0.0 ).rgb;
		float most = max( said.r, max( said.g, said.b ) ), in_ = smoothstep( 0.0, 1.0 + mpp, inside );
		if ( most > 0.25 && mark.w > 0.5 ) {
			// As wide as eleven pixels or three metres, in steps of two so that nothing swims as one comes closer.
			float cell = exp2( ceil( log2( max( 6.0, 13.0 * mpp ) ) ) ), soft = clamp( mpp / cell * 1.6, 0.01, 0.2 );
			float heavy = mix( 0.58, 0.86, smoothstep( 0.3, 2.5, mpp ) );
			// A black run under dark bands, or filled with its colour, was a tarmac road up the mountain.
			float black_ = 1.0 - smoothstep( 0.03, 0.10, dot( mark.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) );
			if ( said.r >= most ) {
				float band = abs( fract( ( m.x + m.y ) / cell ) - 0.5 ) * 2.0, bar = smoothstep( 0.5 - soft, 0.5 + soft, band );
				c = mix( c, mix( mark.rgb, mix( vec3( 0.035, 0.040, 0.050 ), vec3( 0.80, 0.82, 0.86 ), black_ ), bar ) * mix( 0.8, 1.05, skiLit( n, sunny ).g ), in_ * heavy );
				marked = max( edge, in_ * heavy );
			} else if ( said.g >= most ) {
				vec2 g = m / cell; g.x += 0.5 * mod( floor( g.y ), 2.0 );
				float dot_ = 1.0 - smoothstep( 0.25 - soft, 0.25 + soft, length( fract( g ) - 0.5 ) );
				// From the run itself a dot is metres wide and was taken for a hole or a shadow: there it is a breath.
				float ink = dot_ * in_ * mix( 0.14, 0.75, smoothstep( 0.12, 1.2, mpp ) );
				c = mix( c, vec3( 0.23, 0.25, 0.28 ), ink );
				marked = max( marked * 0.35, ink );
			} else marked = max( marked, in_ * mix( 0.16, mix( 0.62, 0.26, black_ ), smoothstep( 0.4, 3.0, mpp ) ) );
			if ( said.r < most ) c = mix( c, mark.rgb * mix( 0.8, 1.05, skiLit( n, sunny ).g ), said.g >= most ? edge * seen * 0.35 : marked );
			else c = mix( c, mark.rgb * mix( 0.8, 1.05, skiLit( n, sunny ).g ), edge );
		} else
		#endif
		c = mix( c, mark.rgb * mix( 0.8, 1.05, skiLit( n, sunny ).g ), marked );
	}
	vec4 route = trailLine( trod, mpp, snow );
	// Nor does a summer path cross a run that has been groomed.
	if ( trod.look >= 0 && uTrailLine[ trod.look ].w < 1.5 ) route.a *= 1.0 - 0.98 * groomed * uSkiSnow;
	c = mix( c, route.rgb * mix( 0.8, 1.05, skiLit( n, sunny ).g ), route.a );
	marked = max( marked, route.a );
	// The film curve holds a plain white back to a light grey: snow is brighter than white paint.
	float lies = max( snow, groomed * uSkiSnow );
	// By day only, and not the colour of a grade, which would wash out.
	float day = smoothstep( 0.22, 0.60, max( tint.r, max( tint.g, tint.b ) ) );
	vec3 lamps = vec3( 0.0 );
	if ( uSkiLamp > 0.0 && box > 0.5 ) lamps = c * vec3( 1.0, 0.93, 0.80 ) * skiPools( fuv ) * 0.95 * uSkiLamp;
	// Moonlight, blue and dim: a level of its own and no factor on the look's tint, which is already
	// a night's over a light base map and still a day's over a dark one.
	vec3 lit = mix( mix( tint, skiTint( tint ), lies ), vec3( 0.080, 0.110, 0.185 ), uSkiLamp * max( lies, 0.85 * wood ) );
	return lamps + c * lit * ( 1.0 + SKI_LIFT * max( day, uSkiLamp ) * ( 1.0 - 0.8 * marked ) * lies * smoothstep( 0.30, 0.75, c.g ) );
}
`

export interface SkiGroundWiring {
  /** GLSL expression of the world position in the fragment shader. */
  world: string
  /** The mesh has smooth normals of its own shape, corrections included. */
  shaped?: boolean
  /** GLSL statement line in front of which the ground is repainted. */
  before: string
  /** GLSL of the sun's shadow (1 = lit) that `before` darkens with: on snow it turns blue, not grey. */
  shadow?: string
  /** Share of the material's own colour kept under the snow (an aerial photo of winter). */
  keepBase?: number
}

const WIRED = Symbol('ski-ground')

/**
 * Recompile with or without the ski ground. A define and not the cache key: hooks added
 * later (map-water, shoreline) keep a copy of the key, and three.js then gives back the
 * program from before the ski area arrived.
 */
function mark(m: THREE.Material): void {
  const defines = { ...m.defines }
  if (active) defines.SKI_GROUND = ''
  else delete defines.SKI_GROUND
  if (active && stated) defines.SKI_STATES = ''
  else delete defines.SKI_STATES
  if (active && deep) defines.SKI_DEEP = ''
  else delete defines.SKI_DEEP
  m.defines = defines
  m.needsUpdate = true
}

/** The tile library's own wrappers leave `void main(` and `) {` on different lines. */
const MAIN = /void\s+main\s*\(\s*\)\s*\{/

/** The key a material had before its hook was wrapped: three's default reads the CURRENT hook, which is now ours for all. */
function keyBefore(material: THREE.Material): () => string {
  if (Object.prototype.hasOwnProperty.call(material, 'customProgramCacheKey')) return material.customProgramCacheKey.bind(material)
  const own = material.onBeforeCompile.toString()
  return () => own
}

/**
 * Let a ground material be winter ground. Call once per material, after anything
 * else that rewires it. Unlit (MeshBasic) materials only.
 */
export function attachSkiGround(material: THREE.MeshBasicMaterial, wiring: SkiGroundWiring): void {
  const tagged = material as THREE.MeshBasicMaterial & { [WIRED]?: true }
  if (tagged[WIRED]) return
  tagged[WIRED] = true
  known.add(material)
  material.addEventListener('dispose', () => { known.delete(material) })
  const prev = material.onBeforeCompile
  const prevKey = keyBefore(material)
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer)
    if (!active) return
    readyForest()
    Object.assign(shader.uniforms, SKI_GROUND, MOUNTAIN, FOREST, TRAILS)
    if (!shader.fragmentShader.includes(wiring.before)) throw new Error('ski-ground-shader: nowhere to paint')
    if (wiring.shaped) shader.vertexShader = shader.vertexShader.replace(MAIN, (main) => `varying vec3 vSkiFace;\n${main}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvSkiFace = normalize( ( modelMatrix * vec4( normal, 0.0 ) ).xyz );')
    shader.fragmentShader = shader.fragmentShader
      .replace(MAIN, (main) => `${wiring.shaped ? '#define SKI_FACE\nvarying vec3 vSkiFace;\n' : ''}#define SKI_LIFT ${snowLift(renderer)}\n#ifdef USE_MAP\n#define SKI_MAP_PAINT\n#endif\n${PARS}\n${main}`)
      .replace(wiring.before, /* glsl */ `{
	vec3 skiPaint = vec3( -1.0 );
	#ifdef USE_MAP
	skiPaint = sampledDiffuseColor.rgb;
	#endif
	// The look's tint reaches the snow as it reaches the map: a night is a night.
	outgoingLight = skiGround( outgoingLight / max( diffuse, vec3( 0.02 ) ), skiPaint, ${wiring.world}, diffuse, ${(wiring.keepBase ?? 0).toFixed(2)} );
	${wiring.shadow ? `outgoingLight *= mix( vec3( 1.0 ), mix( vec3( 0.90, 1.02, 1.24 ), vec3( 1.0 ), ${wiring.shadow} ), uSkiSnow );` : ''}
	#ifndef USE_COLOR_ALPHA
	// Map tiles leave empty land transparent: under snow there is none.
	diffuseColor.a = max( diffuseColor.a, opacity * uSkiSnow );
	#endif
}
${wiring.before}`)
  }
  material.customProgramCacheKey = () => `${prevKey()}+ski-ready`
  if (active) mark(material)
}

export interface SkiGroundData {
  field: PisteField
  /** `packFieldSteps` of it, when it was done ahead. */
  packed?: Uint16Array
  /** Relief round the area: normal x, normal z, wood, spare; `rw`×`rh` texels. */
  relief: Uint8Array
  rw: number
  rh: number
  reliefBox: { minX: number; minZ: number; maxX: number; maxZ: number }
  /** Class → sRGB colour; null = no edge line. Index 0 is "no piste". */
  colors: ReadonlyArray<string | null>
  /** Class → its snow, index in PISTE_SNOW. */
  snows?: ReadonlyArray<number>
  /** Light on the ground from the masts of lit runs, per texel of the field; null = none. */
  pools?: Uint8Array | null
  trails?: TrailField | null
  snowLineM: number
  /** Where the trees end, metres above the sea; absent = the outlines of the woods say it. */
  treeLineM?: number
}

/**
 * The field as half floats, in slices. Nearly all of it is "far from any piste", two
 * constants: only the rest is worth converting.
 */
export function* packFieldSteps(f: PisteField): Steps<Uint16Array> {
  const half = new Uint16Array(f.dist.length), near = THREE.DataUtils.toHalfFloat(-FAR_M), far = THREE.DataUtils.toHalfFloat(FAR_M)
  for (let i = 0; i < half.length; i++) {
    const v = f.dist[i]
    half[i] = v === -FAR_M ? near : v === FAR_M ? far : THREE.DataUtils.toHalfFloat(v)
    if (i % 1_000_000 === 999_999) yield
  }
  return half
}

function packAll(f: PisteField): Uint16Array {
  const steps = packFieldSteps(f)
  for (;;) { const s = steps.next(); if (s.done) return s.value }
}

function setTexture(slot: { value: THREE.Texture | null }, t: THREE.Texture | null): void {
  slot.value?.dispose()
  slot.value = t
}

/** Show a ski area on every wired ground, or `null` to give the ground back. */
export function showSkiGround(data: SkiGroundData | null): void {
  if (!data) {
    showTrails(null)
    setTexture(SKI_GROUND.uSkiDist, null); setTexture(SKI_GROUND.uSkiCls, null); setTexture(SKI_GROUND.uSkiRelief, null)
  } else {
    const { field: f } = data
    // Half floats: 3 cm at 32 m, and every WebGL2 device filters them.
    const dist = new THREE.DataTexture(data.packed ?? packAll(f), f.w, f.h, THREE.RGFormat, THREE.HalfFloatType)
    dist.minFilter = dist.magFilter = THREE.LinearFilter
    showTrails(data.trails ?? null)
    let two: Uint8Array | null = null
    if (data.pools) { two = new Uint8Array(f.cls.length * 2); for (let i = 0; i < f.cls.length; i++) { two[i * 2] = f.cls[i]; two[i * 2 + 1] = data.pools[i] } }
    const cls = new THREE.DataTexture(two ?? f.cls, f.w, f.h, two ? THREE.RGFormat : THREE.RedFormat, THREE.UnsignedByteType)
    cls.minFilter = cls.magFilter = THREE.NearestFilter
    cls.unpackAlignment = 1
    const relief = new THREE.DataTexture(data.relief, data.rw, data.rh, THREE.RGBAFormat, THREE.UnsignedByteType)
    relief.minFilter = relief.magFilter = THREE.LinearFilter
    for (const t of [dist, cls, relief]) t.needsUpdate = true
    setTexture(SKI_GROUND.uSkiDist, dist); setTexture(SKI_GROUND.uSkiCls, cls); setTexture(SKI_GROUND.uSkiRelief, relief)
    const r = data.reliefBox
    SKI_GROUND.uSkiFieldAt.value.set(f.x0, f.z0, 1 / (f.w * f.cell), 1 / (f.h * f.cell))
    SKI_GROUND.uSkiReliefAt.value.set(r.minX, r.minZ, 1 / (r.maxX - r.minX), 1 / (r.maxZ - r.minZ))
    SKI_GROUND.uSkiTexel.value.set(f.w, f.h)
    ruledLine = data.snowLineM
    placeSnowLine()
    SKI_GROUND.uSkiTrees.value = data.treeLineM ?? 1e5
    setSkiColors(data.colors, data.snows)
  }
  if (active === (data !== null)) return
  active = data !== null
  for (const m of known) mark(m)
}

/** The states of the runs as a picture over the field's box, or null: the code for them goes in and out with it. */
export function showPisteStates(t: THREE.Texture | null): void {
  if (SKI_GROUND.uSkiStates.value !== t) setTexture(SKI_GROUND.uSkiStates, t)
  if (stated === (t !== null)) return
  stated = t !== null
  if (active) for (const m of known) mark(m)
}

/** Where the snow lies by rule, for a ground whose snow nobody measured. */
let ruledLine = 1500
let deep: ReadonlyArray<{ altM: number; cm: number }> | null = null
// A flat map has no heights: its line is far below everything and stays there.
const placeSnowLine = (): void => { SKI_GROUND.uSkiLine.value = deep && ruledLine > -1000 ? deep[0].altM : ruledLine }

/** Depth by height as measured (measured-snow `snowByHeight`), or null: the rule again, with the very code it had. */
export function showSnowDepth(knots: ReadonlyArray<{ altM: number; cm: number }> | null): void {
  const was = deep !== null
  deep = knots && knots.length > 0 ? knots : null
  if (deep) { const k = deep; SKI_GROUND.uSkiDeep.value.forEach((v, i) => { const p = k[Math.min(i, k.length - 1)]; v.set(p.altM, p.cm) }) }
  placeSnowLine()
  if (was !== (deep !== null) && active) for (const m of known) mark(m)
}

/** What the snow of a run is like, in the order the shader knows. */
export const PISTE_SNOW = { groomed: 0, powder: 1, moguls: 2, glade: 3 } as const

export function setSkiColors(colors: ReadonlyArray<string | null>, snows: ReadonlyArray<number> = []): void {
  const c = new THREE.Color()
  SKI_GROUND.uSkiColors.value.forEach((v, i) => {
    const hex = colors[i] ?? null
    const snow = 2 * (snows[i] ?? 0)
    if (!hex) { v.set(0.5, 0.5, 0.5, snow); return }
    c.set(hex)
    v.set(c.r, c.g, c.b, 1 + snow)
  })
}

/** Keep the paint where the ground is: called when the map's root moves. */
export function placeSkiGround(frameToWorld: THREE.Matrix4, elevationOfYM: { scale: number; offset: number }): void {
  const inv = new THREE.Matrix4().copy(frameToWorld).invert()
  const local = new THREE.Matrix4().set(
    1, 0, 0, 0,
    0, 0, 1, 0,
    0, elevationOfYM.scale, 0, elevationOfYM.offset,
    0, 0, 0, 1,
  )
  SKI_GROUND.uSkiBox.value.multiplyMatrices(local, inv)
  const e = frameToWorld.elements, len = Math.hypot(e[0], e[2]) || 1
  SKI_GROUND.uSkiEast.value.set(e[0] / len, e[2] / len)
}

/** The look's sun and its colour. */
export function lightSkiGround(toSun: THREE.Vector3, key: THREE.ColorRepresentation): void {
  SKI_GROUND.uSkiSun.value.copy(toSun).normalize()
  SKI_GROUND.uSkiKey.value.set(key)
}

// ── Snow on what stands ───────────────────────────────────────────────────────

/** 0..1: how much of an upward face is under snow. One value for the whole district. */
export const SNOW_CAP = { uSnowCap: { value: 0 } }
const CAPPED = Symbol('snow-cap')
const CAP_NOISE = /* glsl */ `float capNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	vec4 h = fract( sin( vec4( dot( i, vec2( 127.1, 311.7 ) ), dot( i + vec2( 1.0, 0.0 ), vec2( 127.1, 311.7 ) ), dot( i + vec2( 0.0, 1.0 ), vec2( 127.1, 311.7 ) ), dot( i + 1.0, vec2( 127.1, 311.7 ) ) ) ) * 43758.5453 );
	return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y ); }
// Two sheets of it turned against each other: one alone shows its squares.
float capWave( vec2 p ) { return 0.6 * capNoise( mat2( 0.80, 0.60, -0.60, 0.80 ) * p / 3.7 ) + 0.4 * capNoise( mat2( 0.42, -0.91, 0.91, 0.42 ) * p / 2.3 + 31.0 ); }
`
/** Snow by its brightness `lum`: the sky's blue in the shade, a clean white in the sun. */
const SNOW_TONE = 'mix( vec3( 0.80, 0.94, 1.22 ), vec3( 0.985, 1.0, 1.025 ), smoothstep( 0.18, 0.60, lum ) )'

/**
 * Snow on the faces that look up: roofs, crowns, walls' tops. Works on any lit
 * material (Standard, Lambert) and on the unlit facade. Call only in a winter scene.
 */
export function attachSnowCap(material: THREE.Material): void {
  const tagged = material as THREE.Material & { [CAPPED]?: true; isMeshStandardMaterial?: boolean; isMeshLambertMaterial?: boolean }
  if (tagged[CAPPED]) return
  const token = tagged.isMeshStandardMaterial ? '#include <lights_physical_fragment>'
    : tagged.isMeshLambertMaterial ? '#include <lights_lambert_fragment>' : null
  const unlitFacade = material.name.startsWith('facade-unlit')
  if (!token && !unlitFacade) return
  tagged[CAPPED] = true
  const crown = material.name === 'near-tree' || material.name === 'tree-crown'
  const prev = material.onBeforeCompile
  const prevKey = keyBefore(material)
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer)
    Object.assign(shader.uniforms, SNOW_CAP)
    shader.fragmentShader = shader.fragmentShader.replace(MAIN, (main) => `uniform float uSnowCap;\n${token && !crown ? CAP_NOISE : ''}${main}${token ? '\nfloat snowLies = 0.0, deep = 0.5;' : ''}`)
    shader.fragmentShader = token
      ? shader.fragmentShader.replace(token, /* glsl */ `{
	float up = dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) );
	${crown
    // Lying on the boughs, with the green showing between: by the leaf's own light and shade.
    ? 'float lie = smoothstep( 0.05, 0.75, up ) * smoothstep( 0.015, 0.075, diffuseColor.g ) * 0.88;'
    : /* glsl */ `float lie = smoothstep( 0.42, 0.62, up );
	// Wind has laid it in soft waves: they catch the light, thin out and grow thick again.
	vec3 lain = cameraPosition - vViewPosition * mat3( viewMatrix );
	float far = max( length( dFdx( lain.xz ) ), length( dFdy( lain.xz ) ) ), wave = capWave( lain.xz ), ripple = mix( capNoise( lain.xz / 0.62 + 7.0 ), 0.5, smoothstep( 0.12, 0.5, far ) );
	deep = mix( 0.5, wave * 0.65 + ripple * 0.35, 1.0 - smoothstep( 0.8, 3.0, far ) );
	vec2 tilt = vec2( capWave( lain.xz + vec2( 0.6, 0.0 ) ) - wave, capWave( lain.xz + vec2( 0.0, 0.6 ) ) - wave ) * 0.55 * lie * uSnowCap * ( 1.0 - smoothstep( 0.4, 2.0, far ) );
	normal = normalize( normal - ( viewMatrix * vec4( tilt.x, 0.0, tilt.y, 0.0 ) ).xyz );`}
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.83, 0.88 ), lie * uSnowCap );
	snowLies = lie * uSnowCap;
}
${token}`)
        // As white as the snow round it, where the sun or the sky lights it.
        // And no warmer: a low sun's colour on it read as pink plaster beside the ground.
        .replace('#include <opaque_fragment>', `{ float lum = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ); outgoingLight = mix( outgoingLight, lum * ${SNOW_TONE}, 0.85 * snowLies ); }
outgoingLight *= 1.0 + snowLies * ( 0.42 * ${snowLift(renderer)} * smoothstep( 0.25, 0.65, outgoingLight.g ) + 0.16 * ( deep - 0.5 ) );\n#include <opaque_fragment>`)
      : shader.fragmentShader.replace('#include <opaque_fragment>', /* glsl */ `{
	// The far city's trees share this material and the look's one plaster: told by the green
	// they were given, they keep it, with snow on them only in part.
	float leaf = 0.0;
	#ifdef USE_COLOR
	leaf = smoothstep( 1.05, 1.15, vColor.g / max( 0.01, max( vColor.r, vColor.b ) ) ) * step( 0.01, uSnowCap );
	outgoingLight = mix( outgoingLight, vColor.rgb * vec3( 0.5, 0.62, 0.72 ) * uFacadeTint, leaf );
	#endif
	outgoingLight = mix( outgoingLight, vec3( 1.02, 1.05, 1.10 ) * uFacadeTint * ( 1.0 + 0.8 * ${snowLift(renderer)} * smoothstep( 0.35, 0.7, uFacadeTint.g ) ), smoothstep( mix( 0.42, 0.45, leaf ), mix( 0.62, 1.05, leaf ), vLookN.y ) * uSnowCap );
}
#include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `${prevKey()}+snow-cap${crown ? '-crown' : ''}`
  material.needsUpdate = true
}

const TRODDEN = Symbol('trodden-snow')

/**
 * Pavements and squares in winter: snow trodden flat, over the streets' own material. The
 * carriageway is cleared and keeps its asphalt; the two share a mesh and are told apart by
 * the warm tone paving is given and tarmac is not.
 */
export function attachTroddenSnow(material: THREE.Material): void {
  const tagged = material as THREE.Material & { [TRODDEN]?: true; isMeshStandardMaterial?: boolean; vertexColors: boolean }
  if (tagged[TRODDEN] || !tagged.vertexColors) return
  tagged[TRODDEN] = true
  const prev = material.onBeforeCompile, prevKey = keyBefore(material)
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer)
    if (!shader.fragmentShader.includes('#include <alphatest_fragment>')) return
    Object.assign(shader.uniforms, SNOW_CAP)
    shader.vertexShader = shader.vertexShader.replace(MAIN, (main) => `varying vec3 vTrod;\n${main}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvTrod = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(MAIN, (main) => `uniform float uSnowCap;\nvarying vec3 vTrod;\nfloat trodLies = 0.0;\nfloat trodN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); vec4 h = fract( sin( vec4( dot( i, vec2( 12.99, 78.23 ) ), dot( i + vec2( 1, 0 ), vec2( 12.99, 78.23 ) ), dot( i + vec2( 0, 1 ), vec2( 12.99, 78.23 ) ), dot( i + 1.0, vec2( 12.99, 78.23 ) ) ) ) * 43758.55 ); return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y ); }\n${main}`)
      .replace('#include <alphatest_fragment>', /* glsl */ `#ifdef USE_COLOR
	{
		vec3 trodUp = normalize( cross( dFdx( vTrod ), dFdy( vTrod ) ) );
		float wide = max( length( dFdx( vTrod.xz ) ), length( dFdy( vTrod.xz ) ) );
		float broad = trodN( vTrod.xz / 3.1 ), fine = mix( trodN( vTrod.xz / 0.45 ), 0.5, smoothstep( 0.15, 0.6, wide ) );
		// Told by tone (sidewalks): slabs are a warm grey, tarmac a cold dark one, paint nearly white.
		float paved = smoothstep( 0.008, 0.024, vColor.r - vColor.b ) * smoothstep( 0.14, 0.22, vColor.g ) * ( 1.0 - smoothstep( 0.52, 0.62, vColor.g ) ) * step( 0.12, abs( trodUp.y ) );
		// Worn through to the stone here and there; a dusting along the tarmac.
		float lies = uSnowCap * mix( 0.07 * smoothstep( 0.6, 0.95, broad * 0.6 + fine * 0.4 ), smoothstep( 0.10, 0.34, broad * 0.65 + fine * 0.35 ), paved );
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.83, 0.88 ) * ( 0.93 + 0.10 * fine ), lies );
		trodLies = lies;
	}
#endif
#include <alphatest_fragment>`)
      .replace('#include <opaque_fragment>', `{ float lum = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ); outgoingLight = mix( outgoingLight, lum * ${SNOW_TONE}, 0.85 * trodLies ); }\n#include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `${prevKey()}+trodden`
  material.needsUpdate = true
}

const FROZEN = Symbol('winter-water')

/**
 * Water in winter, over the map's own water material (surface-shaders, which knows how far
 * the shore is and how sheltered it lies): a lake is ice with snow blown over it, a river
 * runs dark between banks the snow has narrowed. No sparks: the sun is on the snow.
 */
export function attachWinterWater(material: THREE.Material): void {
  const tagged = material as THREE.Material & { [FROZEN]?: true }
  if (tagged[FROZEN]) return
  tagged[FROZEN] = true
  const prev = material.onBeforeCompile, prevKey = keyBefore(material)
  material.onBeforeCompile = (shader, renderer) => {
    prev.call(material, shader, renderer)
    if (!shader.fragmentShader.includes('varying float vShore')) return
    shader.uniforms.uSnowCap = SNOW_CAP.uSnowCap
    shader.uniforms.uSkiKey = SKI_GROUND.uSkiKey
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', /* glsl */ `uniform float uSnowCap; uniform vec3 uSkiKey;
float iceNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	vec4 h = fract( sin( vec4( dot( i, vec2( 127.1, 311.7 ) ), dot( i + vec2( 1.0, 0.0 ), vec2( 127.1, 311.7 ) ), dot( i + vec2( 0.0, 1.0 ), vec2( 127.1, 311.7 ) ), dot( i + 1.0, vec2( 127.1, 311.7 ) ) ) ) * 43758.5453 );
	return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y ); }
void main() {`)
      .replace('#include <opaque_fragment>', /* glsl */ `if ( uSnowCap > 0.0 ) {
	float still = smoothstep( 0.6, 0.78, vRough );
	float soft = iceNoise( vSurf * 0.35 ) * 0.6 + iceNoise( vSurf * 1.3 ) * 0.4;
	vec3 snow = vec3( 0.93, 0.96, 1.0 ) * mix( vec3( 1.0 ), uSkiKey, 0.14 ) * ( 1.0 + 0.8 * ${snowLift(renderer)} );
	// A river: slate with a breath of sky, and snow and ice in from both banks.
	float wideP = max( length( dFdx( vSurf ) ), length( dFdy( vSurf ) ) );
	vec3 river = mix( vec3( 0.040, 0.072, 0.082 ), vec3( 0.135, 0.195, 0.215 ), 0.45 * soft + 0.2 );
	// By the bank one sees the bed: gravel through a hand of water. Over the stones it breaks white.
	float bed = iceNoise( vSurf * 2.6 ) * 0.6 + iceNoise( vSurf * 6.1 ) * 0.4;
	river = mix( river, mix( vec3( 0.075, 0.072, 0.052 ), vec3( 0.235, 0.215, 0.165 ), bed ), 0.75 * ( 1.0 - smoothstep( 0.6, 3.4, vShore + ( soft - 0.5 ) * 1.6 ) ) * ( 1.0 - smoothstep( 0.4, 1.4, wideP ) * 0.5 ) );
	vec2 run = vSurf * vec2( 0.62, 0.62 ) + vec2( uTime * 0.22, uTime * 0.13 );
	float rush = iceNoise( run ) * 0.5 + iceNoise( run * 2.7 + 3.0 ) * 0.3 + iceNoise( run * 6.3 ) * 0.2, reach = iceNoise( vSurf * 0.055 + 5.0 );
	float broken = smoothstep( 0.60, 0.80, rush + 0.22 * ( reach - 0.5 ) ) * ( 1.0 - smoothstep( 0.5, 2.0, wideP ) );
	river = mix( river, vec3( 0.62, 0.70, 0.73 ), 0.62 * broken );
	// Shelves of ice and snow grow in from the bank, and lie over the stones.
	float jag = iceNoise( vSurf * 0.9 + 17.0 ) * 0.65 + iceNoise( vSurf * 2.9 ) * 0.35;
	float rim = 1.0 - smoothstep( 1.7 * jag - 0.35, 1.7 * jag - 0.10, vShore );
	vec3 shelf = snow * vec3( 0.74, 0.80, 0.86 ) * ( 0.86 + 0.28 * soft );
	// A lake: grey ice where the wind has swept it.
	vec3 lake = mix( vec3( 0.56, 0.66, 0.72 ), snow, smoothstep( 0.28, 0.6, iceNoise( vSurf * 0.045 ) * 0.7 + soft * 0.4 ) );
	// The light that falls on the water, read back from what it gave off: a night is a night.
	vec3 got = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.02 ) );
	float lit = min( 1.15, dot( got, vec3( 0.2126, 0.7152, 0.0722 ) ) );
	outgoingLight = mix( outgoingLight, lit * mix( mix( river, shelf, rim ), lake, still ), min( 1.0, uSnowCap * 1.07 ) );
	diffuseColor.a = 1.0;
}
#include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `${prevKey()}+winter-water`
  material.needsUpdate = true
}
