// ─── forest-shader ────────────────────────────────────────────────────────────
// A mountain's woods past the trees that are modelled, painted by the ground itself.
//
// A valley side holds hundreds of thousands of firs: no instance budget covers them, and
// a green mottle over the ground is a carpet and not a wood. Here every pixel of wooded
// ground walks its own line of sight down through a height map of a fir wood (forest-tile),
// so there are spires, gaps, a lit side and a dark one, for no triangle and no draw call.
//
// It is an ESTIMATE: where the wood is, the map says; each tree in it is invented.
// Once a tree is smaller than a pixel it settles into the wood's average tone.

import * as THREE from 'three'
import { MOUNTAIN, MOUNTAIN_PARS, MOUNTAINS_OFF } from './mountain-relief'
import { FOREST_TILE_M, FOREST_TILE_PX, FOREST_TOP_M, birchTile, forestTile } from './forest-tile'

/** `uFirRound`: middle (world x, z) and reach of the wood that stands as modelled trees; 0 = none. */
export const FOREST = {
  uFirTile: { value: null as THREE.Texture | null },
  uFirRound: { value: new THREE.Vector3(0, 0, 0) },
  uFirSun: { value: new THREE.Vector3(0, 1, 0) },
  uFirTint: { value: new THREE.Color(1, 1, 1) },
  uFirSnow: { value: 0 },
  /** 0..1: how deep the snow lies on the boughs (woods-by-region `deepSnow`). */
  uFirPowder: { value: 0 },
  /** 1 while the ski ground paints the woods itself: the summer ground leaves them alone. */
  uFirApart: { value: 0 },
  uFirOn: { value: MOUNTAINS_OFF ? 0 : 1 },
}

/** The look's sun, and what it does to the map's paint. */
export function lightForest(toSun: THREE.Vector3, tint: THREE.ColorRepresentation): void {
  FOREST.uFirSun.value.copy(toSun).normalize()
  FOREST.uFirTint.value.set(tint)
}

/** Made when the first mountain ground is; kept, like the look's other small textures. */
export function readyForest(): void {
  if (FOREST.uFirTile.value) return
  // Two squares on one shelf: firs, birches.
  const firs = forestTile(), both = new Uint8Array(firs.length * 2)
  both.set(firs); both.set(birchTile(), firs.length)
  const t = new THREE.DataArrayTexture(both, FOREST_TILE_PX, FOREST_TILE_PX, 2)
  t.format = THREE.RGBAFormat
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  FOREST.uFirTile.value = t
}

