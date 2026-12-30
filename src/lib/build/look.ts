// ─── What stands on a day, said by the GPU ────────────────────────────────────
// The days of each piece are in a small texture and the day of the bar is one
// number. The rule is the one of lib/workspace/build/state: a test holds them
// together.

import * as THREE from 'three'

const WIDE = 512

/** As lib/workspace/build/state packs them: four for each piece, counted from the first one. */
export function daysTexture(days: Float32Array): THREE.DataTexture {
  const h = Math.max(1, Math.ceil(days.length / 4 / WIDE)), all = new Float32Array(WIDE * h * 4); all.set(days)
  const t = new THREE.DataTexture(all, WIDE, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true
  return t
}
export function paintTexture(n: number, paint?: Uint8Array): THREE.DataTexture {
  const h = Math.max(1, Math.ceil(n / WIDE)), all = new Uint8Array(WIDE * h * 4); if (paint) all.set(paint)
  const t = new THREE.DataTexture(all, WIDE, h, THREE.RGBAFormat, THREE.UnsignedByteType); t.needsUpdate = true
  return t
}
/** Strength of the paint of a piece: chosen, seen on any day; a colour; and a colour with stripes. */
export const CHOSEN = 255, PLAIN_INK = 250, STRIPED = 240

export interface Uniforms { uDays: { value: THREE.Texture }; uPaint: { value: THREE.Texture }; uDay: { value: number }; uGhost: { value: number }; uBare: { value: number }; uGoing: { value: THREE.Vector3 }; uTaking: { value: THREE.Vector3 }; uShade: { value: THREE.Vector3 }; uPale: { value: THREE.Vector3 }; [k: string]: { value: unknown } }

/** The rule of `stateOf`, for the GPU. A first day with a half was there before anybody worked on it. 5: nobody said its days; 6: it stands still; 7: it is not seen. */
export const RULE = `float stateOf(vec4 d) {
  if (d.x > 1800000000.0) return 5.0;
  if (d.x > 1400000000.0) return 6.0;
  if (d.x > 900000000.0) return 7.0;
  float b0 = floor(d.x);
  bool stood = d.x - b0 > 0.25;
  bool falls = d.z >= 0.0;
  bool again = falls && b0 > d.w;
  if (falls && uDay >= d.z && !(again && uDay >= b0)) return uDay <= d.w ? 3.0 : 4.0;
  if (again && uDay < d.z) return 2.0;
  if (b0 < 0.0) return 2.0;
  return uDay < b0 ? (stood ? 2.0 : 0.0) : uDay <= d.y ? 1.0 : 2.0;
}`
export const HEAD = `
attribute float piece;
uniform highp sampler2D uDays;
uniform float uDay;
vec4 daysOf(float p) { return texelFetch(uDays, ivec2(int(mod(p, ${WIDE}.0)), int(floor(p / ${WIDE}.0))), 0); }
${RULE}
`
const AWAY = 'gl_Position = vec4(2.0, 2.0, 2.0, 1.0);'

/** `solid`: what stands. `shade`: ghosts, what nobody dated and glass; `depth` goes before it, so that ten faded walls in a row are one. */
export type Turn = 'solid' | 'depth' | 'shade'
const PLACE = `
  vec4 pt = texelFetch(uPaint, ivec2(int(mod(piece, ${WIDE}.0)), int(floor(piece / ${WIDE}.0))), 0);
  float st = stateOf(daysOf(piece));
  // A piece that somebody has chosen is seen on any day.
  bool chosen = pt.a > 0.997;
  bool faint = ((st == 0.0 && (uGhost > 0.5 || chosen)) || (st == 4.0 && chosen)) || (st == 5.0 && uBare > 0.5);
  bool here = faint || st == 1.0 || st == 2.0 || st == 3.0 || st == 6.0;`
const NEEDS = `${HEAD}
uniform sampler2D uPaint;
uniform float uGhost, uBare;
uniform vec3 uGoing, uTaking, uShade, uPale;`
/** Light from above and one side, always the same one: a colour here is the colour of the words beside it. */
export function lookOf(u: Uniforms, turn: Turn): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide, toneMapped: false, clipping: true, transparent: turn !== 'solid', depthWrite: turn !== 'shade', colorWrite: turn !== 'depth',
    // Its borders are drawn over it.
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    vertexShader: `${NEEDS}
attribute vec4 tone;
varying vec4 vTone;
varying float vStripe;
#include <clipping_planes_pars_vertex>
void main() {
  vec3 n = normalize(mat3(modelMatrix) * normal);
  float lit = 0.66 + 0.30 * max(n.y, 0.0) + 0.10 * abs(n.x) + 0.02 * abs(n.z) - 0.10 * max(-n.y, 0.0);
  ${PLACE}
  bool glass = tone.a < 0.95 && (st == 2.0 || st == 6.0) && pt.a == 0.0;
  // A white slab in full light would be the colour of the paper, and would not be seen.
  vec3 c = st == 1.0 ? uGoing : st == 3.0 ? uTaking : tone.rgb * 0.88;
  // It is there and does not go with the days: whole, and nearer to the paper.
  if (st == 6.0) c = mix(c, uPale, 0.62);
  // What marks a piece has to be seen from its dark side too.
  if (st == 1.0 || st == 3.0) lit = mix(lit, 1.0, 0.55);
  if (!faint) c = mix(c, pt.rgb, pt.a);
  vTone = faint ? vec4(pt.a > 0.0 ? pt.rgb : uShade, pt.a > 0.0 ? 0.55 : st == 5.0 ? 0.5 : 0.16) : vec4(c, glass ? max(tone.a, 0.3) : 1.0);
  // Not only a colour: what comes later is striped, and what nobody dated has thin lines and is seen through.
  vStripe = st == 5.0 && pt.a == 0.0 ? 2.0 : pt.a > 0.93 && pt.a < 0.95 ? 1.0 : 0.0;
  vTone.rgb *= faint ? 0.75 + 0.35 * lit : lit;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
  if (!here || (faint || glass) != ${turn !== 'solid'}) { ${AWAY} }
}`,
    fragmentShader: `varying vec4 vTone;
varying float vStripe;
#include <clipping_planes_pars_fragment>
void main() {
  #include <clipping_planes_fragment>
  vec4 c = vTone;
  if (vStripe > 1.5) c.a *= mod(gl_FragCoord.x - gl_FragCoord.y, 6.0) < 1.6 ? 1.0 : 0.2;
  else if (vStripe > 0.5 && mod(gl_FragCoord.x + gl_FragCoord.y, 12.0) < 5.0) c.rgb *= 0.7;
  gl_FragColor = sRGBTransferEOTF(c);
  #include <colorspace_fragment>
}`,
  })
}
export const linesLook = (u: Uniforms): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: u, toneMapped: false, clipping: true, transparent: true, depthWrite: false,
  vertexShader: `${NEEDS}
varying float vInk;
#include <clipping_planes_pars_vertex>
void main() {
  ${PLACE}
  vInk = faint ? 0.1 : st == 6.0 ? 0.14 : 0.3;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  // How long a metre is on the screen: far away the borders of a deck would be a black stain.
  vInk *= smoothstep(1.5, 16.0, 400.0 * projectionMatrix[1][1] / max(0.001, gl_Position.w));
  #include <clipping_planes_vertex>
  if (!here) { ${AWAY} }
}`,
  // theme-allow-color: the ink of the borders in the 3D
  fragmentShader: `varying float vInk;
#include <clipping_planes_pars_fragment>
void main() {
  #include <clipping_planes_fragment>
  gl_FragColor = vec4(0.03, 0.04, 0.05, vInk);
}`,
})

