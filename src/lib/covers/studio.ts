// ─── The set where covers are photographed ────────────────────────────────────
// One light over the shoulder, an open sky all around, and paper under it. Sky
// and sun are real shadows: the model is drawn once from each of 64 directions
// of the sky, and each point asks how many of them it can see. That is what
// gives the soft contact with the ground and the depth of windows and eaves.
// It does not change while the camera moves, so a clip pays for it once.
//
// Works on a canvas out of the page (worker) or in it. See docs/COVERS.md.

import * as THREE from 'three'
import type { Box, Pose, V3 } from './camera'
import { ASKED, GROUND, type Model } from './read'

export type Theme = 'light' | 'dark'
/** theme-allow-color: they go into the picture, not into the page. The same papers as the 3D of the round. */
export const PAPERS: Record<Theme, { paper: V3; pool: V3; line: V3; fill: V3; earth: V3 }> = {
  light: { paper: [0.957, 0.953, 0.941], pool: [0.957, 0.953, 0.941], line: [0.16, 0.15, 0.14], fill: [0.27, 0.255, 0.24], earth: [0.72, 0.67, 0.59] },
  dark: { paper: [0.11, 0.106, 0.094], pool: [0.235, 0.226, 0.205], line: [0.03, 0.03, 0.03], fill: [0.86, 0.84, 0.8], earth: [0.42, 0.38, 0.32] },
}

/** theme-allow-color: they go into the picture. The hour of a project, always the same one: it helps to tell two apart from afar. What is painted keeps the colour it says. */
export type Hour = 0 | 1 | 2 | 3
interface Light { paper: V3; pool: V3; sun: V3; sky: V3; /** Degrees over the horizon that are taken from the sun. */ low: number }
export const HOURS: Record<Theme, readonly Light[]> = {
  light: [{ paper: [0.94, 0.951, 0.956], pool: [0.975, 0.972, 0.958], sun: [1.01, 1, 0.985], sky: [1, 1, 1.01], low: 6 }, { paper: [0.957, 0.953, 0.941], pool: [0.975, 0.972, 0.962], sun: [1, 1, 1], sky: [1, 1, 1], low: -4 },
    { paper: [0.96, 0.946, 0.918], pool: [0.982, 0.968, 0.94], sun: [1.02, 1, 0.965], sky: [1, 1, 1.005], low: 8 }, { paper: [0.944, 0.937, 0.949], pool: [0.98, 0.955, 0.932], sun: [1.035, 0.995, 0.945], sky: [0.985, 0.99, 1.015], low: 15 }],
  dark: [{ paper: [0.094, 0.104, 0.112], pool: [0.212, 0.232, 0.242], sun: [1, 1, 0.99], sky: [0.995, 1, 1.01], low: 6 }, { paper: [0.11, 0.106, 0.094], pool: [0.235, 0.226, 0.205], sun: [1, 1, 1], sky: [1, 1, 1], low: -4 },
    { paper: [0.116, 0.104, 0.086], pool: [0.258, 0.224, 0.18], sun: [1.02, 1, 0.965], sky: [1, 1, 1.005], low: 8 }, { paper: [0.108, 0.098, 0.112], pool: [0.252, 0.212, 0.206], sun: [1.035, 0.99, 0.945], sky: [0.985, 0.99, 1.015], low: 15 }],
}

/** The line around what was asked for. */
export const rimOfTheme = (t: Theme): V3 => (t === 'dark' ? [0.97, 0.97, 0.97] : PAPERS.light.line)

export interface Set { theme: Theme; hour?: Hour; light: V3; /** What the light has to cover. */ about: Box; /** Height of the paper. Null: there is ground of its own, or it floats. */ floor: number | null; /** What is over it goes, and the cut is filled. */ cut?: { normal: V3; at: number } | null; /** Only what is in here. */ within?: Box | null; /** Without shadows: for the little one. */ plain?: boolean }
/** By element: a colour instead of its own, how much is seen of it (0 = nothing), and whether it goes pale. */
export interface Paint { color?: V3; alpha?: number; pale?: boolean; /** It is what was asked for: the rest is around it. */ asked?: boolean }
/** What is asked for, marked on the picture. */
export interface Marks {
  /** `seen`: only where nothing is in front. `through`: also what is behind something, seen through it. */
  how: 'seen' | 'through'
  /** Dots of the finished picture: how much it is made bigger with its own colour, and how wide its line is. */
  grow?: number; rim: number
  /** How much the rest goes back to the paper, 0–1. */
  veil?: number
  /** How much of its own colour what is behind has. */
  behind?: number
  /** Circles, in shares of the picture from the top left: x, y, radius (in heights). */
  rings?: ReadonlyArray<{ x: number; y: number; r: number; color: V3 }>
}
/** Where the little picture goes, in dots of the big one from the top left. */
export interface Inset { x: number; y: number; w: number; h: number }

const COMMON = /* glsl */`precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D; precision highp sampler2DShadow;`
const VERTEX = /* glsl */`${COMMON}
in vec3 position; in vec4 normal, swell; in uint part;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform sampler2D uColor; uniform usampler2D uOwner; uniform int uPass, uOnly; uniform float uThick; uniform vec3 uFrom;
out vec3 vP; out vec3 vN; flat out vec4 vC; flat out uvec2 vO;
void main() {
  ivec2 at = ivec2(int(part) & 1023, int(part) >> 10);
  vC = texelFetch(uColor, at, 0); vO = texelFetch(uOwner, at, 0).rg;
  bool solid = vC.a > 0.72;
  // 1: only what was asked for; 2: without what is seen through, as if it were not there.
  if ((uOnly == 1 && (vO.y & 256u) == 0u) || (uOnly == 2 && vC.a < .15)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  // 0 solid, 1 see-through, 2 everything that is seen
  if (vC.a < 0.004 || (uPass == 0 && !solid) || (uPass == 1 && solid)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 p = modelMatrix * vec4(position, 1.); vN = mat3(modelMatrix) * normal.xyz;
  // A pipe of ten centimetres in a hospital is thinner than a dot: like a line on a drawing, it has a width of its own.
  if (uThick > 0. && (vO.y & 2u) != 0u) p.xyz += mat3(modelMatrix) * swell.xyz * uThick * distance(p.xyz, uFrom);
  vP = p.xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`