export const FOREST_PARS = /* glsl */ `
#ifndef FOREST_PARS
#define FOREST_PARS
#define FIR_DARK vec3( 0.009, 0.020, 0.015 )
#define FIR_LIT vec3( 0.050, 0.092, 0.046 )
#define FIR_WHITE vec3( 0.62, 0.70, 0.82 )
uniform highp sampler2DArray uFirTile;
uniform float uFirPowder;
uniform float uFirOn;
uniform float uFirApart;
uniform vec3 uFirRound;
float firHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float firNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( firHash( i ), firHash( i + vec2( 1, 0 ) ), f.x ), mix( firHash( i + vec2( 0, 1 ) ), firHash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
// How much of the painted wood shows at a place: none where the trees stand as models.
float firPainted( vec3 world ) { return uFirRound.z < 1.0 ? 1.0 : smoothstep( 0.62, 0.86, distance( world.xz, uFirRound.xy ) / uFirRound.z ); }
// m: metres on the plan, gx/gy its change per pixel. V, n, L: to the eye, off the ground and to
// the sun, as (plan x, plan y, up). wood: how wooded, 0..1. snow: on the boughs. pale: share of
// birches, bare while there is snow. Colour and cover.
vec4 firs( vec2 m, vec2 gx, vec2 gy, vec3 V, vec3 n, vec3 L, float mpp, float wood, float snow, float sunny, float pale ) {
	float near = uFirOn * ( 1.0 - smoothstep( 3.0, 8.0, mpp ) );
	float stand = firNoise( m / 61.0 ) * 0.6 + firNoise( m / 19.0 + 7.3 ) * 0.4;
	vec3 dark = mix( FIR_DARK, vec3( 0.017, 0.030, 0.017 ), stand );
	vec3 lit = mix( FIR_LIT, vec3( 0.100, 0.128, 0.054 ), stand );
	vec3 white = FIR_WHITE;
	float face = clamp( dot( n, L ) / max( 0.25, L.z ), 0.0, 1.5 ) * sunny;
	// The wood as one tone: what the trees come to when none can be told from the next.
	float clump = mix( firNoise( m / 34.0 + 3.1 ), firNoise( m / 13.0 ), 1.0 - smoothstep( 6.0, 16.0, mpp ) );
	vec3 far = mix( dark * 1.2, lit, 0.04 + 0.36 * face * ( 0.5 + 0.9 * clump ) );
	far = mix( far, white * ( 0.16 + 0.55 * face ), snow * ( 0.02 + 0.13 * clump ) );
	far = mix( far, white * ( 0.30 + 0.62 * face ), snow * uFirPowder * ( 0.26 + 0.34 * clump ) );
	float farCover = smoothstep( 0.12, 0.62, wood + ( firNoise( m / 9.0 ) - 0.5 ) * 0.55 ) * 0.96;
	// Birches in stands among the firs; where two stands meet the trees mix one by one.
	float bare = smoothstep( 0.08, 0.4, snow ), birch = 0.0, mixed = 0.0;
	if ( pale > 0.01 ) {
		float grove = firNoise( m / 47.0 + 11.7 ) * 0.5 + firNoise( m / 11.0 + 2.1 ) * 0.5, at0 = mix( 0.20, 0.80, pale );
		mixed = clamp( 0.5 + ( at0 - grove ) * 3.2, 0.05, 0.95 );
		birch = smoothstep( 0.15, 0.85, mixed );
		// Bare crowns: a warm grey haze the snow shows through. In leaf: a lighter, yellower green.
		vec3 haze = mix( vec3( 0.112, 0.097, 0.092 ), vec3( 0.325, 0.292, 0.272 ), clamp( 0.18 + 0.5 * face + 0.35 * ( clump - 0.5 ), 0.0, 1.0 ) );
		vec3 leaf = mix( vec3( 0.028, 0.048, 0.014 ), vec3( 0.150, 0.215, 0.060 ), 0.10 + 0.50 * face * ( 0.5 + 0.9 * clump ) );
		far = mix( far, mix( leaf, haze, bare ), birch );
		farCover *= mix( 1.0, mix( 1.0, 0.60 + 0.20 * clump, bare ), birch );
	}
	if ( near <= 0.0 ) return vec4( far, farCover );
	vec2 lean = V.xy / max( 0.24, dot( V, n ) );
	float reach = length( lean );
	lean *= min( 1.0, 2.6 / max( reach, 1e-3 ) ) * ${FOREST_TOP_M.toFixed(1)} / ${FOREST_TILE_M.toFixed(1)};
	vec2 at = m / ${FOREST_TILE_M.toFixed(1)}, dx = gx / ${FOREST_TILE_M.toFixed(1)}, dy = gy / ${FOREST_TILE_M.toFixed(1)};
	float keep = smoothstep( 0.24, 0.62, wood ) * 1.02;
	// Down the line of sight from the tree tops, then half way back twice or three times.
	// Steps of about two pixels: from the air seven do, and this is the whole screen of a small card.
	float count = clamp( floor( ${FOREST_TOP_M.toFixed(1)} / ( 1.6 * mpp ) ), 7.0, 11.0 );
	float h = 1.0, step1 = 1.0 / count, hit = 0.0, shelf = step( 0.5, mixed );
	vec4 t = vec4( 0.0 );
	for ( int k = 0; k < 11; k ++ ) {
		if ( float( k ) >= count ) break;
		h -= step1;
		t = textureGrad( uFirTile, vec3( at + lean * h, shelf ), dx, dy );
		if ( t.r > h && t.g < keep && t.r > 0.03 ) { hit = 1.0; break; }
	}
	vec3 floorTone = mix( dark * 1.5, vec3( 0.13, 0.19, 0.32 ) * ( 0.75 + 0.5 * face ), snow * 0.8 );
	vec4 close = vec4( floorTone, 0.66 * smoothstep( 0.24, 0.62, wood ) * mix( 1.0, 1.0 - 0.72 * bare, birch ) );
	if ( hit > 0.5 ) {
		float lo = h, hi = h + step1;
		for ( int k = 0; k < 3; k ++ ) {
			if ( k == 2 && mpp > 1.0 ) break;
			float md = 0.5 * ( lo + hi );
			vec4 s = textureGrad( uFirTile, vec3( at + lean * md, shelf ), dx, dy );
			if ( s.r > md && s.g < keep ) { lo = md; t = s; } else hi = md;
		}
		vec2 side = ( t.ba - 0.502 ) * 2.0;
		float lam = clamp( dot( normalize( vec3( side, 0.55 ) ), L ) * 1.15 + 0.10, 0.0, 1.0 ) * sunny;
		// Down between the trees the light is the sky's only.
		float up = smoothstep( 0.10, 0.62, lo );
		float own = fract( t.g * 17.3 );
		vec3 c = mix( dark, lit * ( 0.75 + 0.6 * own ), ( lam * 0.95 + 0.07 ) * mix( 0.25, 1.0, up ) );
		c = mix( c, white * ( 0.28 + 0.85 * lam ), snow * up * smoothstep( mix( 0.95, 1.55, uFirPowder ), 0.15, length( side ) ) * mix( mix( 0.16, 0.62, own ), mix( 0.70, 0.95, own ), uFirPowder ) );
		close = vec4( c, 1.0 );
		if ( mixed > 0.0 && fract( t.g * 43.7 ) < mixed ) {
			vec3 leaf = mix( vec3( 0.022, 0.040, 0.012 ), vec3( 0.155, 0.225, 0.062 ) * ( 0.78 + 0.5 * own ), ( lam * 0.95 + 0.07 ) * mix( 0.35, 1.0, up ) );
			// Twigs, denser and darker towards the heart of the crown; hoar frost on some.
			vec3 twig = mix( vec3( 0.090, 0.075, 0.069 ), vec3( 0.245, 0.215, 0.202 ), lam * 0.8 + 0.25 * own );
			twig = mix( twig, white * ( 0.45 + 0.5 * lam ), 0.16 * uFirPowder * own );
			close = vec4( mix( leaf, twig, bare ), mix( 1.0, ( 0.62 + 0.30 * smoothstep( 1.0, 0.3, length( side ) ) ) * mix( 1.0, 0.45 + 0.75 * firNoise( ( at + lean * lo ) * vec2( 260.0, 260.0 ) ), 1.0 - smoothstep( 0.25, 0.8, mpp ) ), bare ) );
		}
	}
	return mix( vec4( far, farCover ), close, near );
}
#endif
`

