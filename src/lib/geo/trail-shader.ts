// ─── trail-shader ─────────────────────────────────────────────────────────────
// Paths, forest tracks and named routes, painted by the mountain's own ground (see
// ski-ground-shader) from the picture trail-field makes. No triangles, so nothing floats
// over a hollow, nothing sinks and nothing fights the ground for its pixels.
//
// Summer: worn earth, gravel, two wheel tracks with grass between them, planks, wooden
// steps. Winter: a path under snow is a hint of a trough; a route people climb on skis or
// snowshoes is a track. A named route carries its line, as wide as the eye needs.

import * as THREE from 'three'
import { MAX_TRAIL_LOOKS, TRAIL_LAP_M, TRAIL_REACH_M, type TrailField } from './trail-field'

const none = (): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1)
  t.needsUpdate = true
  return t
}

export const TRAILS = {
  uTrail: { value: none() as THREE.Texture },
  /** Corner x and z, metres a texel, texels a side; 0 = no trails. */
  uTrailAt: { value: new THREE.Vector4(0, 0, 1, 0) },
  /** Half width; what it is made of; winter use; how plainly it is seen. */
  uTrailLook: { value: Array.from({ length: MAX_TRAIL_LOOKS }, () => new THREE.Vector4()) },
  /** The line of a named route, linear; w = 0: none, 1: walked, 2: on skis. */
  uTrailLine: { value: Array.from({ length: MAX_TRAIL_LOOKS }, () => new THREE.Vector4()) },
}

/** Order the shader knows the grounds by. */
const GROUNDS = ['snow', 'earth', 'gravel', 'grass', 'rock', 'wood', 'paved'] as const
const STEPS = 7, TRACK = 10

export function showTrails(f: TrailField | null): void {
  if (TRAILS.uTrail.value.image && (TRAILS.uTrail.value.image as { width: number }).width > 1) TRAILS.uTrail.value.dispose()
  if (!f || f.looks.length === 0) { TRAILS.uTrail.value = none(); TRAILS.uTrailAt.value.set(0, 0, 1, 0); return }
  const t = new THREE.DataTexture(f.data, f.n, f.n, THREE.RGBAFormat, THREE.UnsignedByteType)
  t.minFilter = t.magFilter = THREE.NearestFilter
  t.needsUpdate = true
  TRAILS.uTrail.value = t
  TRAILS.uTrailAt.value.set(f.x0, f.z0, f.cell, f.n)
  const c = new THREE.Color()
  f.looks.forEach((l, i) => {
    const made = l.way === 'steps' ? STEPS : GROUNDS.indexOf(l.ground) + (l.way === 'track' ? TRACK : 0)
    TRAILS.uTrailLook.value[i].set(l.halfM, made, l.winterUse === 'skis' ? 2 : l.winterUse === 'feet' ? 1 : 0, l.seen)
    if (l.line) { c.set(l.line); TRAILS.uTrailLine.value[i].set(c.r, c.g, c.b, l.way === 'ski' || l.winterUse === 'skis' ? 2 : 1) } else TRAILS.uTrailLine.value[i].set(0, 0, 0, 0)
  })
}

