// ─── platform-material ────────────────────────────────────────────────────────
// WHAT A PLATFORM IS MADE OF, in one material.
//
// Joints, the studs of the tactile strip, the ribs of the roof sheets: all of it
// is too fine to be triangles over kilometres of platform and too regular to be a
// picture. Every vertex says what it belongs to and where on it one is, in
// metres, and the shader does the rest; what gets finer than a pixel fades into
// its mean, so nothing shimmers from afar.
//
// The light under a roof comes from its lamps. By day the roof takes part of the
// sky away and the lamps give a little; after dark they carry the platform. It
// follows the look of the map (facade-shader's window glow), nothing is rebuilt.

import * as THREE from 'three'
import { FACADE_LOOK } from '../facade-shader'
import type { P3, RGB } from '../street-solids'

export const KIND = {
  plain: 0, tiles: 1, edge: 2, tactile: 3, side: 4, soffit: 5, lamp: 6, sheet: 7, skylight: 8, asphalt: 9, concrete: 10, shade: 11, screen: 12, steel: 13, wall: 14, glass: 15,
} as const
export type Kind = typeof KIND[keyof typeof KIND]
/** One lamp to each bay between two posts. */
export const BAY_M = 6

/** Faces that know what they are of and where on it: `u` along, `v` across, `cover` how much roof is over them. */
export class PlatformSoup {
  // Straight into what goes to the card: a large station has a quarter of a million faces.
  private n = 0
  private m = 0
  private room = 4096
  private p = new Float32Array(this.room * 3)
  private o = new Int8Array(this.room * 3)
  private c = new Uint16Array(this.room * 3)
  private l = new Float32Array(this.room * 4)
  private x = new Uint32Array(this.room * 2)
  get triangles(): number { return this.m / 3 }
  get vertices(): number { return this.n }
  get pos(): Float32Array { return this.p.subarray(0, this.n * 3) }
  get look(): Float32Array { return this.l.subarray(0, this.n * 4) }
  get idx(): Uint32Array { return this.x.subarray(0, this.m) }
  /** Unit normals, as they are stored: 127 is one. */
  get nor(): Int8Array { return this.o.subarray(0, this.n * 3) }

  private grow(): void {
    this.room *= 2
    const more = <T extends Float32Array | Int8Array | Uint16Array | Uint32Array>(a: T, size: number): T => { const b = new (a.constructor as new (n: number) => T)(size); b.set(a); return b }
    this.p = more(this.p, this.room * 3); this.o = more(this.o, this.room * 3); this.c = more(this.c, this.room * 3); this.l = more(this.l, this.room * 4); this.x = more(this.x, this.room * 2)
  }
  private vertex(p: P3, n: P3, tone: RGB, kind: Kind, u: number, v: number, cover: number): void {
    const i = this.n * 3, k = this.n * 4
    this.p[i] = p[0]; this.p[i + 1] = p[1]; this.p[i + 2] = p[2]
    this.o[i] = Math.round(n[0] * 127); this.o[i + 1] = Math.round(n[1] * 127); this.o[i + 2] = Math.round(n[2] * 127)
    this.c[i] = Math.min(1, tone[0]) * 65535; this.c[i + 1] = Math.min(1, tone[1]) * 65535; this.c[i + 2] = Math.min(1, tone[2]) * 65535
    this.l[k] = kind; this.l[k + 1] = u; this.l[k + 2] = v; this.l[k + 3] = cover
    this.n++
  }
  /** a→b→c→d anticlockwise seen from outside. `uv` per corner; `cover` for all or per corner. */
  quad(a: P3, b: P3, c: P3, d: P3, tone: RGB, kind: Kind = KIND.plain, uv?: ReadonlyArray<readonly [number, number]>, cover: number | readonly [number, number, number, number] = 0, smooth?: readonly [P3, P3, P3, P3]): void {
    const e = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], f = [d[0] - b[0], d[1] - b[1], d[2] - b[2]]
    const n: P3 = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(n[0], n[1], n[2])
    if (l < 1e-9) return
    n[0] /= l; n[1] /= l; n[2] /= l
    if (this.n + 4 > this.room) this.grow()
    const o = this.n, k = typeof cover === 'number'
    this.vertex(a, smooth ? smooth[0] : n, tone, kind, uv ? uv[0][0] : 0, uv ? uv[0][1] : 0, k ? cover : cover[0])
    this.vertex(b, smooth ? smooth[1] : n, tone, kind, uv ? uv[1][0] : 0, uv ? uv[1][1] : 0, k ? cover : cover[1])
    this.vertex(c, smooth ? smooth[2] : n, tone, kind, uv ? uv[2][0] : 0, uv ? uv[2][1] : 0, k ? cover : cover[2])
    this.vertex(d, smooth ? smooth[3] : n, tone, kind, uv ? uv[3][0] : 0, uv ? uv[3][1] : 0, k ? cover : cover[3])
    const x = this.x, m = this.m
    x[m] = o; x[m + 1] = o + 1; x[m + 2] = o + 2; x[m + 3] = o; x[m + 4] = o + 2; x[m + 5] = o + 3
    this.m += 6
  }
  /** A flat face with an outline of its own that looks down, as a ceiling does. */
  ceiling(ring: ReadonlyArray<{ x: number; y: number }>, holes: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>, z: number, tone: RGB, kind: Kind, cover: number): void {
    const v = (r: ReadonlyArray<{ x: number; y: number }>): THREE.Vector2[] => r.map((p) => new THREE.Vector2(p.x, p.y)), all = [...ring, ...holes.flat()]
    let faces: number[][] = []
    try { faces = THREE.ShapeUtils.triangulateShape(v(ring), holes.map(v)) } catch { return }
    for (const f of faces) {
      const [a, b, c] = f.map((i) => all[i]), turn = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0, t = turn ? [a, c, b] : [a, b, c], q = t.map((p): P3 => [p.x, p.y, z])
      this.quad(q[0], q[1], q[2], q[2], tone, kind, [[t[0].x, t[0].y], [t[1].x, t[1].y], [t[2].x, t[2].y], [t[2].x, t[2].y]], cover)
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.n * 3), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(this.o.slice(0, this.n * 3), 3, true))
    g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, this.n * 3), 3, true))
    g.setAttribute('aLook', new THREE.BufferAttribute(this.l.slice(0, this.n * 4), 4))
    g.setIndex(this.n > 65535 ? new THREE.BufferAttribute(this.x.slice(0, this.m), 1) : new THREE.BufferAttribute(Uint16Array.from(this.idx), 1))
    g.computeBoundingSphere()
    return g
  }
}

