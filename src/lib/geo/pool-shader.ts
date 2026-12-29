// ─── pool-shader ──────────────────────────────────────────────────────────────
// Clear water in a tiled box, seen into.
//
// The floor is not geometry: the ground of the map is where it would be. Each pixel follows
// the bent ray from the surface down to the floor or to the wall it meets first, reads the
// tiles there and takes out what so much water keeps. So the floor slides under the edge as
// the camera moves, the far wall shows and the near one does not, and the deep end is bluer
// than the shallow one, for one flat sheet of triangles.
//
// Lanes, the slope of the floor and the steps are the plan's (pool-plan).

import * as THREE from 'three'
import { STREET_GLOW } from './surface-shaders'

const VERTEX_PARS = /* glsl */ `
attribute vec4 aPool;
attribute vec4 aEdge;
attribute vec4 aBasin;
attribute vec3 aTile;
attribute vec2 aAxis;
varying vec4 vPool;
varying vec4 vEdge;
varying vec4 vBasin;
varying vec3 vTile;
varying vec3 vRay;
varying vec3 vAxisU;
varying vec3 vAxisV;
`
const VERTEX = /* glsl */ `
#include <project_vertex>
vPool = aPool; vEdge = aEdge; vBasin = aBasin; vTile = aTile;
vAxisU = normalize(normalMatrix * vec3(aAxis.x, aAxis.y, 0.0));
vAxisV = normalize(normalMatrix * vec3(-aAxis.y, aAxis.x, 0.0));
vec3 toEye = -mvPosition.xyz;
vRay = vec3(dot(toEye, vAxisU), dot(toEye, vAxisV), dot(toEye, normalize(normalMatrix * vec3(0.0, 0.0, 1.0))));
`

