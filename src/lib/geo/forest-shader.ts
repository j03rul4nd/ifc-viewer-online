// ─── forest-shader ────────────────────────────────────────────────────────────
// A mountain's woods past the trees that are modelled, painted by the ground itself.
//
// A valley side holds hundreds of thousands of firs: no instance budget covers them, and
// a green mottle over the ground is a carpet and not a wood. Here every pixel of wooded
// ground follows its own line of sight back up through four heights of a stand of cones
// (one per square of a jittered grid), so there are spires, gaps, a lit side and a dark
// one, and a ragged edge over the snow, for no triangle and no draw call at all.
//
// It is an ESTIMATE: where the wood is, the map says; each tree in it is invented.
// Once a tree is smaller than a pixel it settles into the wood's average tone.

/** Spacing of the grid, metres: 260 trees a hectare, a subalpine pine wood. */
export const FIR_CELL_M = 6.2
/** Height of an average tree of the painted wood, metres. */
export const FIR_HEIGHT_M = 13

export const FOREST_PARS = /* glsl */ `
#ifndef FOREST_PARS
#define FOREST_PARS
vec2 firHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.xx + q.yz ) * q.zy ); }
float firNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( firHash( i ).x, firHash( i + vec2( 1, 0 ) ).x, f.x ), mix( firHash( i + vec2( 0, 1 ) ).x, firHash( i + vec2( 1, 1 ) ).x, f.x ), f.y ); }
// m: metres on the plan. V, n, L: to the eye, off the ground and to the sun, as (plan x, plan y, up).
// wood: how wooded it is here, 0..1. snow: how much lies on the boughs. Returns colour and cover.
vec4 firs( vec2 m, vec3 V, vec3 n, vec3 L, float mpp, float wood, float snow, float sunny ) {
	float near = 1.0 - smoothstep( 1.6, 4.2, mpp );
	float stand = firNoise( m / 47.0 ) * 0.6 + firNoise( m / 17.0 + 7.3 ) * 0.4;
	vec3 dark = mix( vec3( 0.010, 0.022, 0.017 ), vec3( 0.020, 0.036, 0.020 ), stand );
	vec3 lit = mix( vec3( 0.046, 0.086, 0.046 ), vec3( 0.088, 0.118, 0.052 ), stand );
	vec3 white = vec3( 0.60, 0.68, 0.80 );
	float face = clamp( dot( n, L ) / max( 0.25, L.z ), 0.0, 1.5 ) * sunny;
	// The wood as one tone: what the cones come to when none can be told from the next.
	vec3 far = mix( dark * 1.25, lit, 0.16 + 0.42 * face );
	far = mix( far, white * ( 0.34 + 0.50 * face ), snow * ( 0.13 + 0.10 * stand ) );
	float farCover = smoothstep( 0.12, 0.62, wood + ( firNoise( m / 9.0 ) - 0.5 ) * 0.55 ) * 0.95;
	if ( near <= 0.0 ) return vec4( far, farCover );
	vec3 acc = vec3( 0.0 );
	float left = 1.0;
	vec2 lean = V.xy / max( 0.20, dot( V, n ) ) * n.z;
	for ( int k = 0; k < 4; k ++ ) {
		float at = 0.86 - float( k ) * 0.25;
		vec2 p = ( m + lean * at * ${FIR_HEIGHT_M.toFixed(1)} ) / ${FIR_CELL_M.toFixed(1)};
		vec2 base = floor( p - 0.5 );
		float best = 9.0, tall = 1.0;
		vec2 off = vec2( 0.0 );
		for ( int j = 0; j < 4; j ++ ) {
			vec2 c = base + vec2( float( j & 1 ), float( j >> 1 ) );
			vec2 h = firHash( c );
			// The edge of a wood thins out tree by tree.
			if ( fract( h.x * 7.31 + h.y * 3.77 ) > smoothstep( 0.05, 0.62, wood ) * 0.97 ) continue;
			vec2 d = p - ( c + 0.5 + ( h - 0.5 ) * 0.72 );
			float t = 0.66 + 0.62 * fract( h.x * 13.7 + h.y * 5.1 );
			// Width of the cone at this height, in tiers.
			float r = 0.47 * max( 0.0, 1.0 - at / t ) * ( 1.0 + 0.16 * sin( at * 34.0 ) );
			float e = length( d ) - r;
			if ( e < best ) { best = e; off = d; tall = t; }
		}
		float soft = max( 0.03, mpp / ${FIR_CELL_M.toFixed(1)} * 0.55 );
		float hit = ( 1.0 - smoothstep( -soft, soft, best ) ) * step( at, tall );
		if ( hit > 0.0 ) {
			vec2 out2 = normalize( off + 1e-4 );
			float lam = clamp( dot( normalize( vec3( out2, 0.42 ) ), L ) * 1.25 + 0.12, 0.0, 1.0 ) * sunny;
			float up = clamp( at / tall, 0.0, 1.0 );
			vec3 c = mix( dark, lit, lam * mix( 0.30, 1.0, up ) + 0.06 );
			c = mix( c, white * ( 0.36 + 0.80 * lam ), snow * smoothstep( 0.25, 0.95, up + ( fract( tall * 91.7 ) - 0.5 ) * 0.35 ) * 0.52 );
			acc += left * hit * c;
			left *= 1.0 - hit;
		}
	}
	// Under the trees: their own shade, on snow or on needles.
	float shade = smoothstep( 0.08, 0.6, wood );
	vec4 close = vec4( acc / max( 1e-3, 1.0 - left ), 1.0 - left );
	vec3 floorTone = mix( dark * 1.7, vec3( 0.17, 0.24, 0.38 ) * ( 0.8 + 0.5 * face ), snow * 0.8 );
	float under = shade * 0.62 * left;
	close.rgb = ( close.rgb * close.a + floorTone * under ) / max( 1e-3, close.a + under );
	close.a += under;
	return mix( vec4( far, farCover ), close, near );
}
#endif
`
