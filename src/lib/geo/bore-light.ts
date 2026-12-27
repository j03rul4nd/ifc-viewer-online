// ─── bore-light ──────────────────────────────────────────────────────────────
// THE LIGHT OF A LONG BORE, from its rows of lamps and not from a grid.
//
// A station is worked out cell by cell (room-light-bake). In a tunnel of hundreds
// of metres the cells came out as large as a lamp, and the vault, which runs
// slanting through them, wore their squares. But a bore is the simplest room
// there is: rows of lamps along a line. Where they hang, how far apart and how
// close together, metre by metre, is a short table; the light of a row on a wall
// is a formula. Nothing in between is sampled, so nothing can blur.
//
// PURE: no three.js.

/** A lamp: its lowest middle point and its length, metres, in any axes with y up. */
export interface BoreLamp { x: number; y: number; z: number; long: number }

export interface BoreLight {
  /** Turn about y that lays the bore along x: x' = x·cos + z·sin, z' = z·cos − x·sin. */
  cos: number
  sin: number
  /** Low corner of the space it lights, and its size, in the turned axes. */
  min: [number, number, number]
  size: [number, number, number]
  /** `n` stations from end to end, four numbers each: middle of the rows across and their height, from the low corner; half the way between them; lamps per metre, 1 for the usual of this tunnel. */
  n: number
  line: Float32Array
}

/** Before the first lamp and after the last, metres. */
export const BORE_PAD_M = 5
const LONG_M = 60, WIDE_M = 7
/** Lamps this far under the highest of their place light a way out or a room beside the tube. */
const LOW_M = 2.5

export function boreLight(lamps: ReadonlyArray<BoreLamp>): BoreLight | null {
  if (lamps.length < 8) return null
  // The way the lamps go.
  const mx = lamps.reduce((s, p) => s + p.x, 0) / lamps.length, mz = lamps.reduce((s, p) => s + p.z, 0) / lamps.length
  let xx = 0, zz = 0, xz = 0
  for (const p of lamps) { const a = p.x - mx, b = p.z - mz; xx += a * a; zz += b * b; xz += a * b }
  const t = 0.5 * Math.atan2(2 * xz, xx - zz), cos = Math.cos(t), sin = Math.sin(t)
  const all = lamps.map((p) => ({ u: p.x * cos + p.z * sin, v: p.z * cos - p.x * sin, y: p.y, w: Math.max(0.3, p.long) })).sort((a, b) => a.u - b.u)
  const u0 = all[0].u, u1 = all[all.length - 1].u
  if (u1 - u0 < LONG_M) return null
  const near = (u: number, r: number) => all.filter((p) => Math.abs(p.u - u) <= r)
  const hung = all.filter((p) => p.y > Math.max(...near(p.u, 15).map((q) => q.y)) - LOW_M)
  if (hung.length < 8) return null

  const n = Math.min(512, Math.max(16, Math.ceil((u1 - u0 + 2 * BORE_PAD_M) / 1.5))), step = (u1 - u0 + 2 * BORE_PAD_M) / (n - 1)
  const line = new Float32Array(n * 4), first = hung[0].u, last = hung[hung.length - 1].u
  for (let i = 0; i < n; i++) {
    const u = u0 - BORE_PAD_M + i * step, at = Math.min(last, Math.max(first, u))
    // A line through the lamps round here: the bore may bend and climb.
    let reach = 8, s = 0, su = 0, suu = 0, sv = 0, suv = 0, sy = 0, suy = 0
    for (; ; reach *= 2) {
      s = su = suu = sv = suv = sy = suy = 0
      let far = 0
      for (const p of hung) { const d = p.u - at; if (Math.abs(d) > 2.5 * reach) continue; const w = p.w * Math.exp(-(d * d) / (2 * reach * reach)); s += w; su += w * d; suu += w * d * d; sv += w * p.v; suv += w * d * p.v; sy += w * p.y; suy += w * d * p.y; far = Math.max(far, Math.abs(d)) }
      if ((s > 1.5 && suu / s > 4) || reach > 200) break
    }
    const det = s * suu - su * su, slope = (a: number, b: number): number => (det > 1e-6 ? (s * b - su * a) / det : 0)
    const mv = slope(sv, suv), my = slope(sy, suy), c = (sv - mv * su) / s, h = (sy - my * su) / s
    let spread = 0
    for (const p of hung) { const d = p.u - at; if (Math.abs(d) > 2.5 * reach) continue; const w = p.w * Math.exp(-(d * d) / (2 * reach * reach)), e = p.v - c - mv * d; spread += w * e * e; if (Math.abs(d) < 6 && Math.abs(e) > WIDE_M) return null }
    let much = 0
    for (const p of hung) { const d = (p.u - u) / 5; much += p.w * Math.exp(-(d * d) / 2) }
    line.set([c, h, Math.sqrt(spread / s), much / (5 * Math.sqrt(2 * Math.PI))], i * 4)
  }
  let v0 = Infinity, v1 = -Infinity, y0 = Infinity, y1 = -Infinity
  const usual: number[] = []
  for (let i = 0; i < n; i++) {
    v0 = Math.min(v0, line[i * 4]); v1 = Math.max(v1, line[i * 4]); y0 = Math.min(y0, line[i * 4 + 1]); y1 = Math.max(y1, line[i * 4 + 1])
    if (line[i * 4 + 3] > 0.02) usual.push(line[i * 4 + 3])
  }
  usual.sort((a, b) => a - b)
  const one = usual[usual.length >> 1] || 1
  v0 -= 13; v1 += 13; y0 -= 12; y1 += 5
  for (let i = 0; i < n; i++) { line[i * 4] -= v0; line[i * 4 + 1] -= y0; line[i * 4 + 3] /= one }
  return { cos, sin, min: [u0 - BORE_PAD_M, y0, v0], size: [(n - 1) * step, y1 - y0, v1 - v0], n, line }
}

