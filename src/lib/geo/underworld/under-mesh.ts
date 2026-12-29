// ─── under-mesh ───────────────────────────────────────────────────────────────
// The materials of the world under the street, and the dark it stands in.
//
// Five draw calls for all of it: what is solid, what is glass, the edges, a faint
// grid under the deepest rails and the lights of the trains. What is far, off the chosen floor or of
// another line sinks into the dark by a uniform: nothing is built again.

import * as THREE from 'three'
import type { Soup, UnderPlan } from './under-plan'

/** The dark: up towards the street, level, and down. */
export const DARK = { up: 0x30475c, level: 0x17242f, down: 0x0b131b } as const
export const MAX_GLOWS = 14
/** Stations whose light reaches the glass round them. */
export const MAX_LAMPS = 8
/** Nothing of the city is drawn after this; what is under the street comes over its curtain. */
const OVER = 5000

export interface UnderUniforms {
  uNear: { value: number }; uFar: { value: number }; uDark: { value: THREE.Color }
  uLine: { value: number }; uFloor: { value: number }; uFloorOn: { value: number }; uShow: { value: number }
  uStreet: { value: number }; /** 1 when one looks down on it from over the street. */ uAbove: { value: number }; uGlow: { value: THREE.Vector4[] }
  /** Middle of the nearest stations' platforms, and how far they reach. */
  uLamps: { value: THREE.Vector4[] }
  /** What one looks at: its middle, its reach (0: nothing). Passages of others stand back. */
  uFocus: { value: THREE.Vector4 }
  [k: string]: THREE.IUniform
}

export function underUniforms(): UnderUniforms {
  return {
    uNear: { value: 100 }, uFar: { value: 400 }, uDark: { value: new THREE.Color(DARK.level) },
    uLine: { value: -1 }, uFloor: { value: 0 }, uFloorOn: { value: 0 }, uShow: { value: 1 }, uStreet: { value: 1 }, uAbove: { value: 0 },
    uLamps: { value: Array.from({ length: MAX_LAMPS }, () => new THREE.Vector4(0, 0, -1e6, 1)) }, uFocus: { value: new THREE.Vector4() },
    uGlow: { value: Array.from({ length: MAX_GLOWS }, () => new THREE.Vector4(0, 0, -1e6, 0)) },
  }
}

const VERT = /* glsl */ `
attribute vec4 meta; attribute float a; attribute vec3 tone;
varying vec3 vTone; varying vec4 vMeta; varying float vA; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vD;
void main() {
  vTone = tone; vMeta = meta; vA = a; vP = position;
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  vN = normalMatrix * normal; vV = -mv.xyz; vD = length( mv.xyz );
  gl_Position = projectionMatrix * mv;
}`