const PARS = /* glsl */ `
varying vec4 vLook; varying float vUpN; varying float vMetre;
uniform float uWindowGlow;
float pHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float pNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( pHash( i ), pHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( pHash( i + vec2( 0.0, 1.0 ) ), pHash( i + 1.0 ), f.x ), f.y ); }
/** A line of width w every p metres: 1 on it. Finer than a pixel it is as faint as it is thin. */
float pLine( float x, float p, float w ) { float f = max( fwidth( x ), 1e-5 ), d = abs( fract( x / p + 0.5 ) - 0.5 ) * p; return clamp( ( w * 0.5 + f * 0.5 - d ) / f, 0.0, 1.0 ) * ( 1.0 - smoothstep( 0.2, 0.8, f / p ) ); }
/** The normal of a surface that is h metres out of its plane. */
vec3 pRelief( vec3 n, vec3 at, float h ) {
  vec3 sx = dFdx( at ), sy = dFdy( at ), r1 = cross( sy, n ), r2 = cross( n, sx );
  float det = dot( sx, r1 );
  // Seen along its own plane there is nothing to turn.
  if ( abs( det ) < 1e-18 ) return n;
  return normalize( abs( det ) * n - sign( det ) * ( dFdx( h ) * r1 + dFdy( h ) * r2 ) );
}
`
/** Tone of each thing; leaves its relief in pH and what it gives of light itself in pLit. */
const TONE = /* glsl */ `
  int pKind = int( vLook.x + 0.5 );
  vec2 pAt = vLook.yz;
  float pPix = max( length( fwidth( pAt ) ), 1e-4 ), pH = 0.0, pRough = -1.0, pCover = clamp( vLook.w, 0.0, 1.0 );
  vec3 pLit = vec3( 0.0 );
  float pFine = 1.0 - smoothstep( 0.004, 0.02, pPix ), pMid = 1.0 - smoothstep( 0.03, 0.2, pPix );
  if ( pKind == 1 || pKind == 9 || pKind == 10 ) {
    float big = pNoise( pAt * 0.23 ) * 0.6 + pNoise( pAt * 0.9 + 7.0 ) * 0.4, grit = pHash( floor( pAt * 240.0 ) );
    float worn = 0.93 + 0.14 * big;
    if ( pKind == 1 ) {
      // Tiles of 45 cm; every eighth course across is a movement joint.
      vec2 id = floor( pAt / 0.45 + 0.5 );
      float r = pHash( id ), j = max( pLine( pAt.x, 0.45, 0.007 ), pLine( pAt.y, 0.45, 0.007 ) ), m = pLine( pAt.x, 3.6, 0.014 );
      diffuseColor.rgb *= worn * mix( 1.0, 0.91 + 0.18 * r, pMid ) * ( 1.0 - 0.52 * j - 0.3 * m );
      pH = -0.0022 * max( j, m );
      pRough = 0.5 + 0.22 * big + 0.3 * j;
    } else if ( pKind == 9 ) {
      float j = pLine( pAt.x, 12.0, 0.03 );
      diffuseColor.rgb *= worn * mix( 1.0, 0.86 + 0.28 * grit, pFine ) * ( 1.0 - 0.45 * j );
      pH = 0.0008 * grit * pFine; pRough = 0.92;
    } else {
      float j = max( pLine( pAt.x, 2.4, 0.012 ), pLine( pAt.y - 0.0, 2.4, 0.012 ) );
      diffuseColor.rgb *= worn * mix( 1.0, 0.95 + 0.1 * grit, pFine ) * ( 1.0 - 0.45 * j );
      pH = -0.003 * j; pRough = 0.84;
    }
    // Chewing gum, drips: a platform is walked on.
    vec2 g = floor( pAt * 2.1 ), o = vec2( pHash( g ), pHash( g + 3.7 ) );
    float spot = step( 0.86, pHash( g + 9.1 ) ) * ( 1.0 - smoothstep( 0.010, 0.024, length( fract( pAt * 2.1 ) - o ) / 2.1 ) );
    diffuseColor.rgb *= 1.0 - 0.28 * spot * pMid;
  } else if ( pKind == 2 ) {
    // Edge stones of 90 cm, ribbed where one steps off them.
    float j = pLine( pAt.x, 0.9, 0.01 ), rib = pAt.y < 0.11 ? pLine( pAt.y, 0.022, 0.009 ) : 0.0, r = pHash( vec2( floor( pAt.x / 0.9 + 0.5 ), 3.0 ) );
    diffuseColor.rgb *= ( 0.94 + 0.12 * r ) * ( 1.0 - 0.5 * j ) * ( 1.0 - 0.3 * rib ) * ( 0.9 + 0.16 * pNoise( pAt * vec2( 1.3, 6.0 ) ) );
    pH = -0.003 * max( j, rib ); pRough = 0.8;
  } else if ( pKind == 3 ) {
    // Blocks of 30 cm: five by five studs, and a bar on the side one is safe on.
    vec2 c = vec2( pAt.x, pAt.y ) / 0.3, in1 = fract( c ) * 0.3, id = floor( c );
    float j = max( pLine( pAt.x, 0.3, 0.005 ), pLine( pAt.y, 0.3, 0.005 ) );
    vec2 k = ( fract( ( in1 - 0.012 ) / 0.0555 ) - 0.5 ) * 0.0555;
    float stud = ( 1.0 - smoothstep( 0.0095, 0.0165, length( k ) ) ) * step( in1.y, 0.262 ) * step( 0.012, in1.x ) * step( in1.x, 0.289 );
    float bar = smoothstep( 0.266, 0.270, in1.y ) * ( 1.0 - smoothstep( 0.282, 0.286, in1.y ) ) * step( 0.012, in1.x ) * step( in1.x, 0.288 );
    float top = max( stud, bar ), seen = 1.0 - smoothstep( 0.012, 0.045, pPix );
    diffuseColor.rgb *= ( 0.93 + 0.14 * pHash( id ) ) * ( 1.0 - 0.4 * j ) * mix( 1.0, 0.9 + 0.2 * top, seen );
    // Feet and dirt take the colour off between the studs.
    diffuseColor.rgb *= 1.0 - 0.2 * seen * ( 1.0 - top ) * pNoise( pAt * 5.0 );
    pH = 0.0055 * top * seen - 0.002 * j; pRough = 0.62;
  } else if ( pKind == 4 ) {
    // The wall under the edge: panels of two metres, darker the deeper, streaked by what runs off.
    float j = pLine( pAt.x, 2.0, 0.018 ), run = pNoise( vec2( pAt.x * 3.1, pAt.y * 0.35 ) );
    diffuseColor.rgb *= mix( 1.0, 0.6, smoothstep( 0.1, 1.6, pAt.y ) ) * ( 1.0 - 0.45 * j ) * ( 0.82 + 0.3 * run );
    pH = -0.006 * j; pRough = 0.95;
  } else if ( pKind == 5 || pKind == 7 ) {
    // Folded sheets, their ribs across the platform.
    float w = 0.32, x = fract( pAt.x / w ) - 0.5, seen = 1.0 - smoothstep( 0.12, 0.45, fwidth( pAt.x ) / w );
    float rib = smoothstep( 0.10, 0.17, abs( x ) ) * ( 1.0 - smoothstep( 0.33, 0.40, abs( x ) ) ) * 0.5 + smoothstep( 0.33, 0.40, abs( x ) );
    pH = 0.055 * rib * seen; pRough = 0.62;
    if ( pKind == 5 ) diffuseColor.rgb *= mix( 0.86, 0.66 + 0.4 * rib, seen );
    else {
      float dirt = pNoise( vec2( pAt.x * 1.7, pAt.y * 0.3 ) ) * 0.6 + pNoise( pAt * 0.21 ) * 0.4;
      diffuseColor.rgb *= mix( 0.9, 0.78 + 0.24 * rib, seen ) * ( 0.80 + 0.32 * dirt );
    }
  } else if ( pKind == 6 ) {
    pLit = diffuseColor.rgb * mix( 0.85, 2.4, uWindowGlow );
  } else if ( pKind == 8 ) {
    float rib = pLine( pAt.x, 0.2, 0.012 );
    diffuseColor.rgb *= 1.0 - 0.3 * rib;
    pLit = vUpN < 0.0 ? diffuseColor.rgb * 0.75 * ( 1.0 - uWindowGlow ) * ( 1.0 - 0.3 * rib ) : diffuseColor.rgb * 0.5 * uWindowGlow;
    pRough = 0.3;
  } else if ( pKind == 11 ) {
    // The shade under what stands on the floor: v from its middle to its rim.
    diffuseColor = vec4( 0.02, 0.02, 0.022, 0.5 * pow( clamp( 1.0 - pAt.y, 0.0, 1.0 ), 1.4 ) * max( 0.45, pCover ) );
  } else if ( pKind == 12 ) {
    pLit = diffuseColor.rgb * mix( 0.45, 0.8, uWindowGlow );
    pRough = 0.25;
  } else if ( pKind == 13 ) {
    pRough = 0.36;
  } else if ( pKind == 14 ) {
    float j = max( pLine( pAt.x, 1.2, 0.008 ), pLine( pAt.y, 1.2, 0.008 ) );
    diffuseColor.rgb *= ( 1.0 - 0.4 * j ) * ( 0.95 + 0.08 * pHash( floor( pAt / 1.2 + 0.5 ) ) );
    pH = -0.002 * j; pRough = 0.45;
  } else if ( pKind == 15 ) {
    // Doors of glass: dark by day, the hall behind them lit at night.
    pRough = 0.08;
    pLit = vec3( 1.0, 0.86, 0.64 ) * ( 0.03 + 0.55 * uWindowGlow ) * ( 0.55 + 0.45 * pNoise( pAt * vec2( 0.7, 1.1 ) ) );
  }
`
const LIGHT = /* glsl */ `
  {
    // For every pixel: a derivative asked for on some of a block only is not one.
    normal = pRelief( normal, -vViewPosition, pH * vMetre );
    // Under the lamps, a row of them to every bay.
    float bay = mod( vLook.y, ${BAY_M.toFixed(1)} ) - ${(BAY_M / 2).toFixed(1)};
    float pool = pKind == 0 || pKind >= 11 ? 0.9 : 0.72 + 0.36 * exp( -bay * bay / 3.4 );
    float faces = 0.62 + 0.38 * vUpN, level = mix( 0.34, 0.95, uWindowGlow );
    // From below the sheets get what the floor throws back.
    if ( pKind == 5 ) { faces = 0.75; pool = 0.9; }
    totalEmissiveRadiance += pLit + diffuseColor.rgb * vec3( 1.0, 0.945, 0.85 ) * pCover * level * pool * faces;
  }
`

