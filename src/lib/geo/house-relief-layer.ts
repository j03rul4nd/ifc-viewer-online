// ─── house-relief-layer ───────────────────────────────────────────────────────
// The bodies of `house-relief` on screen: copies of one box and of one balcony, shared out
// in squares. A square whose parts are smaller than a pixel is not drawn: city-levels
// already decides that for trees and lamps, and these squares carry the same mark.

import * as THREE from 'three'
import { BALCONY_STRIDE, BOX_STRIDE, type ReliefKit } from './house-relief'
import { FACADE_LOOK } from './facade-shader'
import { OPEN_PARS, OPEN_UNIFORMS } from './city-openness'
import type { Steps } from './steps'

const SQUARE_M = 110
/** What a part of each kind measures at its thinnest side that matters, metres (city-levels hides it under a pixel). */
const SIZE_M = { fine: 0.17, bold: 0.34, balcony: 0.55 }

/** A box standing on its foot, a metre each way. */
function unitBox(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5)
  g.deleteAttribute('uv')
  g.clearGroups()
  return g
}

/**
 * A balcony a metre wide, deep and high, its back on the wall (y 0) and its front at y -1.
 * `aPart`: 0 slab, 1 railing, 2 handrail. `aOff`: metres added after the copy is scaled,
 * so a rail is as thick on a long balcony as on a short one.
 */
function unitBalcony(): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], part: number[] = [], offs: number[] = [], idx: number[] = []
  type V = [number, number, number]
  const quad = (v: V[], o: V[], n: V, k: number): void => {
    const s = pos.length / 3
    for (let i = 0; i < 4; i++) { pos.push(...v[i]); nor.push(...n); part.push(k); offs.push(...o[i]) }
    idx.push(s, s + 1, s + 2, s, s + 2, s + 3)
  }
  const Z: V = [0, 0, 0]
  // Slab: 14 cm, its top the floor.
  const s = (x: number, y: number): V => [x, y, 0], d = (dx: number, dz: number): V => [dx, 0, dz]
  quad([s(-0.5, -1), s(0.5, -1), s(0.5, -1), s(-0.5, -1)], [d(0, -0.14), d(0, -0.14), Z, Z], [0, -1, 0], 0)
  quad([s(0.5, -1), s(0.5, 0), s(0.5, 0), s(0.5, -1)], [d(0, -0.14), d(0, -0.14), Z, Z], [1, 0, 0], 0)
  quad([s(-0.5, 0), s(-0.5, -1), s(-0.5, -1), s(-0.5, 0)], [d(0, -0.14), d(0, -0.14), Z, Z], [-1, 0, 0], 0)
  quad([s(-0.5, -1), s(0.5, -1), s(0.5, 0), s(-0.5, 0)], [Z, Z, Z, Z], [0, 0, 1], 0)
  quad([s(-0.5, 0), s(0.5, 0), s(0.5, -1), s(-0.5, -1)], [d(0, -0.14), d(0, -0.14), d(0, -0.14), d(0, -0.14)], [0, 0, -1], 0)
  // The railing stands 6 cm in from the edge, seen from both sides.
  const t = (x: number, y: number, z: number): V => [x, y, z], e = 0.06
  const front: V[] = [t(-0.5, -1, 0), t(0.5, -1, 0), t(0.5, -1, 1), t(-0.5, -1, 1)], fo: V[] = [[e, e, 0], [-e, e, 0], [-e, e, 0], [e, e, 0]]
  quad(front, fo, [0, -1, 0], 1); quad(front.slice().reverse(), fo.slice().reverse(), [0, 1, 0], 1)
  for (const x of [-1, 1]) {
    const side: V[] = [t(x / 2, x < 0 ? 0 : -1, 0), t(x / 2, x < 0 ? -1 : 0, 0), t(x / 2, x < 0 ? -1 : 0, 1), t(x / 2, x < 0 ? 0 : -1, 1)]
    const so: V[] = side.map((v) => [-x * e, v[1] < 0 ? e : 0, 0])
    quad(side, so, [x, 0, 0], 1); quad(side.slice().reverse(), so.slice().reverse(), [-x, 0, 0], 1)
  }
  // Handrail: 5 cm square.
  const bar = (a: V, b: V, ox: number, oy: number): void => {
    // `a` to `b` with the outer side on the right hand.
    const n: V = [Math.sign(b[1] - a[1]), -Math.sign(b[0] - a[0]), 0], w = 0.05
    const O = (k: number, z: number, along: number): V => [ox + n[0] * k + Math.sign(b[0] - a[0]) * along, oy + n[1] * k + Math.sign(b[1] - a[1]) * along, z]
    quad([a, b, b, a], [O(w / 2, -0.05, 0), O(w / 2, -0.05, 0), O(w / 2, 0.01, 0), O(w / 2, 0.01, 0)], n, 2)
    quad([b, a, a, b], [O(-w / 2, -0.05, 0), O(-w / 2, -0.05, 0), O(-w / 2, 0.01, 0), O(-w / 2, 0.01, 0)], [-n[0], -n[1], 0], 2)
    quad([a, b, b, a], [O(w / 2, 0.01, 0), O(w / 2, 0.01, 0), O(-w / 2, 0.01, 0), O(-w / 2, 0.01, 0)], [0, 0, 1], 2)
  }
  bar(t(-0.5, -1, 1), t(0.5, -1, 1), 0, e)
  bar(t(0.5, -1, 1), t(0.5, 0, 1), -e, 0)
  bar(t(-0.5, 0, 1), t(-0.5, -1, 1), e, 0)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1))
  g.setAttribute('aOff', new THREE.Float32BufferAttribute(offs, 3))
  g.setIndex(idx)
  return g
}