/** The part of the room shader for a bore. `uRoomA` holds the table, `uRoomCells` the size in metres, `uRoomSet.y` which ends are open: 1 the low one, 2 the high one. */
export const BORE_GLSL = /* glsl */`
vec3 boreLit( vec3 albedo, inout float alpha, vec3 world, vec3 n, vec3 eye, vec3 was, bool opened ) {
  vec3 at = ( uRoomGrid * vec4( world, 1.0 ) ).xyz;
  if ( any( lessThan( at, vec3( 0.0 ) ) ) || any( greaterThan( at, vec3( 1.0 ) ) ) ) return was;
  vec3 size = uRoomCells.xyz, p = at * size, N = normalize( mat3( uRoomGrid ) * n * size );
  vec4 row = texture( uRoomA, vec3( at.x, 0.5, 0.5 ) );
  vec2 q = vec2( p.z - row.x, p.y - row.y ), way = N.zy;
  // Day comes in at a mouth and is gone some twenty metres in.
  float lowEnd = p.x - uRoomCells.w, highEnd = size.x - uRoomCells.w - p.x, inside = 1.0, under = 1.0;
  if ( mod( uRoomSet.y, 2.0 ) > 0.5 ) { inside *= smoothstep( -1.0, 18.0, lowEnd ); under *= smoothstep( -4.0, -1.0, lowEnd ); }
  if ( uRoomSet.y > 1.5 ) { inside *= smoothstep( -1.0, 18.0, highEnd ); under *= smoothstep( -4.0, -1.0, highEnd ); }
  // The headwall looks along the road: it is outside.
  if ( abs( N.x ) > 0.8 ) under = min( under, inside );
  // The hill cut away: the back of the lining looks at the sky.
  vec2 middle = vec2( 0.0, -3.4 ) - q;
  if ( opened && length( middle ) > 4.6 && dot( way, middle ) < 0.0 && uRoomGlow <= 0.0 ) return was;
  if ( inside + under <= 0.0 ) return was;
  // Two rows of lamps as two lines of light, and what the walls give back.
  float straight = 0.0, halo = 0.0;
  for ( int i = 0; i < 2; i ++ ) {
    vec2 d = vec2( i == 0 ? -row.z : row.z, 0.0 ) - q;
    float r2 = dot( d, d ) + 0.12, down = max( d.y, 0.0 ) / sqrt( r2 );
    straight += max( dot( way, d ), 0.0 ) / r2 * ( 0.2 + 0.8 * down );
    halo += exp( -r2 * 2.2 );
  }
  // In a niche or a room beside the tube the rows are round the corner.
  straight *= mix( 1.0, 0.25, smoothstep( 6.4, 8.4, length( middle ) ) );
  float light = ( 0.03 + row.w ) * ( straight * 2.5 + 0.4 - 0.07 * way.y );
  light = sqrt( max( light, 0.0 ) );
  light = light * 1.45 / ( 1.0 + 0.45 * light );
  vec3 lamp = uRoomTint.rgb * uRoomTint.a * uRoomSet.z;
  float much = min( row.w, 1.6 );
  vec3 lit = albedo * ( lamp * ( light * 0.74 + halo * 0.35 * much ) + 0.012 );
  bool pane = alpha < 0.95;
  if ( pane ) lit *= 0.35;
  // The road gives the two rows back as two long, soft lines.
  if ( ( N.y > 0.9 || pane ) && uRoomGlow < 0.01 ) {
    vec3 look = normalize( world - eye );
    if ( dot( look, n ) > 0.0 ) n = -n;
    vec3 back = mat3( uRoomGrid ) * reflect( look, n ) * size;
    float f = 0.03 + 0.4 * pow( 1.0 - max( dot( -look, n ), 0.0 ), 3.5 );
    if ( back.y > 0.01 ) {
      float z = q.x + back.z * ( -q.y / back.y ), w = 0.55 + 0.05 * length( world - eye );
      float a = ( z - row.z ) / w, b = ( z + row.z ) / w;
      lit += lamp * f * much * 0.5 * ( exp( -a * a ) + exp( -b * b ) );
    }
    if ( pane ) alpha = clamp( alpha + f * 0.5, 0.0, 1.0 );
  }
  if ( uRoomGlow > 0.0 ) { lit = mix( lit, albedo * mix( vec3( 1.0 ), uRoomTint.rgb, 0.6 ) * ( 0.2 + ( uRoomGlow > 0.99 ? 3.2 : 0.75 ) * min( uRoomTint.a, 1.25 ) * uRoomSet.z ), uRoomGlow ); }
  // Near the mouth day and lamps are both there: the vault never falls darker than its lamps make it.
  return mix( mix( was, max( was, lit ), under ), lit, inside );
}
`