/** The one material of all platforms. `copies`: for what stands on them, whose cover is the copy's. */
export function platformMaterial(copies = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, ...(copies ? { transparent: true } : {}) })
  m.name = copies ? 'osm-platform-things' : 'osm-platform'
  m.customProgramCacheKey = () => `${m.name}-5`
  m.onBeforeCompile = (s) => {
    s.uniforms.uWindowGlow = FACADE_LOOK.uWindowGlow
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 aLook; ${copies ? 'attribute float aCover;' : ''} varying vec4 vLook; varying float vUpN; varying float vMetre;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        // The map is drawn in its own units: how long a metre is in them, for the reliefs.
        vMetre = length( ( modelViewMatrix * vec4( 0.0, 0.0, 1.0, 0.0 ) ).xyz );
        vLook = aLook; vec3 upN = objectNormal;
        ${copies ? 'vLook.w *= aCover; upN = mat3( instanceMatrix ) * upN;' : ''}
        vUpN = normalize( upN ).z;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${TONE}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = pRough < 0.0 ? roughness : pRough;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${LIGHT}`)
      // What the roof keeps off: the sky, not the sun, which has its shadows.
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= 1.0 - 0.42 * pCover;
        // Steelwork hangs from the sheets it is in the shade of: no shadow map tells those apart.
        if ( pKind == 5 || pKind == 13 ) { float pUnder = 1.0 - smoothstep( 0.45, 0.8, pCover ); reflectedLight.directDiffuse *= pUnder; reflectedLight.directSpecular *= pUnder; } reflectedLight.indirectSpecular *= 1.0 - 0.65 * pCover;`)
  }
  return m
}