/**
 * The modelled trees in the same light and colours. Unlit on purpose: lit by the scene's
 * lamps they came out blue beside the wood the ground paints.
 */
export function firMaterial(trunk: boolean, boughs = false): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ name: trunk ? 'fir-trunk' : boughs ? 'fir-boughs' : 'fir-crown', side: trunk ? THREE.FrontSide : THREE.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    readyForest()
    Object.assign(shader.uniforms, FOREST, MOUNTAIN)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFirW;\nvarying vec3 vFirN;\nvarying vec2 vFirOwn;')
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
	mat4 firAt = modelMatrix;
	#ifdef USE_INSTANCING
	firAt = modelMatrix * instanceMatrix;
	#endif
	vFirW = ( firAt * vec4( transformed, 1.0 ) ).xyz;
	// Crowns are taller than wide: squared scale puts the normals right.
	vec3 firS = vec3( dot( firAt[ 0 ].xyz, firAt[ 0 ].xyz ), dot( firAt[ 1 ].xyz, firAt[ 1 ].xyz ), dot( firAt[ 2 ].xyz, firAt[ 2 ].xyz ) );
	vFirN = mat3( firAt ) * ( normal / firS );
	vec3 firO = firAt[ 3 ].xyz;
	vFirOwn = vec2( fract( sin( dot( floor( firO.xz * 4.0 ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ), position.y );`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFirW;\nvarying vec3 vFirN;\nvarying vec2 vFirOwn;\nuniform vec3 uFirSun;\nuniform vec3 uFirTint;\nuniform float uFirSnow;\n${MOUNTAIN_PARS}\n${FOREST_PARS}`)
      .replace('#include <opaque_fragment>', /* glsl */ `{
	vec3 n = normalize( vFirN );
	float sunny = mix( 0.35, 1.0, mtnSun( vFirW ) );
	float lam = clamp( dot( n, uFirSun ) * 1.15 + 0.10, 0.0, 1.0 ) * sunny;
	${trunk ? 'vec3 c = vec3( 0.105, 0.066, 0.042 ) * ( 0.35 + 0.9 * lam );' : `// Close by, needles: a grain over the boughs. Darker down in the crown.
	float needles = 1.0 - smoothstep( 40.0, 160.0, distance( vFirW, cameraPosition ) );
	vec2 bough = vec2( atan( n.x, n.z ) * 9.0, vFirW.y * 2.6 );
	float grain = ( firNoise( bough + vFirOwn.x * 40.0 ) * 0.55 + firNoise( bough * vec2( 5.0, 2.6 ) ) * 0.45 - 0.5 ) * needles;
	float up = smoothstep( -0.1, 0.7, vFirOwn.y + grain * 0.3 );
	vec3 lit = mix( FIR_LIT, vec3( 0.100, 0.128, 0.054 ), 0.7 * vFirOwn.x ) * ( 1.0 + 0.8 * grain );
	vec3 c = mix( FIR_DARK, lit, ( lam * 0.95 + 0.12 ) * mix( 0.4, 1.0, up ) );
	float lies = uFirSnow * smoothstep( 0.16, 0.62, n.y + 0.22 * up + grain * 0.9 ) * mix( 0.5, 1.0, up ) * mix( 0.45, 0.95, vFirOwn.x )${boughs ? ' * 0.62' : ''}; // Boughs lie flatter than a cone: the same share of white as the tree behind.
	lies = mix( lies, uFirSnow * smoothstep( 0.02, 0.42, n.y + 0.25 * up + grain * 0.7 ) * mix( 0.72, 1.0, up ) * mix( 0.82, 1.0, vFirOwn.x ), uFirPowder );
	${boughs ? '// The snow lies in cushions on the boughs: needles show at the rim and underneath.\n\tif ( uFirPowder > 0.0 ) lies = mix( lies, gl_FrontFacing ? uFirSnow * smoothstep( 0.38, 0.62, n.y + grain * 0.32 ) : 0.0, uFirPowder );\n\tif ( ! gl_FrontFacing ) c *= mix( 1.0, 0.55, uFirPowder );' : ''}
	c = mix( c, FIR_WHITE * ( mix( 0.42, 0.58, uFirPowder ) + mix( 0.95, 0.80, uFirPowder ) * lam ), lies );`}
	outgoingLight = c * uFirTint;
}
#include <opaque_fragment>`)
  }
  mat.customProgramCacheKey = () => mat.name
  return mat
}