const LOOK_PARS = /* glsl */ `
  uniform vec3 uFinishTint;
  uniform float uFinishMix;
  uniform float uFinishRelief;
  uniform float uWindowGlow;
  uniform vec3 uGlowColor;
  varying vec3 vKitPos;
  varying vec3 vKitN;
  ${OPEN_PARS}
`
/** The same finish and the same loss of sky between walls as the facades behind. */
const LOOK_MAIN = /* glsl */ `
  {
    float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    diffuseColor.rgb = mix(diffuseColor.rgb, uFinishTint * mix(1.0, clamp(sqrt(lum / 0.36), 0.45, 1.3), uFinishRelief) * 0.62, uFinishMix);
  }
`
const LOOK_SKY = /* glsl */ `
  #include <aomap_fragment>
  {
    float seen = cityOpen(vKitPos + vec3(vKitN.x, 0.0, vKitN.z) * 2.8).x;
    reflectedLight.indirectDiffuse *= mix(seen, 1.0, 0.25);
    reflectedLight.indirectSpecular *= seen;
  }
`
/** A pane shows the street in front of it, and above the roofs the sky, more at a slant. */
const KIT_GLASS = /* glsl */ `
  if (kitDark > 0.0) {
    vec3 kitSee = normalize(vKitPos - cameraPosition), kitBack = reflect(kitSee, normalize(vKitN));
    float slant = 1.0 - abs(dot(kitSee, normalize(vKitN)));
    float sky = smoothstep(0.02, 0.30, kitBack.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.11, 0.11, 0.105), vec3(0.34, 0.39, 0.44), sky) * (0.75 + 0.6 * slant * slant), kitDark);
  }
`
const KIT_VERTEX = /* glsl */ `
  vec4 kitWorld = vec4(transformed, 1.0);
  vec3 kitN = objectNormal;
  #ifdef USE_INSTANCING
    kitWorld = instanceMatrix * kitWorld;
    kitN = mat3(instanceMatrix) * (kitN / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
  #endif
  vKitPos = (modelMatrix * kitWorld).xyz;
  vKitN = normalize(mat3(modelMatrix) * kitN);
`

function boxMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.88 })
  m.name = 'house-kit'
  m.customProgramCacheKey = () => 'house-kit-5'
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, FACADE_LOOK, OPEN_UNIFORMS)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKitPos;\nvarying vec3 vKitN;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${KIT_VERTEX}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LOOK_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat kitDark = 1.0 - smoothstep(0.045, 0.06, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
// Brighter than white is a fitting: opal by day, lit after dark.
float kitLamp = step(1.01, diffuseColor.r);
vec3 kitLight = diffuseColor.rgb;
diffuseColor.rgb = min(diffuseColor.rgb, vec3(0.80));
${KIT_GLASS}\n${LOOK_MAIN}`)
      // The panes of a gallery are the darkest boxes, and they are glass.
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.16, kitDark);')
      // After dark somebody is in behind them.
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uWindowGlow * (uGlowColor * kitDark * 0.34 + kitLight * kitLamp * 0.9);')
      .replace('#include <aomap_fragment>', LOOK_SKY)
  }
  return m
}

const BALCONY_VERTEX_PARS = /* glsl */ `
  attribute float aPart;
  attribute vec3 aOff;
  attribute float aRail;
  varying float vPart;
  varying float vRail;
  varying vec3 vOwn;
`
const BALCONY_VERTEX = /* glsl */ `
  #include <begin_vertex>
  vPart = aPart; vRail = aRail; vOwn = position;
  #ifdef USE_INSTANCING
    vec3 kitScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    transformed += aOff / kitScale;
    vOwn = position * kitScale + aOff;
  #endif
`

function balconyMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.8, alphaTest: 0.35 })
  m.name = 'house-balcony'
  // Bars thinner than a pixel cover their share of it. Alpha itself stays out of the canvas (tree-crowns).
  m.alphaToCoverage = true
  m.blending = THREE.CustomBlending
  m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor
  m.customProgramCacheKey = () => 'house-balcony-2'
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, FACADE_LOOK, OPEN_UNIFORMS)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${BALCONY_VERTEX_PARS}\nvarying vec3 vKitPos;\nvarying vec3 vKitN;`)
      .replace('#include <begin_vertex>', `${BALCONY_VERTEX}\n${KIT_VERTEX}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vPart;
        varying float vRail;
        varying vec3 vOwn;
        ${LOOK_PARS}
        float kitStripes(float x, float period, float bar) {
          float w = max(fwidth(x), 1e-4), d = abs(fract(x / period) - 0.5) * period;
          return mix(clamp((bar * 0.5 - d) / w + 0.5, 0.0, 1.0), bar / period, clamp(w / period * 1.4 - 0.35, 0.0, 1.0));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float kitRough = 0.86, kitAlpha = 1.0;
        if (vPart > 0.5) {
          float along = abs(vOwn.x) + abs(vOwn.y), high = vOwn.z;
          vec3 iron = vec3(0.022, 0.024, 0.026);
          if (vRail < 0.5) {
            diffuseColor.rgb = iron; kitRough = 0.55;
            if (vPart < 1.5) kitAlpha = max(kitStripes(along, 0.115, 0.022), step(abs(high - 0.09), 0.018));
          } else if (vRail < 1.5) {
            // Render, with a coping.
            diffuseColor.rgb *= vPart > 1.5 ? 1.08 : 0.94;
          } else if (vRail < 2.5) {
            diffuseColor.rgb = vPart > 1.5 ? vec3(0.32, 0.33, 0.34) : vec3(0.20, 0.27, 0.29);
            kitRough = vPart > 1.5 ? 0.4 : 0.12;
          } else {
            kitRough = 0.9;
            if (vPart < 1.5) { kitAlpha = max(kitStripes(along, 0.17, 0.142), step(abs(high - 0.12), 0.05)); diffuseColor.rgb *= 0.9 + 0.2 * fract(sin(floor(along / 0.17) * 12.9) * 437.5); }
          }
        }
        diffuseColor.a = kitAlpha;
        ${LOOK_MAIN}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = kitRough;')
      .replace('#include <aomap_fragment>', LOOK_SKY)
  }
  return m
}

/** In the shadow map an iron railing is air: solid, it threw the shade of a wall. */
function balconyDepth(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  m.customProgramCacheKey = () => 'house-balcony-depth'
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${BALCONY_VERTEX_PARS}`)
      .replace('#include <begin_vertex>', `${BALCONY_VERTEX}\nif (aPart > 0.5 && aPart < 1.5 && aRail < 0.5) transformed = vec3(0.0);`)
  }
  return m
}