const FRAGMENT_PARS = /* glsl */ `
uniform float uTime;
uniform vec3 uPoolGlow;
/** Down its length, across it, metres to the edge, chop. */
varying vec4 vPool;
/** Towards the nearest edge, lanes (under nought: only the floor is followed), metres across. */
varying vec4 vEdge;
/** Its length, shallow, deep, steps. */
varying vec4 vBasin;
varying vec3 vTile;
varying vec3 vRay;
varying vec3 vAxisU;
varying vec3 vAxisV;
vec3 gFloor;
vec2 gRipple;
float gRough; float gFar = 0.0;
float poolHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
/** How deep the floor is there: flat, a slope in the middle third, flat; three steps at the shallow end. */
float poolDepth(vec2 q) {
  float s = clamp(q.x / max(vBasin.x, 0.1), 0.0, 1.0);
  float d = mix(vBasin.y, vBasin.z, vBasin.y < 0.1 ? s : smoothstep(0.3, 0.75, s));
  if (vBasin.w > 0.5) {
    float mid = abs(q.y - vEdge.w * 0.5);
    float stair = floor(max(q.x, 0.0) / 0.34) + 1.0;
    if (mid < min(1.4, vEdge.w * 0.32) && stair < 4.0) d = min(d, stair * 0.27);
  }
  return max(d, 0.02);
}
/** One where a joint runs, widened to the pixel and paler for it. */
float joint(vec2 p, float size, float width) {
  vec2 w = max(fwidth(p), vec2(1.0e-4)), f = abs(fract(p / size - 0.5) - 0.5) * size;
  vec2 l = (1.0 - smoothstep(vec2(width) * 0.5, vec2(width) * 0.5 + w, f)) * min(vec2(1.0), vec2(width) / w);
  return max(l.x, l.y) * (1.0 - smoothstep(size * 0.25, size * 0.8, max(w.x, w.y)));
}
/** The sun gathered by the ripples: bright threads that meet and part. */
float caustic(vec2 p, float t) {
  vec2 q = p; float a = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    q = p * (1.0 + 0.35 * k) + vec2(sin(q.y * 1.7 + t * (0.7 + 0.2 * k)), cos(q.x * 1.6 - t * (0.6 + 0.15 * k)));
    a += pow(1.0 - abs(sin(q.x + 0.6 * sin(q.y))), 5.0) + pow(1.0 - abs(sin(q.y * 0.9 + 0.7 * sin(q.x))), 5.0);
  }
  return a / 6.0;
}
void poolWater(float t) {
  float px = max(fwidth(vPool.x), fwidth(vPool.y));
  vec2 p = vPool.xy;
  // Small slow ripples: nothing drives them but people and the inlets.
  float calm = 1.0 - smoothstep(0.08, 0.5, px);
  gRipple = vec2(
    cos(p.x * 4.1 + p.y * 1.3 + t * 1.3) + 0.8 * cos(p.x * 2.3 - p.y * 3.6 - t * 1.05) + 0.6 * cos(p.x * 7.3 + p.y * 5.1 + t * 2.1),
    cos(p.y * 3.9 - p.x * 1.7 - t * 1.2) - 0.8 * cos(p.x * 2.1 - p.y * 3.3 - t * 1.05) + 0.6 * cos(p.y * 6.7 - p.x * 4.4 + t * 1.9)
  ) * 0.016 * vPool.w * calm;
  vec3 r = normalize(vRay);
  vec2 h = -r.xy / 1.33 + gRipple * 0.9;
  float down = sqrt(max(0.15, 1.0 - dot(h, h)));
  vec2 run = h / down;
  float d = poolDepth(p + run * poolDepth(p));
  vec2 q = p + run * d;
  // The wall, where the ray leaves the outline before it is down.
  float out_ = dot(run, vEdge.xy), side = 0.0, at = d;
  // A channel has a wall near on both sides, and which is nearer flips along its middle; a wide basin's
  // is far. Of both only the floor is followed.
  if (vEdge.z < -0.5) out_ = 0.0;
  if (out_ > 1.0e-3) { at = vPool.z / out_; side = step(at, d); }
  at = min(at, d);
  vec3 tile = vTile;
  vec2 cell = floor(q / 0.3);
  float fade = 1.0 - smoothstep(0.1, 0.5, px);
  tile *= 1.0 + (poolHash(cell) - 0.5) * 0.10 * fade;
  tile *= 1.0 - 0.16 * joint(q, 0.3, 0.02);
  if (vEdge.z > 0.5) {
    // A dark line down the middle of each lane, with a T two metres before the wall.
    float lane = vEdge.w / vEdge.z, v = abs(mod(q.y, lane) - lane * 0.5), wide = max(px, 1.0e-3);
    float in_ = smoothstep(1.9, 1.9 + wide, q.x) * (1.0 - smoothstep(vBasin.x - 1.9 - wide, vBasin.x - 1.9, q.x));
    float line = (1.0 - smoothstep(0.125, 0.125 + wide, v)) * in_;
    float e = min(q.x, vBasin.x - q.x);
    line = max(line, (1.0 - smoothstep(0.5, 0.5 + wide, v)) * (1.0 - smoothstep(0.125, 0.125 + wide, abs(e - 2.0))));
    tile = mix(tile, vec3(0.012, 0.045, 0.16), line * 0.92);
  }
  // Steps are edged, so that one sees them.
  if (vBasin.w > 0.5 && q.x < 1.02 && abs(q.y - vEdge.w * 0.5) < min(1.4, vEdge.w * 0.32)) tile = mix(tile, vec3(0.03, 0.14, 0.32), (1.0 - smoothstep(0.03, 0.03 + px, abs(mod(q.x, 0.34) - 0.31))) * fade);
  vec3 wall = vTile * 0.80 * (1.0 - 0.14 * joint(vec2(dot(p + run * at, vec2(-vEdge.y, vEdge.x)), at), 0.3, 0.02));
  wall = mix(vTile * vec3(0.18, 0.42, 0.62), wall, smoothstep(0.16, 0.16 + px, at));
  tile = mix(tile, wall, side);
  // The corner between wall and floor sees less light.
  tile *= mix(1.0, 0.80 + 0.20 * smoothstep(0.0, 0.7, vPool.z - out_ * at), 1.0 - side);
  float sun = caustic(q * 2.1, t * 0.9) * (1.0 - smoothstep(0.04, 0.30, px)) * smoothstep(0.05, 0.5, at);
  tile *= 1.0 + 1.1 * (sun - 0.22) * (1.0 - smoothstep(0.04, 0.30, px));
  // In and out again: red goes first.
  float path = at * (1.0 + 1.0 / down);
  gFloor = tile * exp(-vec3(0.44, 0.075, 0.040) * path) + vec3(0.004, 0.075, 0.105) * (1.0 - exp(-0.30 * path));
  gRough = 0.05 + 0.25 * smoothstep(0.06, 0.8, px);
  // From afar its ripples are finer than a pixel, and the sun they scatter turned a whole basin
  // white: there it is told by its colour.
  gFar = smoothstep(0.05, 0.22, px);
  gFloor = mix(gFloor, gFloor * vec3(0.42, 0.80, 0.92), gFar * 0.8);
  // A dark line at the edge: the wall mirrored, and what the coping shades.
  gFloor *= 0.70 + 0.30 * smoothstep(0.0, 0.16 + px, vPool.z);
  if (vEdge.z > 0.5) {
    float lane = vEdge.w / vEdge.z, k = p.y / lane, v = abs(k - floor(k + 0.5)) * lane;
    float rope = (1.0 - smoothstep(0.06, 0.06 + px, v)) * min(1.0, 0.12 / max(px, 0.12)) * step(0.5, k) * step(k, vEdge.z - 0.5);
    vec3 disc = mix(vec3(0.62, 0.03, 0.03), vec3(0.75), step(0.5, fract(p.x / 1.0)));
    if (min(p.x, vBasin.x - p.x) < 5.0) disc = vec3(0.62, 0.03, 0.03);
    gFloor = mix(gFloor, disc, rope); gRough = mix(gRough, 0.5, rope);
  }
  if (vBasin.y < 0.1) {
    // Where the waves end the water runs out over the floor.
    float reach = 0.5 + 0.35 * sin(t * 0.8 + p.y * 0.25), froth = exp(-pow((p.x - 1.5 - 2.2 * reach) / 0.5, 2.0)) * (0.5 + 0.5 * caustic(p * 1.3, t));
    gFloor = mix(gFloor, vec3(0.82, 0.88, 0.88), clamp(froth * 0.7, 0.0, 1.0));
  }
}
`