/** GLSL. Needs `skiNoise`, `skiHash`. */
export const TRAIL_PARS = /* glsl */ `
uniform sampler2D uTrail;
uniform vec4 uTrailAt;
uniform vec4 uTrailLook[ ${MAX_TRAIL_LOOKS} ];
uniform vec4 uTrailLine[ ${MAX_TRAIL_LOOKS} ];
// Metres off the middle (left and right told apart), metres walked, which look (−1 = none); and the way it runs.
struct Trod { float off; float along; int look; vec2 run; };
Trod trailAt( vec2 m ) {
	Trod r = Trod( 99.0, 0.0, -1, vec2( 1.0, 0.0 ) );
	if ( uTrailAt.w < 1.0 ) return r;
	vec2 p = ( m - uTrailAt.xy ) / uTrailAt.z - 0.5, f0 = floor( p ), f = p - f0;
	if ( min( p.x, p.y ) < 0.0 || max( p.x, p.y ) > uTrailAt.w - 2.0 ) return r;
	float off[ 4 ]; vec2 run[ 4 ];
	int best = -1; float walk = 0.0;
	for ( int k = 0; k < 4; k ++ ) {
		vec2 t = f0 + vec2( float( k & 1 ), float( k >> 1 ) );
		vec4 s = floor( texelFetch( uTrail, ivec2( t ), 0 ) * 255.0 + 0.5 );
		off[ k ] = 99.0; run[ k ] = vec2( 1.0, 0.0 );
		if ( s.a < 0.5 ) continue;
		float a = s.g * ${(Math.PI * 2 / 256).toFixed(7)};
		vec2 u = vec2( cos( a ), sin( a ) ), c = m - uTrailAt.xy - ( t + 0.5 ) * uTrailAt.z;
		off[ k ] = dot( c, vec2( -u.y, u.x ) ) + ( s.r - 128.0 ) * ${(TRAIL_REACH_M / 127).toFixed(6)};
		run[ k ] = u;
		if ( abs( off[ k ] ) < abs( r.off ) ) { best = k; r.off = off[ k ]; r.run = u; r.look = int( s.a ) - 1; r.along = dot( c, u ) + s.b * ${(TRAIL_LAP_M / 256).toFixed(4)}; }
	}
	if ( best < 0 ) return r;
	// The four texels know four short lines of one bend: their mean is the bend.
	float sum = 0.0, all = 0.0;
	for ( int k = 0; k < 4; k ++ ) {
		float same = dot( run[ k ], r.run ), o = off[ k ] * sign( same );
		if ( off[ k ] > 90.0 || abs( same ) < 0.55 || abs( o - r.off ) > 1.6 ) continue;
		float w = ( ( k & 1 ) == 1 ? f.x : 1.0 - f.x ) * ( k > 1 ? f.y : 1.0 - f.y ) + 1e-3;
		sum += o * w; all += w;
	}
	if ( all > 0.0 ) r.off = sum / all;
	return r;
}
// The ground with the path on it. c: the ground there, lit; light: how lit the place is, 0..1.2;
// fall: sun across the slope (plan). under: how much snow lies.
vec3 trailGround( vec3 c, Trod t, vec2 m, float mpp, float light, vec2 sun, float under ) {
	if ( t.look < 0 ) return c;
	vec4 k = uTrailLook[ t.look ];
	float track = step( 9.5, k.y ), made = k.y - ${TRACK.toFixed(1)} * track, d = abs( t.off );
	float aa = max( 0.06, mpp * 0.75 ), half0 = max( k.x, mpp * 0.55 ), soft = smoothstep( 0.7, 0.05, mpp );
	float edge = ( skiNoise( m / 0.7 ) - 0.5 ) * 0.5 * k.x * soft + ( skiNoise( m / 4.1 ) - 0.5 ) * 0.35 * k.x;
	float fades = 1.0 - smoothstep( 3.0, 9.0, mpp );
	// Summer.
	if ( under < 0.99 && made > 0.5 ) {
		float on = 1.0 - smoothstep( half0 - aa, half0 + aa, d + ( made > 4.5 ? 0.0 : edge ) );
		float g1 = skiNoise( m / 0.35 ), g2 = skiNoise( m / 1.7 );
		vec3 dirt = made < 1.5 ? mix( vec3( 0.235, 0.165, 0.105 ), vec3( 0.36, 0.275, 0.185 ), g2 )
			: made < 2.5 ? mix( vec3( 0.36, 0.33, 0.285 ), vec3( 0.50, 0.465, 0.40 ), g1 * soft + ( 1.0 - soft ) * 0.5 )
			: made < 3.5 ? c * vec3( 1.20, 1.08, 0.86 )
			: made < 4.5 ? mix( vec3( 0.27, 0.26, 0.245 ), vec3( 0.46, 0.445, 0.41 ), smoothstep( 0.35, 0.6, skiNoise( m / 0.55 ) ) )
			: made < 6.5 && made > 5.5 ? vec3( 0.30, 0.30, 0.295 ) : vec3( 0.33, 0.235, 0.145 );
		dirt *= mix( 0.5, 1.12, light ) * ( 0.92 + 0.16 * g2 );
		if ( track > 0.5 && made < 5.5 ) {
			// Two wheels wear it, the middle keeps its grass.
			float mid = 1.0 - smoothstep( 0.22, 0.42, d ), rut = 1.0 - smoothstep( 0.0, 0.32, abs( d - 0.78 ) );
			dirt *= 1.0 - 0.16 * rut * soft;
			on *= 1.0 - 0.72 * mid * soft * ( 0.6 + 0.4 * g2 );
		}
		if ( made > 4.5 && made < 5.5 ) dirt *= 1.0 - 0.45 * ( 1.0 - smoothstep( 0.02, 0.05 + mpp, abs( fract( t.along / 0.25 ) - 0.5 ) * 0.25 ) ) * soft;
		// A log across the path, and trodden earth behind it.
		if ( made > 6.5 ) { float s = fract( t.along / 0.5 ); dirt *= mix( 1.0, mix( 0.55, 1.18, smoothstep( 0.10, 0.34, s ) ), smoothstep( 0.35, 0.08, mpp ) ); }
		// Trodden lower than the turf: a dark lip on one side.
		float lip = smoothstep( half0 + 0.35, half0, d ) * ( 1.0 - on ) * soft;
		c = mix( c, c * 0.80, lip * ( 1.0 - under ) );
		float shows = made < 3.5 && made > 2.5 ? 0.75 : 1.0;
		c = mix( c, dirt, on * k.w * shows * fades * ( 1.0 - under ) );
	}
	// Winter.
	if ( under > 0.01 ) {
		vec2 across = vec2( -t.run.y, t.run.x );
		// Which bank looks at the sun.
		float wall = dot( across, sun ) * sign( t.off );
		if ( k.z < 0.5 || made > 0.5 ) {
			float w = k.x + 0.35, bank = smoothstep( w * 0.35, w, d ) * ( 1.0 - smoothstep( w, w * 1.9 + 0.3, d ) );
			float seen = under * k.w * ( 1.0 - smoothstep( 0.8, 3.2, mpp ) ) * ( track > 0.5 ? 1.0 : 0.75 );
			c *= 1.0 - seen * ( bank * wall * 0.34 + ( 1.0 - smoothstep( 0.0, w, d ) ) * 0.035 );
		}
		if ( k.z > 0.5 ) {
			// Trodden: two grooves for skis, a stitched trench for snowshoes; one blue line from further off.
			float trench = 1.0 - smoothstep( 0.38, 0.62 + mpp, d );
			float close = smoothstep( 0.12, 0.04, mpp ), groove = k.z > 1.5 ? 1.0 - smoothstep( 0.035, 0.075, abs( d - 0.13 ) )
				: 1.0 - smoothstep( 0.10, 0.17, length( vec2( t.off - ( fract( t.along ) < 0.5 ? 0.16 : -0.16 ), ( fract( t.along * 2.0 ) - 0.5 ) * 0.42 ) ) );
			vec3 cold = c * vec3( 0.66, 0.76, 0.92 );
			c = mix( c, cold, under * mix( trench * 0.75, max( trench * 0.28, groove ), close ) * ( 1.0 - smoothstep( 2.0, 6.0, mpp ) ) );
		}
	}
	return c;
}
// The line of a named route over whatever is drawn there. w: its cover. under: how much snow
// lies: a summer path is not what one follows then, and its line steps back.
vec4 trailLine( Trod t, float mpp, float under ) {
	if ( t.look < 0 ) return vec4( 0.0 );
	vec4 l = uTrailLine[ t.look ];
	if ( l.w < 0.5 ) return vec4( 0.0 );
	float d = abs( t.off ), wide = clamp( ( l.w > 1.5 ? 0.8 : 1.15 ) * mpp, 0.35, 5.0 );
	float show = smoothstep( 0.22, 0.60, mpp ) * ( 1.0 - smoothstep( 9.0, 16.0, mpp ) );
	float lap = exp2( clamp( ceil( log2( 15.0 * mpp ) ), 1.0, 5.0 ) ), dash = abs( fract( t.along / lap ) - 0.5 ) * 2.0;
	// On foot a line of long dashes, on skis one that never breaks.
	float on = l.w > 1.5 ? 1.0 : smoothstep( 0.24, 0.32, dash );
	float ink = ( 1.0 - smoothstep( wide - mpp * 0.6, wide + mpp * 0.6, d ) ) * on;
	float rim = ( 1.0 - smoothstep( wide * 1.7 - mpp * 0.6, wide * 1.7 + mpp * 0.6, d ) ) * 0.5 * ( 1.0 - under );
	return vec4( mix( vec3( 0.93 ), l.rgb, ink ), max( ink, rim ) * show * ( l.w > 1.5 ? 1.0 : 1.0 - 0.75 * under ) );
}
`