/**
 * The layer, ready to join the buildings: the kit is in metres round `origin`, the map in
 * its own units. A square per step (steps). Null when there is nothing to stand out.
 */
export function* houseReliefSteps(kit: ReliefKit, origin: { x: number; y: number }, metresToNormalized: number): Steps<THREE.Group | null> {
  if (kit.empty) return null
  const group = new THREE.Group()
  group.name = 'osm-house-relief'
  group.position.set(origin.x, origin.y, 0)
  group.scale.setScalar(metresToNormalized)
  group.renderOrder = 5
  // Squares speak through what holds them (sun-cascade's casters).
  group.userData.squares = true
  function* share(list: number[], stride: number, name: string, geometry: THREE.BufferGeometry, material: THREE.Material, sizeM: number, cast: boolean, depth?: THREE.Material): Steps<void> {
    const cells = new Map<string, number[]>()
    for (let i = 0; i < list.length; i += stride) {
      const k = `${Math.floor(list[i] / SQUARE_M)},${Math.floor(list[i + 1] / SQUARE_M)}`
      const at = cells.get(k)
      if (at) at.push(i); else cells.set(k, [i])
    }
    yield
    for (const at of cells.values()) {
      const n = at.length, rail = stride === BALCONY_STRIDE ? new Float32Array(n) : null
      // Each square needs numbers of its own beside the shape it shares.
      const own = rail ? geometry.clone() : geometry
      const matrix = new Float32Array(n * 16), colour = new Float32Array(n * 3)
      for (let k = 0; k < n; k++) {
        const i = at[k], o = k * 16, ux = list[i + 3], uy = list[i + 4], long = list[i + 5], deep = list[i + 6]
        matrix[o] = ux * long; matrix[o + 1] = uy * long
        matrix[o + 4] = -uy * deep; matrix[o + 5] = ux * deep
        matrix[o + 10] = list[i + 7]
        matrix[o + 12] = list[i]; matrix[o + 13] = list[i + 1]; matrix[o + 14] = list[i + 2]; matrix[o + 15] = 1
        colour[k * 3] = list[i + 8]; colour[k * 3 + 1] = list[i + 9]; colour[k * 3 + 2] = list[i + 10]
        if (rail) rail[k] = list[i + 11]
      }
      const mesh = new THREE.InstancedMesh(own, material, 0)
      mesh.instanceMatrix = new THREE.InstancedBufferAttribute(matrix, 16)
      mesh.instanceColor = new THREE.InstancedBufferAttribute(colour, 3)
      mesh.count = n
      if (rail) own.setAttribute('aRail', new THREE.InstancedBufferAttribute(rail, 1))
      if (depth) mesh.customDepthMaterial = depth
      mesh.name = name
      mesh.renderOrder = 5
      mesh.computeBoundingSphere()
      mesh.updateMatrix(); mesh.matrixAutoUpdate = false
      mesh.userData.citySquare = { levels: [{ geometry: own, errorM: 0 }], sizeM }
      if (!cast) mesh.userData.receiveOnly = true
      group.add(mesh)
      yield
    }
  }
  const box = unitBox(), paint = boxMaterial()
  yield* share(kit.fine, BOX_STRIDE, 'osm-house-trim', box, paint, SIZE_M.fine, false)
  yield* share(kit.bold, BOX_STRIDE, 'osm-house-parts', box, paint, SIZE_M.bold, true)
  yield* share(kit.balconies, BALCONY_STRIDE, 'osm-house-balconies', unitBalcony(), balconyMaterial(), SIZE_M.balcony, true, balconyDepth())
  return group
}