const CUT = /* glsl */`
uniform vec4 uCut; uniform vec3 uMin, uMax; uniform int uTrim;
bool gone(vec3 p) { return ((uTrim & 1) != 0 && dot(p, uCut.xyz) > uCut.w) || ((uTrim & 2) != 0 && (any(lessThan(p, uMin)) || any(greaterThan(p, uMax)))); }`
/** What goes on past the subject, a plot or the rest of the street, melts into the paper. */
const AWAY = /* glsl */`uniform vec3 uMiddle; uniform float uReach; float away(vec3 p) { return smoothstep(uReach * 1.15, uReach * 1.75, length(p.xz - uMiddle.xz)); }`
const DEPTH_FRAGMENT = /* glsl */`${COMMON}
in vec3 vP; in vec3 vN; flat in vec4 vC; flat in uvec2 vO; ${CUT}
out vec4 o; void main() { if ((vO.y & 64u) == 0u && gone(vP)) discard; o = vec4(1.); }`
/** Which way it looks, whose it is, how strong its lines are. */
const LINES_FRAGMENT = /* glsl */`${COMMON}
in vec3 vP; in vec3 vN; flat in vec4 vC; flat in uvec2 vO; ${CUT}
uniform int uTrial; ${AWAY}
out vec4 o;
float hash(uint n) { n = (n ^ 61u) ^ (n >> 16u); n *= 9u; n ^= n >> 4u; n *= 0x27d4eb2du; n ^= n >> 15u; return float(n & 255u) / 255.; }
void main() {
  if ((vO.y & 64u) == 0u && gone(vP)) discard;
  vec3 n = normalize(vN);
  if (uTrial == 1) { uint i = vO.x + 1u; o = vec4(float(i & 255u), float((i >> 8u) & 255u), float((i >> 16u) & 255u), 255.) / 255.; return; }
  if (uTrial == 2) { vec3 a = abs(n); float k = a.y > .7 ? (n.y > 0. ? 1. : 2.) : 3. + floor(mod(atan(n.z, n.x) / 6.2831853 + 1.0625, 1.) * 8.); o = vec4(k / 255., 0., 0., 1.); return; }
  bool fill = (vO.y & 32u) != 0u && !gl_FrontFacing;
  float ground = (vO.y & 256u) != 0u ? 1. : 1. - away(vP); if (ground < .005) discard;
  o = fill ? vec4(.5, .5, 1., 1.) : vec4(n.xy * .5 + .5, hash(vO.x * 2u + 1u) * .98, ((vO.y & 1u) != 0u ? .25 : 1.) * ground * (vC.a > .3 ? 1. : .7));
}`
const LIGHT = (sky: number): string => /* glsl */`
#define SIDE ${Math.ceil(Math.sqrt(sky))}
uniform mat4 uSkyM[${sky}]; uniform vec3 uSkyD[${sky}]; uniform vec4 uSkyW; uniform sampler2DShadow uSkyT; uniform float uTexel;
uniform mat4 uSunM; uniform vec3 uSunD; uniform sampler2DShadow uSunT; uniform float uSunTexel, uSunSoft; uniform int uTaps;
float rnd(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
/** The share of the sky that it sees, by how much it looks at it. */
float sky(vec3 p, vec3 n) {
  float sum = 0., all = 0., turn = rnd(gl_FragCoord.xy) * 6.2831853; vec3 q = p + n * uTexel * 1.6;
  for (int i = 0; i < ${sky}; i++) {
    float c = dot(n, uSkyD[i]); if (c <= 0.) continue;
    float w = c * (1. + .55 * dot(uSkyD[i], uSunD)); all += w;
    vec3 s = (uSkyM[i] * vec4(q, 1.)).xyz; s.z -= .0009;
    // The sky has no steps: each direction is moved a little, in another way in each dot.
    s.xy += .009 * vec2(cos(turn + float(i) * 2.4), sin(turn + float(i) * 2.4));
    // Out of what was drawn from there nothing is in the way; and never into the drawing of the next direction.
    if (any(lessThan(s.xy, vec2(.003))) || any(greaterThan(s.xy, vec2(.997)))) { sum += w; continue; }
    sum += w * texture(uSkyT, vec3((s.xy + vec2(float(i % SIDE), float(i / SIDE))) / float(SIDE), s.z));
  }
  return sum / max(all, 1e-4);
}
float sun(vec3 p, vec3 n) {
  float c = dot(n, uSunD); if (c <= 0.) return 0.;
  vec3 s = (uSunM * vec4(p + n * uSunTexel * 2.2, 1.)).xyz; s.z -= .0006;
  if (any(lessThan(s, vec3(.002))) || any(greaterThan(s, vec3(.998)))) return c;
  float a = rnd(gl_FragCoord.xy) * 6.2831853, sum = 0.;
  for (int i = 0; i < uTaps; i++) { float r = sqrt((float(i) + .5) / float(uTaps)) * uSunSoft, t = a + float(i) * 2.399963; sum += texture(uSunT, vec3(s.xy + r * vec2(cos(t), sin(t)), s.z)); }
  return c * sum / float(uTaps);
}`
const LOOK_FRAGMENT = (sky: number): string => /* glsl */`${COMMON}
in vec3 vP; in vec3 vN; flat in vec4 vC; flat in uvec2 vO; ${CUT} ${LIGHT(sky)} ${AWAY}
uniform vec3 uEye, uFill, uEarth, uPaper, uSunC, uSkyC; uniform float uNight, uInside, uThick; uniform int uPlain;
out vec4 o;
void main() {
  if ((vO.y & 64u) == 0u && gone(vP)) discard;
  // Of what was asked for, the picture keeps where it is in its fourth number.
  bool ground = (vO.y & 1u) != 0u, painted = (vO.y & 16u) != 0u, asked = (vO.y & 256u) != 0u;
  if ((vO.y & 32u) != 0u && !gl_FrontFacing) { o = vec4(ground ? uEarth : asked ? vC.rgb * .8 : painted ? mix(vC.rgb, uFill, .5) : uFill, asked ? (vC.a < .72 ? vC.a : 2.) : 1.); return; }
  vec3 v = normalize(uEye - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  float a = 1., b = max(dot(n, uSunD), 0.), up = n.y * .5 + .5;
  if (uPlain == 0) { a = sky(vP, n); b = sun(vP, n); }
  // Inside a floor that was opened, the shadow of a wall is not night.
  b = mix(b, max(dot(n, uSunD), 0.), uInside * .5);
  if (asked && vC.a < .72) { o = vec4(vC.rgb * (.86 + .14 * up), vC.a); return; }
  // What was asked for is never lost in a shadow.
  if (asked) { a = mix(a, 1., .55); b = mix(b, max(dot(n, uSunD), 0.), .55); }
  // A pipe drawn as a line has no room for shadows on itself: they would cut it in dashes.
  if (uThick > 0. && (vO.y & 2u) != 0u) { a = mix(a, 1., .8); b = max(dot(n, uSunD), 0.) * .8 + .2; }
  // Open sky a little cold, sun a little warm, and the light that comes back from the paper.
  vec3 light = a * uSkyC * mix(vec3(.60, .625, .66), vec3(.70, .72, .75), up) + b * uSunC * vec3(.86, .82, .75) + (1. - up) * (.10 + .16 * a) * vec3(1., .97, .92) + .035 + uInside * (1. - a) * (.16 + .34 * max(dot(n, v), 0.));
  vec3 c = vC.rgb * light;
  if (vC.a < .72 && !painted) {
    // Glass: dark when it is looked at straight, and the sky on its skin when it is not.
    float f = pow(1. - max(dot(n, v), 0.), 4.); vec3 r = reflect(-v, n), s = mix(vec3(.62, .66, .70), vec3(.93, .96, 1.), clamp(r.y * 1.4 + .25, 0., 1.)) * mix(1., .55, uNight);
    float spark = pow(max(dot(r, uSunD), 0.), 180.) * .5;
    if (vC.a < .15) { o = vec4(mix(vC.rgb * light, s, .2), (.05 + .16 * f) * mix(1., .6, uNight)); return; }
    o = vec4(mix(vC.rgb * light * .75, s, .16 + .62 * f) + spark, clamp(max(vC.a, .34) + f * .45, 0., .93)); return;
  }
  float d = away(vP); if (d > .995 && !asked) discard;
  // Light over white is rounded and not cut.
  c = mix(c, 1. - .2 * exp(-(c - .8) / .2), step(.8, c));
  o = vec4(mix(c, uPaper, asked ? 0. : d), asked && vC.a > .72 ? 2. : vC.a);
}`
const FLOOR_VERTEX = /* glsl */`${COMMON}
in vec3 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec3 vP;
void main() { vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`
const FLOOR_FRAGMENT = (sky: number): string => /* glsl */`${COMMON}
in vec3 vP; ${LIGHT(sky)} uniform vec3 uPaper, uPool, uMiddle; uniform float uReach, uNight; out vec4 o;
void main() {
  float d = length(vP.xz - uMiddle.xz) / uReach, away = 1. - smoothstep(1.7, 3.4, d);
  if (away <= 0.) discard;
  float a = sky(vP, vec3(0., 1., 0.)), b = sun(vP, vec3(0., 1., 0.)) / max(uSunD.y, .05);
  float dark = (1. - a) * .62 + (1. - b) * .24;
  vec3 base = mix(uPaper, uPool, exp(-d * d * .55)) ;
  o = vec4(base * (1. - dark * away) , mix(1., smoothstep(0., .35, away), uNight));
}`
const FULL_VERTEX = /* glsl */`${COMMON}
in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }`
/** Brings the big picture down to its size, with its lines, and marks what was asked for. */
const RINGS = 12
const PRINT_FRAGMENT = /* glsl */`${COMMON}
uniform sampler2D uPicture, uLines, uDepth, uTop, uInset; uniform vec3 uLine, uPaper; uniform vec2 uRange; uniform float uInk; uniform int uOver; out vec4 o;
uniform int uMarks, uRingN; uniform float uGrow, uRim, uVeil, uBehind, uNight; uniform vec4 uRings[${RINGS}], uRingC[${RINGS}], uInsetAt; uniform vec2 uSize;
float far(ivec2 p) { float z = texelFetch(uDepth, p, 0).r; return uRange.x * uRange.y / (uRange.y - z * (uRange.y - uRange.x)); }
float line(ivec2 p, ivec2 top) {
  vec4 m = texelFetch(uLines, p, 0); float z = far(p), ink = 0., rim = 0.;
  for (int k = 0; k < 4; k++) {
    ivec2 q = clamp(p + ivec2(k == 0 ? 1 : k == 1 ? -1 : 0, k == 2 ? 1 : k == 3 ? -1 : 0), ivec2(0), top); vec4 n = texelFetch(uLines, q, 0); float w = far(q);
    float turn = step(.12, distance(m.xy, n.xy)), other = step(.004, abs(m.z - n.z)), jump = (w - z) / z;
    // Only the side that is in front draws the line, or it would be twice as thick.
    if (jump > -.0015) { ink = max(ink, max(turn * .55, other * .42) * m.a); }
    rim = max(rim, smoothstep(.012, .05, jump) * m.a);
  }
  return max(ink, rim * .8);
}
/** What was asked for in this dot: its colour, and whether there is any. */
vec4 mark(ivec2 p) { if (uMarks == 2) { vec4 t = texelFetch(uTop, p, 0); return vec4(t.rgb, step(.3, t.a)); } vec4 c = texelFetch(uPicture, p, 0); return vec4(c.rgb, step(1.5, c.a)); }
void main() {
  ivec2 size = textureSize(uPicture, 0), at = ivec2(gl_FragCoord.xy) * uOver; vec3 sum = vec3(0.);
  for (int y = 0; y < uOver; y++) for (int x = 0; x < uOver; x++) {
    ivec2 p = at + ivec2(x, y); vec4 c = texelFetch(uPicture, p, 0); vec3 k = c.rgb; bool front = c.a > 1.5;
    k = mix(k, uLine, line(p, size - 1) * uInk);
    if (uMarks > 0) {
      vec4 m = mark(p); if (!front) k = mix(k, uPaper, uVeil);
      if (m.a > .5) { if (!front) k = mix(k, m.rgb, uBehind); }
      else {
        float r1 = uGrow * float(uOver), r2 = (uGrow + uRim) * float(uOver); vec4 own = vec4(0.); bool edge = false;
        for (int i = 0; i < 16; i++) {
          vec2 d = vec2(cos(float(i) * .3926991), sin(float(i) * .3926991));
          if (r1 > .5 && own.a < .5) { own = mark(clamp(p + ivec2(round(d * r1)), ivec2(0), size - 1)); if (own.a < .5) own = mark(clamp(p + ivec2(round(d * r1 * .5)), ivec2(0), size - 1)); }
          if (!edge) edge = mark(clamp(p + ivec2(round(d * r2)), ivec2(0), size - 1)).a > .5 || (r2 > 3. && mark(clamp(p + ivec2(round(d * r2 * .5)), ivec2(0), size - 1)).a > .5);
        }
        if (own.a > .5) k = own.rgb; else if (edge) k = uLine * (1. - uNight) + vec3(.97) * uNight;
      }
    }
    sum += k;
  }
  vec3 v = sum / float(uOver * uOver);
  vec2 q = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  for (int i = 0; i < uRingN; i++) {
    float d = abs(distance(q, uRings[i].xy) - uRings[i].z), w = uRings[i].w;
    v = mix(v, mix(vec3(1.), uPaper * .4, uNight), (1. - smoothstep(w * 1.05, w * 1.05 + 1.2, d)) * .92); v = mix(v, uRingC[i].rgb, 1. - smoothstep(w * .6 - .6, w * .6 + .6, d));
  }
  if (uInsetAt.z > 0.) {
    vec2 h = uInsetAt.zw * .5, c = q - uInsetAt.xy - h; float R = uInsetAt.w * .07, d = length(max(abs(c) - h + R, 0.)) - R + min(max(abs(c.x) - h.x + R, abs(c.y) - h.y + R), 0.), b = max(1.5, uSize.y * .0035);
    if (d < b + 1.) { vec2 t = (q - uInsetAt.xy) / uInsetAt.zw; vec3 pic = texture(uInset, vec2(t.x, 1. - t.y)).rgb; v = mix(mix(v, mix(vec3(.62, .60, .57), vec3(.42, .41, .38), uNight), 1. - smoothstep(b, b + 1., d)), pic, 1. - smoothstep(-.5, .5, d)); }
  }
  o = vec4(v, 1.);
}`

