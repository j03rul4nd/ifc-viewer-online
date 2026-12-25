// ─── under-mesh ───────────────────────────────────────────────────────────────
// The materials of the world under the street, and the dark it stands in.
//
// Four draw calls for all of it: what is solid, what is glass, the edges, and a
// faint grid under the deepest rails. What is far, off the chosen floor or of
// another line sinks into the dark by a uniform: nothing is built again.

import * as THREE from 'three'
import type { Soup, UnderPlan } from './under-plan'

/** The dark: up towards the street, level, and down. */
export const DARK = { up: 0x1d2b3a, level: 0x0f1822, down: 0x070b11 } as const
export const MAX_GLOWS = 14
/** Nothing of the city is drawn after this; what is under the street comes over its curtain. */
const OVER = 5000

export interface UnderUniforms {
  uNear: { value: number }; uFar: { value: number }; uDark: { value: THREE.Color }
  uLine: { value: number }; uFloor: { value: number }; uFloorOn: { value: number }; uShow: { value: number }
  uStreet: { value: number }; uGlow: { value: THREE.Vector4[] }
  [k: string]: THREE.IUniform
}

export function underUniforms(): UnderUniforms {
  return {
    uNear: { value: 100 }, uFar: { value: 400 }, uDark: { value: new THREE.Color(DARK.level) },
    uLine: { value: -1 }, uFloor: { value: 0 }, uFloorOn: { value: 0 }, uShow: { value: 1 }, uStreet: { value: 1 },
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
uniform float uNear, uFar, uLine, uFloor, uFloorOn, uShow, uStreet; uniform vec3 uDark; uniform vec4 uGlow[ ${MAX_GLOWS} ];
varying vec3 vTone; varying vec4 vMeta; varying float vA; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vD;
float seen() { float d = max( 0.0, vD - uNear ) / uFar; return exp( -d * d * 1.6 - d * 0.5 ); }
/** 1 for the chosen line, or with none chosen. */
float mine() { return uLine < -0.5 || vMeta.z < -1.5 ? 1.0 : ( abs( vMeta.z - uLine ) < 0.5 ? 1.0 : ( vMeta.z < -0.5 ? 0.55 : 0.16 ) ); }
/** Of the chosen floor 1, over it 0, under it a little. */
float floorOf() { float d = vMeta.y - uFloor; float k = d > 1.4 ? 0.0 : ( d < -1.8 ? 0.35 : 1.0 ); return mix( 1.0, k, uFloorOn ); }
float trains() { float g = 0.0; for ( int i = 0; i < ${MAX_GLOWS}; i ++ ) { vec3 d = vP - uGlow[ i ].xyz; g += uGlow[ i ].w * exp( -dot( d, d ) / 1400.0 ); } return min( g, 1.3 ); }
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
  vec3 n = normalize( vN );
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
  c = mix( uDark, c, seen() * mix( 0.2, 1.0, own ) * f );
  gl_FragColor = vec4( c, 1.0 );${OUT}
}`

const GLASS = /* glsl */ `${PARS}
void main() {
  float k = vMeta.x, f = floorOf(), own = mine(), a = vA;
  vec3 c = vTone;
  if ( k > 3.5 ) { a *= uStreet * mix( 1.0, 0.5, uFloorOn ); f = 1.0; own = 1.0; }
  else if ( k > 2.5 ) { f = mix( 1.0, 0.7, uFloorOn ); own = max( own, 0.7 ); c *= 1.3; }
  else if ( k > 1.5 ) { a *= f > 0.9 ? mix( 1.0, 2.9, uFloorOn ) : 1.0; }
  else if ( k > 0.5 ) {
    float e = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) );
    float rib = bar( vMeta.w / 8.0, 0.012 );
    float g = trains();
    a = 0.045 + 0.5 * pow( e, 2.6 ) + 0.2 * rib + g * ( 0.1 + 0.3 * e );
    if ( uLine > -0.5 && own > 0.9 ) a = a * 1.7 + 0.05;
    c = mix( c, c * 1.35 + 0.1, min( 1.0, g + rib * 0.5 ) );
  }
  a *= seen() * own * f * uShow;
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( c, min( a, 0.92 ) );${OUT}
}`

const EDGE = /* glsl */ `${PARS}
void main() {
  bool city = vMeta.z < -1.5;
  float a = vA * seen() * uShow * ( city ? uStreet * mix( 1.0, 0.45, uFloorOn ) : mine() * mix( 1.0, floorOf() > 0.9 ? 1.0 : 0.22, uFloorOn ) );
  if ( a < 0.004 ) discard;
  gl_FragColor = vec4( vTone, a );${OUT}
}`

function geometryOf(s: Soup): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3))
  g.setAttribute('tone', new THREE.Float32BufferAttribute(s.col, 3))
  g.setAttribute('meta', new THREE.Float32BufferAttribute(s.meta, 4))
  g.setAttribute('a', new THREE.Float32BufferAttribute(s.a, 1))
  // The card has them now; a large interchange is 40 MB of numbers nobody reads again.
  for (const a of Object.values(g.attributes)) (a as THREE.BufferAttribute).onUpload(function (this: THREE.BufferAttribute) { this.array = new Float32Array(0) })
  return g
}

export interface UnderMeshes { group: THREE.Group; triangles: number; dispose(): void }

export function buildUnderMeshes(plan: UnderPlan, uniforms: UnderUniforms): UnderMeshes {
  const group = new THREE.Group()
  group.name = 'underworld'
  group.userData.approximate = true
  const mat = (frag: string, glass: boolean): THREE.ShaderMaterial => {
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, side: THREE.DoubleSide, transparent: glass, depthWrite: !glass })
    m.userData.subsurfaceOwned = true
    return m
  }
  const parts: Array<THREE.Mesh | THREE.LineSegments> = []
  const add = (o: THREE.Mesh | THREE.LineSegments, name: string, order: number): void => {
    o.name = name; o.renderOrder = order; o.frustumCulled = false; o.raycast = () => {}
    parts.push(o); group.add(o)
  }
  add(new THREE.Mesh(geometryOf(plan.solid), mat(SOLID, false)), 'underworld-solid', 0)
  add(new THREE.LineSegments(geometryOf(plan.edges), mat(EDGE, true)), 'underworld-edges', OVER + 1)
  add(new THREE.Mesh(geometryOf(plan.glass), mat(GLASS, true)), 'underworld-glass', OVER + 2)
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `varying vec2 vXY; varying float vD; void main() { vXY = position.xy; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vD = length( mv.xyz ); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uNear, uFar, uShow; varying vec2 vXY; varying float vD;
void main() { vec2 g = vXY / 25.0; vec2 f = fwidth( g ); vec2 m = 0.5 - abs( fract( g ) - 0.5 ); vec2 l = ( 1.0 - smoothstep( f * 0.6, f * 1.6, m ) ) * ( 1.0 - smoothstep( 0.1, 0.4, f ) );
  float d = max( 0.0, vD - uNear ) / uFar; float a = max( l.x, l.y ) * 0.13 * exp( -d * d * 1.6 - d * 0.5 ) * uShow; if ( a < 0.003 ) discard; gl_FragColor = vec4( 0.32, 0.46, 0.6, a );${OUT} }`,
  }))
  grid.position.z = plan.floorZ
  add(grid, 'underworld-grid', OVER)
  return {
    group, triangles: (plan.solid.pos.length + plan.glass.pos.length) / 9,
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