export interface PoolTime { uTime: { value: number } }

/** Both draw after the ground layers, over them: what of a lawn or a square was mapped across a pool is not on its water. */
export const POOL_ORDER = 4.2

export function poolWaterMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0, transparent: true, depthWrite: true, name: 'osm-pool-water', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })
  const uniforms: PoolTime = { uTime: { value: 0 } }
  m.envMapIntensity = 0.9
  m.userData.uniforms = uniforms
  m.userData.animated = true
  m.customProgramCacheKey = () => 'osm-pool-water'
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uniforms.uTime
    s.uniforms.uPoolGlow = STREET_GLOW
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERTEX_PARS}`).replace('#include <project_vertex>', VERTEX)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAGMENT_PARS}`)
      .replace('#include <map_fragment>', 'poolWater(uTime);\ndiffuseColor = vec4(gFloor, 1.0);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - gRipple.x * normalize(vAxisU) - gRipple.y * normalize(vAxisV));')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= 1.0 - 0.94 * gFar;\nreflectedLight.indirectSpecular *= 1.0 - 0.45 * gFar;')
      // After dark a pool is lit from inside.
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += gFloor * uPoolGlow * 1.3;')
  }
  return m
}

/** The deck and its edge: slabs with joints, each a little of its own tone. */
export function poolDeckMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, transparent: true, depthWrite: true, side: THREE.DoubleSide, name: 'osm-pool-deck', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })
  m.customProgramCacheKey = () => 'osm-pool-deck'
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aSlab;\nvarying vec4 vSlab;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlab = aSlab;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vSlab;
float slabHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  vec2 size = max(vSlab.zw, vec2(0.01)), c = vSlab.xy / size;
  c.x += 0.5 * mod(floor(c.y), 2.0) * step(size.y + 0.01, size.x);
  vec2 w = max(fwidth(vSlab.xy), vec2(1.0e-4)), f = abs(fract(c - 0.5) - 0.5) * size;
  float seen = 1.0 - smoothstep(0.3, 1.1, max(w.x / size.x, w.y / size.y));
  vec2 l = (1.0 - smoothstep(vec2(0.004), vec2(0.004) + w, f)) * min(vec2(1.0), vec2(0.010) / w);
  diffuseColor.rgb *= 1.0 + (slabHash(floor(c)) - 0.5) * 0.14 * seen;
  diffuseColor.rgb *= 1.0 - 0.45 * max(l.x, l.y) * seen;
  diffuseColor.rgb *= 0.96 + 0.08 * slabHash(floor(vSlab.xy / 2.7));
}`)
  }
  return m
}