/** Colours are mixed as light and saved as sRGB. Everything here works on screen values on purpose: a drawing on paper, not a photograph of the sun. */
const TILE = 512, SUN = 2048

export interface Put { model: Model; /** Metres from the origin of the first one, and a turn around the upright axis. */ move?: V3; turn?: number }
interface Stood { model: Model; /** All its triangles, and only some of them. */ full: THREE.BufferAttribute; part?: THREE.BufferAttribute; /** Of each element, its first corner in the list and how many. */ runs: Uint32Array; mesh: THREE.Mesh; color: THREE.DataTexture; owner: THREE.DataTexture; base: number; look: Uint8Array }

function skyOf(n: number): V3[] {
  // Even over the half sphere, a little less at the horizon, where a flat town would cover it.
  return Array.from({ length: n }, (_, i) => { const y = 0.06 + 0.94 * ((i + 0.5) / n), r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a)] })
}
const rowsFor = (n: number): number => Math.max(1, Math.ceil(n / 1024))

export class Studio {
  readonly gl: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly stood: Stood[] = []
  private readonly cam = new THREE.PerspectiveCamera()
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly uniforms: Record<string, THREE.IUniform>
  private readonly materials: Record<'depth' | 'lines' | 'solid' | 'glass' | 'floor' | 'print', THREE.RawShaderMaterial>
  private readonly floor: THREE.Mesh
  private readonly sheet = new THREE.Scene()
  private readonly skyMap: THREE.WebGLRenderTarget
  private readonly sunMap: THREE.WebGLRenderTarget
  private big: { w: number; h: number; picture: THREE.WebGLRenderTarget; lines: THREE.WebGLRenderTarget } | null = null
  private top: THREE.WebGLRenderTarget | null = null
  private little: THREE.WebGLRenderTarget | null = null
  private trial: THREE.WebGLRenderTarget | null = null
  private readonly dirs: V3[]
  private readonly side: number
  /** How dark the lines are; a model of a hundred thousand pieces would be all lines. */
  ink = 0.5
  /** Of pipes and cables: how much wider they are drawn, in heights of the picture. */
  thick = 0
  /** It is open like a doll's house: a light by the camera, or its rooms would be caves. */
  inside = 0
  elements = 0