const PARS = /* glsl */ `
precision highp float;
uniform float uNear, uFar, uLine, uFloor, uFloorOn, uShow, uStreet, uAbove; uniform vec3 uDark; uniform vec4 uGlow[ ${MAX_GLOWS} ]; uniform vec4 uLamps[ ${MAX_LAMPS} ]; uniform vec4 uFocus;
varying vec3 vTone; varying vec4 vMeta; varying float vA; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vD;
/** A sliver has no normal, and one pixel of no number spreads over the picture in the passes after this one. */
vec3 unit( vec3 v ) { return v / max( length( v ), 1e-5 ); }
float seen() { float d = max( 0.0, vD - uNear ) / uFar; return exp( -d * d * 1.6 - d * 0.5 ); }
/** 1 for the chosen line, or with none chosen. */
float mine() { return uLine < -0.5 || vMeta.z < -1.5 ? 1.0 : ( abs( vMeta.z - uLine ) < 0.5 ? 1.0 : ( vMeta.z < -0.5 ? 0.55 : 0.16 ) ); }
/** Of the chosen floor 1, over it 0, under it a little. */
float floorOf() { float d = vMeta.y - uFloor; float k = d > 1.4 ? 0.0 : ( d < -1.8 ? 0.35 : 1.0 ); return mix( 1.0, k, uFloorOn ); }
float trains() { float g = 0.0; for ( int i = 0; i < ${MAX_GLOWS}; i ++ ) { vec3 d = vP - uGlow[ i ].xyz; g += uGlow[ i ].w * exp( -dot( d, d ) / 1400.0 ); } return min( g, 1.3 ); }
/** The light of the platforms on what is round them. */
float lamps() { float g = 0.0; for ( int i = 0; i < ${MAX_LAMPS}; i ++ ) { vec3 d = vP - uLamps[ i ].xyz; d.z *= 1.6; float r = uLamps[ i ].w; g += exp( -dot( d, d ) / ( r * r ) ); } return min( g, 1.0 ); }
/** Part of the station one looks at 1, of others less. */
float near() { if ( uFocus.w < 1.0 ) return 1.0; float d = length( vP.xy - uFocus.xy ) / uFocus.w; return mix( 1.0, 0.3, smoothstep( 0.9, 1.9, d ) ); }
const vec3 WARM = vec3( 1.0, 0.8, 0.52 );
float bar( float x, float w ) { float f = fwidth( x ); float m = abs( fract( x ) - 0.5 ); return ( 1.0 - smoothstep( w, w + f, 0.5 - m ) ) * ( 1.0 - smoothstep( 0.2, 0.6, f ) ); }
`
const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`

const SOLID = /* glsl */ `${PARS}
void main() {
  float k = vMeta.x, f = floorOf();
  if ( f < 0.01 ) discard;
  vec3 n = unit( vN );
  vec3 up = normalize( ( viewMatrix * vec4( 0.25, 1.0, 0.35, 0.0 ) ).xyz );
  vec3 c = vTone;
  float lit = 0.5 + 0.5 * abs( dot( n, up ) );
  if ( k > 2.5 ) { c *= 1.75; lit = 1.0; }
  else if ( k > 1.5 ) { c *= 1.0 + 0.9 * bar( vMeta.w / 0.65, 0.2 ) * step( abs( vA ), 1.3 ); c += vec3( 0.5, 0.42, 0.28 ) * trains() * 0.35; }
  else if ( k > 0.5 ) {
    // Paving of 60 cm, and the pool of light under each lamp, six metres apart.
    float j = max( bar( vMeta.w / 0.6, 0.02 ), bar( vA / 0.6, 0.02 ) );
    vec2 t = floor( vec2( vMeta.w, vA ) / 0.6 ); float r = fract( sin( dot( t, vec2( 12.99, 78.23 ) ) ) * 43758.5 );
    float p = mod( vMeta.w + 3.0, 6.0 ) - 3.0;
    c *= ( 0.95 + 0.07 * r ) * ( 1.0 - 0.35 * j ) * ( 0.8 + 0.32 * exp( -p * p / 3.2 ) );
  }
  c *= lit;
  float own = mine();
  if ( k < 0.5 && vMeta.z < -0.5 ) f *= mix( 0.6, 1.0, near() );
  c = mix( uDark, c, seen() * mix( 0.2, 1.0, own ) * f );
  gl_FragColor = vec4( c, 1.0 );${OUT}
}`

const GLASS = /* glsl */ `${PARS}
void main() {
  float k = vMeta.x, f = floorOf(), own = mine(), a = vA;
  vec3 c = vTone;
  if ( k > 3.5 ) {
    float l = lamps();
    a *= 1.0 + 1.7 * l; c = mix( c, WARM * 0.8, 0.45 * l );
    a *= uStreet * mix( 1.0, abs( unit( ( vec4( vN, 0.0 ) * viewMatrix ).xyz ).y ), uAbove ) * mix( 1.0, 0.5, uFloorOn ); f = 1.0; own = 1.0; }
  else if ( k > 2.5 ) { f = mix( 1.0, 0.7, uFloorOn ); own = max( own, 0.7 ); c = mix( c * 1.35, vec3( 1.0, 0.97, 0.86 ), 0.35 ); }
  else if ( k > 1.5 ) { a *= ( f > 0.9 ? mix( 1.0, 2.6, uFloorOn ) : 1.0 ) * near(); c = mix( c, WARM, 0.3 * lamps() ); }
  else if ( k > 0.5 ) {
    float e = clamp( 1.0 - abs( dot( unit( vN ), unit( vV ) ) ), 0.0, 1.0 );
    float rib = bar( vMeta.w / 8.0, 0.012 );
    float g = trains();
    // The far side of the glass is its lit inside, with a lamp every eight metres; the near side is only a sheen.
    bool inner = dot( vN, vV ) < 0.0;
    float p = abs( fract( vMeta.w / 8.0 ) - 0.5 ) * 2.0, l = lamps();
    a = inner ? 0.3 + 0.12 * p + 0.22 * pow( e, 2.0 ) + 0.1 * rib : 0.05 + 0.42 * pow( e, 2.4 ) + 0.14 * rib;
    a += g * ( inner ? 0.3 : 0.08 );
    if ( inner ) c = mix( c * ( 0.75 + 0.5 * p ), WARM, 0.08 + 0.12 * l );
    c = mix( c, c * 0.7 + WARM * 0.6, min( 0.8, g * ( inner ? 0.75 : 0.3 ) ) );
    if ( uLine > -0.5 && own > 0.9 ) a = a * 1.7 + 0.05;
    c = mix( c, c * 1.3 + 0.08, rib * 0.6 );
  }
  else { a *= near(); c = mix( c, WARM, 0.35 * lamps() ); }
  // The floors over the platform one looks at do not lie on it like a fog.
  if ( uFocus.w > 1.0 && uFloorOn < 0.5 && k < 2.5 && ( k > 1.5 || k < 0.5 ) && vMeta.y > uFocus.z + 2.0 ) a *= 0.5;
  // Glass one has against the nose is a haze over all the rest.
  if ( k < 2.5 ) a *= mix( 0.12, 1.0, smoothstep( 6.0, 34.0, vD ) );
  a *= seen() * own * f * uShow;
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( c, min( a, 0.92 ) );${OUT}
}`

const EDGE = /* glsl */ `${PARS}
void main() {
  bool city = vMeta.z < -1.5;
  float a = vA * seen() * uShow * ( city ? uStreet * mix( 1.0, 0.45, uFloorOn ) : mine() * mix( 1.0, floorOf() > 0.9 ? 1.0 : 0.22, uFloorOn ) );
  if ( a < 0.004 ) discard;
  if ( !city && vMeta.z < -0.5 ) a *= near();
  float l = lamps(); if ( city ) a *= 1.0 + 1.2 * l;
  gl_FragColor = vec4( mix( vTone, WARM, 0.4 * l * ( vMeta.z < -0.5 ? 1.0 : 0.0 ) ), min( a, 1.0 ) );${OUT}
}`

function geometryOf(s: Soup): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3))
  g.setAttribute('tone', new THREE.Float32BufferAttribute(s.col, 3))
  g.setAttribute('meta', new THREE.Float32BufferAttribute(s.meta, 4))
  g.setAttribute('a', new THREE.Float32BufferAttribute(s.a, 1))
  g.computeBoundingSphere()
  // The card has them now; a large interchange is 40 MB of numbers nobody reads again.
  for (const a of Object.values(g.attributes)) (a as THREE.BufferAttribute).onUpload(function (this: THREE.BufferAttribute) { this.array = new Float32Array(0) })
  return g
}

export interface UnderMeshes { group: THREE.Group; triangles: number; setLights(cars: ReadonlyArray<{ x: number; y: number; z: number; k: number }>): void; dispose(): void }

export function buildUnderMeshes(plan: UnderPlan, uniforms: UnderUniforms): UnderMeshes {
  const group = new THREE.Group()
  group.name = 'underworld'
  group.userData.approximate = true
  const mat = (frag: string, glass: boolean): THREE.ShaderMaterial => {
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, side: THREE.DoubleSide, transparent: glass, depthWrite: !glass })
    m.userData.subsurfaceOwned = true
    return m
  }
  const parts: Array<THREE.Mesh | THREE.LineSegments | THREE.Points> = []
  const add = (o: THREE.Mesh | THREE.LineSegments | THREE.Points, name: string, order: number): void => {
    o.name = name; o.renderOrder = order; o.frustumCulled = false; o.raycast = () => {}
    parts.push(o); group.add(o)
  }
  add(new THREE.Mesh(geometryOf(plan.solid), mat(SOLID, false)), 'underworld-solid', 0)
  add(new THREE.LineSegments(geometryOf(plan.edges), mat(EDGE, true)), 'underworld-edges', OVER + 1)
  add(new THREE.Mesh(geometryOf(plan.glass), mat(GLASS, true)), 'underworld-glass', OVER + 2)
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `varying vec2 vXY; varying vec3 vE; void main() { vXY = position.xy; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vE = mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uNear, uFar, uShow; varying vec2 vXY; varying vec3 vE;
void main() { float vD = length( vE ); vec2 g = vXY / 25.0; vec2 f = fwidth( g ); vec2 m = 0.5 - abs( fract( g ) - 0.5 ); vec2 l = ( 1.0 - smoothstep( f * 0.3, f * 1.1, m ) ) * ( 1.0 - smoothstep( 0.1, 0.4, f ) );
  float d = max( 0.0, vD - uNear ) / uFar; float a = max( l.x, l.y ) * 0.13 * exp( -d * d * 1.6 - d * 0.5 ) * uShow; if ( a < 0.003 ) discard; gl_FragColor = vec4( 0.32, 0.46, 0.6, a );${OUT} }`,
  }))
  grid.position.z = plan.floorZ
  add(grid, 'underworld-grid', OVER)
  // Every car as a light: a few pixels from afar, where the train itself is lost, and a warm air round it from near.
  const MAX_CARS = 512, dots = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(MAX_CARS * 3), 3), kind = new THREE.BufferAttribute(new Float32Array(MAX_CARS), 1)
  at.setUsage(THREE.DynamicDrawUsage); kind.setUsage(THREE.DynamicDrawUsage)
  dots.setAttribute('position', at); dots.setAttribute('size', kind); dots.setDrawRange(0, 0)
  const lights = new THREE.Points(dots, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute float size; uniform float uNear, uFar; varying float vK; varying float vS;
void main() { vec4 mv = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mv; float d = length( mv.xyz ), f = max( 0.0, d - uNear ) / uFar;
  // Pixels a car of 20 m takes: under forty of them it is a light rather than a train.
  float px = projectionMatrix[ 1 ][ 1 ] * 20.0 / d * 400.0; vS = size; vK = exp( -f * f ) * ( 1.0 - smoothstep( 30.0, 130.0, px ) * 0.75 );
  gl_PointSize = clamp( px * 1.3, 11.0, 150.0 ); }`,
    fragmentShader: /* glsl */ `uniform float uShow; varying float vK; varying float vS;
void main() { float r = length( gl_PointCoord - 0.5 ) * 2.0; if ( r > 1.0 ) discard; float a = pow( 1.0 - r, 2.2 ) * 0.13 + ( 1.0 - smoothstep( 0.1, 0.42, r ) ) * 0.34 * smoothstep( 0.35, 0.9, vK ); gl_FragColor = vec4( vec3( 1.0, 0.8, 0.5 ) * a * vK * vS * uShow, 1.0 );${OUT} }`,
  }))
  add(lights, 'underworld-lights', OVER + 3)
  const setLights = (cars: ReadonlyArray<{ x: number; y: number; z: number; k: number }>): void => {
    const n = Math.min(MAX_CARS, cars.length)
    for (let i = 0; i < n; i++) { at.setXYZ(i, cars[i].x, cars[i].y, cars[i].z); kind.setX(i, cars[i].k) }
    at.needsUpdate = true; kind.needsUpdate = true; dots.setDrawRange(0, n)
  }
  return {
    group, setLights, triangles: (plan.solid.pos.length + plan.glass.pos.length) / 9,
    dispose() { group.removeFromParent(); for (const p of parts) { p.geometry.dispose(); (p.material as THREE.Material).dispose() } },
  }
}