// ── From above, cut at a height ───────────────────────────────────────────────
// What is over the cut is taken off, and where it goes through a piece its inside
// is seen: that is painted in the full colour of the piece, as a section is.

const CUTS = `${NEEDS}
uniform float uCut, uLow;`
const CUT_HERE = 'if (vY > uCut || vY < uLow) discard;'
export const cutLook = (u: Uniforms, shade: boolean): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: u, side: THREE.DoubleSide, toneMapped: false, transparent: shade, depthWrite: !shade, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  vertexShader: `${NEEDS}
attribute vec4 tone;
varying vec4 vTone;
varying vec3 vIn;
varying float vStripe, vY;
void main() {
  ${PLACE}
  vec4 w = modelMatrix * vec4(position, 1.0);
  vY = w.y;
  // What is not there yet has only its line, or several floors of it would be a stain.
  bool later = st == 0.0;
  bool thin = later || st == 5.0;
  vec3 c = st == 1.0 ? uGoing : st == 3.0 ? uTaking : mix(tone.rgb * 0.88, uPale, st == 6.0 ? 0.8 : 0.45);
  if (!thin) c = mix(c, pt.rgb, pt.a);
  vTone = thin ? vec4(pt.a > 0.0 ? pt.rgb : uShade, pt.a > 0.0 ? 0.6 : st == 5.0 ? 0.5 : 0.22) : vec4(c, 1.0);
  // theme-allow-color: the ink of a section
  vIn = pt.a > 0.0 && !thin ? pt.rgb * 0.8 : st == 1.0 ? uGoing * 0.72 : st == 3.0 ? uTaking * 0.72 : st == 6.0 ? mix(uShade, uPale, 0.35) : mix(uShade, vec3(0.12), 0.62);
  vStripe = st == 5.0 && pt.a == 0.0 ? 2.0 : pt.a > 0.93 && pt.a < 0.95 ? 1.0 : 0.0;
  gl_Position = projectionMatrix * viewMatrix * w;
  bool seen = st == 1.0 || st == 2.0 || st == 3.0 || st == 6.0 || (later && (uGhost > 0.5 || pt.a > 0.0)) || (st == 5.0 && uBare > 0.5);
  if (!seen || thin != ${shade}) { ${AWAY} }
}`,
  fragmentShader: `varying vec4 vTone;
varying vec3 vIn;
varying float vStripe, vY;
uniform float uCut, uLow;
void main() {
  ${CUT_HERE}
  vec4 c = gl_FrontFacing ? vTone : vec4(vIn, max(vTone.a, ${shade ? '0.45' : '1.0'}));
  if (vStripe > 1.5) c.a *= mod(gl_FragCoord.x - gl_FragCoord.y, 6.0) < 1.6 ? 1.0 : 0.2;
  else if (vStripe > 0.5 && mod(gl_FragCoord.x + gl_FragCoord.y, 12.0) < 5.0) c.rgb *= 0.7;
  gl_FragColor = sRGBTransferEOTF(c);
  #include <colorspace_fragment>
}`,
})
export const cutLines = (u: Uniforms): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms: u, toneMapped: false, transparent: true, depthWrite: false,
  vertexShader: `${CUTS}
varying float vInk, vY;
void main() {
  ${PLACE}
  vec4 w = modelMatrix * vec4(position, 1.0);
  vY = w.y; vInk = st == 0.0 ? 0.25 : faint ? 0.15 : st == 6.0 ? 0.2 : 0.55;
  gl_Position = projectionMatrix * viewMatrix * w;
  // Far away the borders would be a stain.
  vInk *= smoothstep(1.0, 14.0, 400.0 * projectionMatrix[1][1]);
  if (st == 4.0 || st == 7.0 || (st == 5.0 && uBare < 0.5)) { ${AWAY} }
}`,
  // theme-allow-color: the ink of a plan
  fragmentShader: `varying float vInk, vY;
uniform float uCut, uLow;
uniform vec3 uShade;
void main() { ${CUT_HERE} gl_FragColor = vec4(uShade * 0.35, vInk); }`,
})

/** The number of the piece as a colour, for asking what is under the finger. `cut`: of the plan, where what is over the cut is not there, and what comes later is if it is seen. */
export const pickLook = (u: Uniforms, cut = false): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: u, toneMapped: false,
  vertexShader: `${HEAD}
uniform float uGhost, uBare;
flat varying vec3 vId;
varying float vY;
void main() {
  vY = (modelMatrix * vec4(position, 1.0)).y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float st = stateOf(daysOf(piece)), n = piece + 1.0;
  vId = vec3(mod(n, 256.0), mod(floor(n / 256.0), 256.0), floor(n / 65536.0)) / 255.0;
  if ((st == 0.0${cut ? ' && uGhost < 0.5' : ''}) || st == 4.0 || st == 7.0 || (st == 5.0 && uBare < 0.5)) { ${AWAY} }
}`,
  fragmentShader: `flat varying vec3 vId;
varying float vY;
${cut ? 'uniform float uCut, uLow;' : ''}
void main() { ${cut ? CUT_HERE : ''} gl_FragColor = vec4(vId, 1.0); }`,
})