  constructor(readonly canvas: OffscreenCanvas | HTMLCanvasElement, o: { sky?: number } = {}) {
    const sky = o.sky ?? 64
    this.gl = new THREE.WebGLRenderer({ canvas: canvas as HTMLCanvasElement, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power' })
    this.gl.autoClear = false; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.info.autoReset = true
    this.dirs = skyOf(sky); this.side = Math.ceil(Math.sqrt(sky))
    const shadow = (w: number): THREE.WebGLRenderTarget => {
      const d = new THREE.DepthTexture(w, w, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter
      return new THREE.WebGLRenderTarget(w, w, { depthTexture: d, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, format: THREE.RedFormat, type: THREE.UnsignedByteType })
    }
    this.skyMap = shadow(TILE * this.side); this.sunMap = shadow(SUN)
    // The first little one is drawn before there is any shadow, and with a map that does not exist nothing is drawn.
    this.gl.initRenderTarget(this.skyMap); this.gl.initRenderTarget(this.sunMap)
    const v3 = (): THREE.Vector3 => new THREE.Vector3()
    this.uniforms = {
      uCut: { value: new THREE.Vector4() }, uMin: { value: v3() }, uMax: { value: v3() }, uTrim: { value: 0 }, uThick: { value: 0 }, uFrom: { value: v3() }, uTrial: { value: 0 }, uOnly: { value: 0 }, uPlain: { value: 0 }, uMiddle: { value: v3() }, uReach: { value: 1 }, uNight: { value: 0 }, uInside: { value: 0 }, uEye: { value: v3() },
      uSkyM: { value: this.dirs.map(() => new THREE.Matrix4()) }, uSkyD: { value: this.dirs.map((d) => new THREE.Vector3(...d)) }, uSkyT: { value: this.skyMap.depthTexture }, uTexel: { value: 0 },
      uSunM: { value: new THREE.Matrix4() }, uSunD: { value: v3() }, uSunT: { value: this.sunMap.depthTexture }, uSunTexel: { value: 0 }, uSunSoft: { value: 0.002 }, uTaps: { value: 16 },
      uPaper: { value: v3() }, uPool: { value: v3() }, uFill: { value: v3() }, uEarth: { value: v3() }, uLine: { value: v3() }, uSunC: { value: v3() }, uSkyC: { value: v3() },
      uPicture: { value: null }, uLines: { value: null }, uDepth: { value: null }, uRange: { value: new THREE.Vector2() }, uInk: { value: 0.5 }, uOver: { value: 2 },
      uTop: { value: null }, uInset: { value: null }, uMarks: { value: 0 }, uGrow: { value: 0 }, uRim: { value: 0 }, uVeil: { value: 0 }, uBehind: { value: 0.8 }, uRingN: { value: 0 }, uRings: { value: Array.from({ length: RINGS }, () => new THREE.Vector4()) }, uRingC: { value: Array.from({ length: RINGS }, () => new THREE.Vector4()) }, uInsetAt: { value: new THREE.Vector4() }, uSize: { value: new THREE.Vector2() },
    }
    const make = (vertexShader: string, fragmentShader: string, p: Partial<THREE.ShaderMaterialParameters> = {}): THREE.RawShaderMaterial => { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, side: THREE.DoubleSide, ...p }); Object.assign(m.uniforms, this.uniforms); return m }
    // What is under keeps its fourth number: it says what was asked for.
    const over: Partial<THREE.ShaderMaterialParameters> = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }
    this.materials = {
      depth: make(VERTEX, DEPTH_FRAGMENT), lines: make(VERTEX, LINES_FRAGMENT), solid: make(VERTEX, LOOK_FRAGMENT(sky)),
      glass: make(VERTEX, LOOK_FRAGMENT(sky), { depthWrite: false, ...over }), floor: make(FLOOR_VERTEX, FLOOR_FRAGMENT(sky), over), print: make(FULL_VERTEX, PRINT_FRAGMENT, { depthTest: false, depthWrite: false }),
    }
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), this.materials.floor); this.floor.frustumCulled = false
    const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), this.materials.print); quad.frustumCulled = false
    this.sheet.add(quad)
  }

  /** The models of the picture. The ones there were go. */
  put(list: readonly Put[]): void {
    // The same ones, where they were: somebody is turning them.
    if (list.length === this.stood.length && list.every((x, i) => { const s = this.stood[i], p = s.mesh.position; return s.model === x.model && s.mesh.rotation.y === (x.turn ?? 0) && [p.x, p.y, p.z].every((v, k) => v === (x.move?.[k] ?? 0)) })) return
    this.clear()
    let base = 0
    for (const { model: m, move, turn } of list) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 4, true)); if (m.swell) g.setAttribute('swell', new THREE.BufferAttribute(m.swell, 4, true))
      g.setAttribute('part', new THREE.BufferAttribute(m.part, 1)); const full = new THREE.BufferAttribute(m.index, 1); g.setIndex(full)
      const n = m.partElement.length, rows = rowsFor(n), look = new Uint8Array(1024 * rows * 4), owner = new Uint32Array(1024 * rows * 2)
      for (let i = 0; i < n; i++) { owner[i * 2] = base + m.partElement[i]; owner[i * 2 + 1] = m.flags[m.partElement[i]] }
      const color = new THREE.DataTexture(look, 1024, rows), whose = new THREE.DataTexture(owner, 1024, rows, THREE.RGIntegerFormat, THREE.UnsignedIntType)
      whose.internalFormat = 'RG32UI'; whose.needsUpdate = true
      const mesh = new THREE.Mesh(g, this.materials.solid); mesh.frustumCulled = false; mesh.userData.maps = { color, whose }
      if (turn) mesh.rotation.y = turn
      if (move) mesh.position.set(...move)
      mesh.onBeforeRender = (_r, _s, _c, _g, material) => { const u = (material as THREE.RawShaderMaterial).uniforms; u.uColor.value = color; u.uOwner.value = whose; (material as THREE.RawShaderMaterial).uniformsNeedUpdate = true }
      this.scene.add(mesh); this.stood.push({ model: m, full, runs: runsOf(m), mesh, color, owner: whose, base, look })
      base += m.flags.length
    }
    this.elements = base
    for (const m of Object.values(this.materials)) { m.uniforms.uColor ??= { value: null }; m.uniforms.uOwner ??= { value: null }; m.uniforms.uPass ??= { value: 2 } }
    this.materials.depth.uniforms.uPass = { value: 0 }; this.materials.solid.uniforms.uPass = { value: 0 }; this.materials.glass.uniforms.uPass = { value: 1 }; this.materials.lines.uniforms.uPass = { value: 2 }
  }
  /** Only these elements are there, until `near(null)`: what is out of the picture costs nothing. */
  near(keep: ((i: number) => boolean) | null): void {
    for (const s of this.stood) {
      const g = s.mesh.geometry; if (!keep) { if (g.index !== s.full) g.setIndex(s.full); g.setDrawRange(0, Infinity); continue }
      let n = 0; const take: number[] = []; for (let e = 0; e < s.runs.length / 2; e++) if (s.runs[e * 2 + 1] && keep(s.base + e)) { take.push(e); n += s.runs[e * 2 + 1] }
      if (n > s.full.count * 0.85) { g.setIndex(s.full); g.setDrawRange(0, Infinity); continue }
      if (!s.part || s.part.count < n) s.part = new THREE.BufferAttribute(new Uint32Array(Math.max(3000, Math.ceil(n * 1.4))), 1).setUsage(THREE.DynamicDrawUsage)
      const to = s.part.array as Uint32Array; let at = 0; for (const e of take) { const a = s.runs[e * 2], c = s.runs[e * 2 + 1]; to.set(s.model.index.subarray(a, a + c), at); at += c }
      s.part.clearUpdateRanges(); s.part.addUpdateRange(0, Math.max(3, n)); s.part.needsUpdate = true; g.setIndex(s.part); g.setDrawRange(0, n)
    }
  }
  clear(): void {
    for (const s of this.stood) { this.scene.remove(s.mesh); s.mesh.geometry.dispose(); s.color.dispose(); s.owner.dispose() }
    this.stood.length = 0; this.elements = 0
  }

  /** What each element looks like. `of`: of which model and which element. */
  paint(of: (model: number, element: number) => Paint | null, own: (model: number, element: number, rgba: readonly [number, number, number, number], part: number) => readonly [number, number, number, number], theme: Theme = 'light'): void {
    const night = theme === 'dark'
    this.stood.forEach((s, k) => {
      const { partElement, partColor, flags } = s.model, owner = (s.owner.image as unknown as { data: Uint32Array }).data, look = s.look
      let e = -1, p: Paint | null = null
      for (let i = 0; i < partElement.length; i++) {
        if (partElement[i] !== e) { e = partElement[i]; p = of(k, e) }
        if (p?.alpha === 0) { look[i * 4 + 3] = 0; continue }
        let [r, g, b, a] = own(k, e, [partColor[i * 4] / 255, partColor[i * 4 + 1] / 255, partColor[i * 4 + 2] / 255, partColor[i * 4 + 3] / 255], i)
        // What is around keeps a little of its own colour: glass is glass and wood is wood, and neither is what was asked for.
        const glass = a < 0.72
        if (p?.pale) { const l = 0.299 * r + 0.587 * g + 0.114 * b, w = night ? 0.23 + 0.22 * l : 0.66 + 0.25 * l, c = night ? 0.22 : 0.36; r = w + (r - l) * c; g = w + (g - l) * c; b = w + (b - l) * c; if (glass) a = 0.4 }
        if (p?.color) { const up = night && p.asked ? 0.14 : 0; r = p.color[0] + (1 - p.color[0]) * up; g = p.color[1] + (1 - p.color[1]) * up; b = p.color[2] + (1 - p.color[2]) * up; if (glass) a = 0.8 }
        if (p?.alpha !== undefined) a = p.alpha
        look[i * 4] = r * 255 + 0.5; look[i * 4 + 1] = g * 255 + 0.5; look[i * 4 + 2] = b * 255 + 0.5; look[i * 4 + 3] = a * 255 + 0.5
        // Bit 16: it is not glass, whatever is seen through it.
        owner[i * 2 + 1] = flags[e] | (p && !(p.pale && glass && p.alpha === undefined) ? 16 : 0) | (p?.asked ? ASKED : 0)
      }
      s.color.needsUpdate = true; s.owner.needsUpdate = true
    })
  }

  /** Where it is cut, before there is any light: for the trials. */
  trim(cut: Set['cut'], within: Set['within'], about: Box): void {
    const u = this.uniforms, r = Math.hypot(...about.max.map((x, k) => x - about.min[k])) / 2, wide = Math.hypot(about.max[0] - about.min[0], about.max[2] - about.min[2]) / 2
    ;(u.uMiddle.value as THREE.Vector3).set(...(about.min.map((x, k) => (x + about.max[k]) / 2) as V3)); u.uReach.value = Math.max(wide, r * 0.35, 1e-4)
    u.uTrim.value = (cut ? 1 : 0) | (within ? 2 : 0)
    if (cut) (u.uCut.value as THREE.Vector4).set(...cut.normal, cut.at)
    if (within) { (u.uMin.value as THREE.Vector3).set(...within.min); (u.uMax.value as THREE.Vector3).set(...within.max) }
  }

  /** Which elements the cut goes through: only those have an inside to fill. A bed drawn without its underside is whole. */
  private sever(s: Set): void {
    for (const { model: m, mesh, owner } of this.stood) {
      const data = (owner.image as unknown as { data: Uint32Array }).data, hit = new Uint8Array(m.flags.length)
      if (s.cut || s.within) {
        mesh.updateMatrixWorld(); const box = new THREE.Box3(), lo = new THREE.Vector3(), hi = new THREE.Vector3(), plane = s.cut && new THREE.Plane(new THREE.Vector3(...s.cut.normal), -s.cut.at)
        for (let e = 0; e < hit.length; e++) {
          const b = m.boxes.subarray(e * 6, e * 6 + 6); if (!(b[0] <= b[3])) continue
          box.set(lo.fromArray(b, 0), hi.fromArray(b, 3)).applyMatrix4(mesh.matrixWorld)
          hit[e] = (plane && box.intersectsPlane(plane)) || (s.within && [0, 1, 2].some((k) => box.min.getComponent(k) < s.within!.min[k] || box.max.getComponent(k) > s.within!.max[k])) ? 1 : 0
        }
      }
      for (let i = 0; i < m.partElement.length; i++) data[i * 2 + 1] = (data[i * 2 + 1] & ~32) | (hit[m.partElement[i]] ? 32 : 0)
      owner.needsUpdate = true
    }
  }

  private use(material: THREE.Material): void { for (const s of this.stood) s.mesh.material = material }

  /** Light, paper and cut. The shadows are worked out here, once. */
  light(s: Set): void {
    const u = this.uniforms, h = s.hour === undefined ? null : HOURS[s.theme][s.hour], p = { ...PAPERS[s.theme], ...h }, set = (k: string, v: V3): void => { (u[k].value as THREE.Vector3).set(...v) }
    set('uPaper', p.paper); set('uPool', p.pool); set('uFill', p.fill); set('uEarth', p.earth); set('uLine', p.line); set('uSunC', h?.sun ?? [1, 1, 1]); set('uSkyC', h?.sky ?? [1, 1, 1]); u.uNight.value = s.theme === 'dark' ? 1 : 0
    this.trim(s.cut, s.within, s.about); this.sever(s)
    const c = new THREE.Vector3(...s.about.min).add(new THREE.Vector3(...s.about.max)).multiplyScalar(0.5), r = Math.max(1e-4, new THREE.Vector3(...s.about.max).sub(c).length()) * 1.02
    const wide = Math.hypot(s.about.max[0] - s.about.min[0], s.about.max[2] - s.about.min[2]) / 2 || r
    this.floor.visible = s.floor !== null
    if (s.floor !== null) { this.floor.position.set(c.x, s.floor - r * 0.0008, c.z); this.floor.scale.setScalar(Math.max(wide, r * 0.35) * 3.5) }
    if (s.plain) { set('uSunD', s.light); return }
    // Of the ground only what is near takes part, or the light would be spread over a whole plot.
    const eye = new THREE.OrthographicCamera(-r, r, r, -r, 0, r * 2), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    const from = (d: V3): THREE.Matrix4 => { eye.position.copy(c).addScaledVector(new THREE.Vector3(...d), r); eye.up.set(Math.abs(d[1]) > 0.98 ? 1 : 0, Math.abs(d[1]) > 0.98 ? 0 : 1, 0); eye.lookAt(c); eye.updateMatrixWorld(); return bias.clone().multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse) }
    this.use(this.materials.depth); this.floor.removeFromParent()
    const gl = this.gl
    gl.setRenderTarget(this.skyMap); this.skyMap.scissorTest = false; this.skyMap.viewport.set(0, 0, TILE * this.side, TILE * this.side); gl.setRenderTarget(this.skyMap); gl.clear(true, true, false)
    this.dirs.forEach((d, i) => {
      const x = i % this.side, y = Math.floor(i / this.side), m = from(d)
      this.skyMap.viewport.set(x * TILE, y * TILE, TILE, TILE); this.skyMap.scissor.set(x * TILE, y * TILE, TILE, TILE); this.skyMap.scissorTest = true; gl.setRenderTarget(this.skyMap)
      gl.render(this.scene, eye);
      (u.uSkyM.value as THREE.Matrix4[])[i].copy(m)
    })
    u.uTexel.value = (2 * r) / TILE
    const m = from(s.light); gl.setRenderTarget(this.sunMap); gl.clear(true, true, false); gl.render(this.scene, eye);
    (u.uSunM.value as THREE.Matrix4).copy(m); set('uSunD', s.light); u.uSunTexel.value = (2 * r) / SUN; u.uSunSoft.value = 0.0022
    gl.setRenderTarget(null)
  }

  private look(p: Pose, w: number, h: number): void {
    const c = this.cam, d = Math.hypot(...p.eye.map((x, k) => x - p.target[k])), m = this.uniforms.uMiddle.value as THREE.Vector3, reach = (this.uniforms.uReach.value as number) * 4 + d
    c.fov = p.fov; c.aspect = w / h; c.position.set(...p.eye); c.up.set(0, 1, 0); c.lookAt(...p.target)
    const far = c.position.distanceTo(m) + reach
    c.near = Math.max(far / 20000, d * 0.02); c.far = far; c.updateProjectionMatrix(); c.updateMatrixWorld()
    ;(this.uniforms.uEye.value as THREE.Vector3).set(...p.eye); (this.uniforms.uFrom.value as THREE.Vector3).set(...p.eye); this.uniforms.uInside.value = this.inside; this.uniforms.uThick.value = this.thick * 2 * Math.tan((p.fov * Math.PI) / 360); (this.uniforms.uRange.value as THREE.Vector2).set(c.near, c.far)
  }

  /** A small picture with a number for each element (`ids`), and which way each surface looks. */
  try(p: Pose, w: number, h: number, faces = true, only: 'asked' | 'bare' | null = null): { ids: Uint32Array; faces?: Uint8Array } {
    if (!this.trial || this.trial.width !== w || this.trial.height !== h) { this.trial?.dispose(); this.trial = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }) }
    this.look(p, w, h); this.floor.removeFromParent(); this.use(this.materials.lines); this.uniforms.uOnly.value = only === 'asked' ? 1 : only ? 2 : 0
    const gl = this.gl, px = new Uint8Array(w * h * 4), shoot = (mode: number): Uint8Array => { this.uniforms.uTrial.value = mode; gl.setRenderTarget(this.trial); gl.setClearColor(0, 0); gl.clear(true, true, false); gl.render(this.scene, this.cam); gl.readRenderTargetPixels(this.trial!, 0, 0, w, h, px); return px }
    shoot(1)
    const ids = new Uint32Array(w * h); for (let i = 0; i < ids.length; i++) ids[i] = px[i * 4] | (px[i * 4 + 1] << 8) | (px[i * 4 + 2] << 16)
    const out: { ids: Uint32Array; faces?: Uint8Array } = { ids }
    if (faces) { shoot(2); out.faces = Uint8Array.from({ length: w * h }, (_, i) => px[i * 4]) }
    this.uniforms.uTrial.value = this.uniforms.uOnly.value = 0; gl.setRenderTarget(null)
    return out
  }

  /** The good one, on the canvas. `over`: how many times bigger it is drawn on each side before it is brought down. */
  shoot(p: Pose, w: number, h: number, over = 2, marks: Marks | null = null, inset: Inset | null = null): void {
    if (this.gl.domElement.width !== w || this.gl.domElement.height !== h) this.gl.setSize(w, h, false)
    this.print(p, w, h, over, marks, inset, null)
  }
  /** The little one that goes in a corner of the next ones: all of it, with no shadows, that nobody would see at that size. */
  sketch(p: Pose, w: number, h: number, marks: Marks): void {
    if (this.little?.width !== w || this.little.height !== h) { this.little?.dispose(); this.little = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }) }
    const floor = this.floor.visible; this.floor.visible = false; this.uniforms.uPlain.value = 1
    this.print(p, w, h, 2, marks, null, this.little); this.uniforms.uPlain.value = 0; this.floor.visible = floor
  }
  private print(p: Pose, w: number, h: number, over: number, marks: Marks | null, inset: Inset | null, to: THREE.WebGLRenderTarget | null): void {
    const gl = this.gl, W = w * over, H = h * over, u = this.uniforms
    if (!this.big || this.big.w !== W || this.big.h !== H) {
      this.dropBig()
      const o = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false } as const, depth = new THREE.DepthTexture(W, H, THREE.UnsignedIntType)
      this.big = { w: W, h: H, picture: new THREE.WebGLRenderTarget(W, H, { ...o, type: THREE.HalfFloatType }), lines: new THREE.WebGLRenderTarget(W, H, { ...o, depthTexture: depth }) }
    }
    const { picture, lines } = this.big, through = marks?.how === 'through'
    this.look(p, w, h)
    this.floor.removeFromParent()
    this.use(this.materials.lines); gl.setRenderTarget(lines); gl.setClearColor(0x808000, 0); gl.clear(true, true, false); gl.render(this.scene, this.cam)
    gl.setRenderTarget(picture); { const c = u.uPaper.value as THREE.Vector3; gl.setClearColor(new THREE.Color().setRGB(c.x, c.y, c.z, THREE.LinearSRGBColorSpace), 1) } gl.clear(true, true, false)
    this.use(this.materials.solid); gl.render(this.scene, this.cam)
    if (this.floor.visible) { const s = new THREE.Scene(); s.add(this.floor); gl.render(s, this.cam); this.floor.removeFromParent() }
    this.use(this.materials.glass); gl.render(this.scene, this.cam)
    if (through) {
      if (!this.top || this.top.width !== W || this.top.height !== H) { this.top?.dispose(); this.top = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, type: THREE.HalfFloatType }) }
      gl.setRenderTarget(this.top); gl.setClearColor(0, 0); gl.clear(true, true, false); u.uOnly.value = 1; this.materials.solid.uniforms.uPass.value = 2; const lit = u.uPlain.value as number; u.uPlain.value = 1; // In there it is dark: seen through a wall it has light of its own.
      this.use(this.materials.solid); gl.render(this.scene, this.cam); u.uOnly.value = 0; u.uPlain.value = lit; this.materials.solid.uniforms.uPass.value = 0
    }
    u.uPicture.value = picture.texture; u.uLines.value = lines.texture; u.uDepth.value = lines.depthTexture; u.uInk.value = this.ink; u.uOver.value = over; (u.uSize.value as THREE.Vector2).set(w, h)
    u.uMarks.value = !marks ? 0 : through ? 2 : 1; u.uTop.value = through ? this.top!.texture : null; u.uGrow.value = marks?.grow ?? 0; u.uRim.value = marks?.rim ?? 0; u.uVeil.value = marks?.veil ?? 0; u.uBehind.value = marks?.behind ?? 0.8
    const rings = (marks?.rings ?? []).slice(0, RINGS); u.uRingN.value = rings.length
    rings.forEach((x, i) => { (u.uRings.value as THREE.Vector4[])[i].set(x.x * w, x.y * h, x.r * h, Math.max(2, h * (to ? 0.03 : 0.0065))); (u.uRingC.value as THREE.Vector4[])[i].set(...x.color, 1) })
    u.uInset.value = inset && this.little ? this.little.texture : null; (u.uInsetAt.value as THREE.Vector4).set(...(inset && this.little ? [inset.x, inset.y, inset.w, inset.h] : [0, 0, 0, 0]) as [number, number, number, number])
    gl.setRenderTarget(to); if (!to) gl.setViewport(0, 0, w, h); gl.render(this.sheet, this.flat)
    u.uPicture.value = u.uLines.value = u.uDepth.value = u.uTop.value = u.uInset.value = null; gl.setRenderTarget(null)
  }
  /** The photo that was just taken, brought down to this size, r g b a from the top. */
  small(w: number, h: number): Uint8Array {
    const gl = this.gl.getContext() as WebGL2RenderingContext, W = this.gl.domElement.width, H = this.gl.domElement.height, px = new Uint8Array(W * H * 4), out = new Uint8Array(w * h * 4)
    this.gl.setRenderTarget(null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * W) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * W) / w)), y0 = Math.floor((y * H) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * H) / h)), t = [0, 0, 0]
      for (let b = y0; b < y1; b++) for (let a = x0; a < x1; a++) { const i = ((H - 1 - b) * W + a) * 4; t[0] += px[i]; t[1] += px[i + 1]; t[2] += px[i + 2] }
      const n = (x1 - x0) * (y1 - y0); for (let k = 0; k < 3; k++) out[(y * w + x) * 4 + k] = Math.round(t[k] / n); out[(y * w + x) * 4 + 3] = 255
    }
    return out
  }
  private dropBig(): void { if (!this.big) return; this.big.picture.dispose(); this.big.lines.depthTexture?.dispose(); this.big.lines.dispose(); this.big = null }

  dispose(): void { this.clear(); this.dropBig(); this.trial?.dispose(); this.top?.dispose(); this.little?.dispose(); this.skyMap.dispose(); this.sunMap.dispose(); for (const m of Object.values(this.materials)) m.dispose(); this.gl.dispose(); this.gl.forceContextLoss() }
}
export const isGround = (flag: number): boolean => (flag & GROUND) !== 0

/** Of each element, where its triangles are: they are written one element after the other. */
function runsOf(m: Model): Uint32Array {
  const out = new Uint32Array(m.flags.length * 2)
  for (let t = 0; t < m.index.length; t += 3) { const e = m.partElement[m.part[m.index[t]]]; if (!out[e * 2 + 1]) out[e * 2] = t; out[e * 2 + 1] = t + 3 - out[e * 2] }
  return out
}