/**
 * The curtain between the two worlds: it dims the city to the dark and clears its
 * depth, so what is under the street shows through while the street goes.
 */
export function buildCurtain(): { mesh: THREE.Mesh; set(k: number): void; dispose(): void } {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth, uniforms: { uK: { value: 0 }, uDark: { value: new THREE.Color(DARK.level) } },
    vertexShader: 'void main() { gl_Position = vec4( position.xy * 2.0, 1.0, 1.0 ); }',
    fragmentShader: `uniform float uK; uniform vec3 uDark; void main() { gl_FragColor = vec4( uDark, uK );${OUT} }`,
  })
  material.userData.subsurfaceOwned = true
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material)
  mesh.name = 'underworld-curtain'; mesh.renderOrder = OVER - 1; mesh.frustumCulled = false; mesh.visible = false; mesh.raycast = () => {}
  return {
    mesh,
    set(k) { material.uniforms.uK.value = k; mesh.visible = k > 0.001 },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose() },
  }
}

/** The dark round it, a shade lighter towards the street: which way is up can be told anywhere. */
export function buildDark(): THREE.DataTexture {
  const h = 128, px = new Uint8Array(h * 4 * 4), a = new THREE.Color(DARK.down), b = new THREE.Color(DARK.level), c = new THREE.Color(DARK.up), o = new THREE.Color()
  for (let y = 0; y < h; y++) {
    const t = (y / (h - 1)) * 2 - 1
    if (t < 0) o.copy(b).lerp(a, Math.min(1, -t * 1.6)); else o.copy(b).lerp(c, Math.min(1, t * 1.3))
    const s = o.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace)
    for (let x = 0; x < 4; x++) px.set([s.r * 255, s.g * 255, s.b * 255, 255], (y * 4 + x) * 4)
  }
  const t = new THREE.DataTexture(px, 4, h, THREE.RGBAFormat, THREE.UnsignedByteType)
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true
  return t
}
