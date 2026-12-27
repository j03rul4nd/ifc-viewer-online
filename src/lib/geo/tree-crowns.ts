// ─── tree crowns ──────────────────────────────────────────────────────────────
// WHAT A TREE LOOKS LIKE FROM THE PAVEMENT, AND HOW IT TURNS INTO THE FAR ONE.
//
// Every tree of the district is one instance of a smooth low-poly crown
// (tree-geometry). That is right from the air and wrong from the ground, where
// it is a green boulder on a stick. The trees nearest the camera get a second,
// small set of instances on top: a bark trunk that forks into limbs, and a
// shell of leaf sprays standing on the skin of the same crown.
//
// THE FAR CROWN NEVER GOES AWAY. Close by it shrinks and darkens into the shade
// inside the tree, while the sprays grow out of it. So there is no swap to see,
// no dither, and the sprays hide little: behind them is a solid crown that the
// depth test stops at. Both sides read the same distance in the same frame, so
// they cannot disagree about where the change happens.
//
// Cost: one draw per species in view, at most NEAR_TREE_CAP trees of about 200
// triangles, chosen again only when the camera has moved a few metres.
//
// Everything is procedural: the leaf sprays are painted on a canvas once.

import * as THREE from 'three'
import type { TreeShape } from './feature-variation'
import { TREE_PROPORTIONS, canopyGeometry } from './tree-geometry'

/** Most trees of one species drawn with leaves at once. */
export const NEAR_TREE_CAP = 150
/** Beyond this no tree has leaves, however few there are. */
export const NEAR_TREE_MAX_M = 130
/** Chosen this much further out than they show, so moving needs no new choice. */
const NEAR_MARGIN_M = 8
/** The camera moves this far before the nearest trees are looked for again. */
const RESELECT_M = 3

/** Trunk radius of a tree, metres, from the two sizes the data gives. */
export function trunkRadiusM(crownRadiusM: number, heightM: number, shape: TreeShape): number {
  const r = shape === 'palm' ? 0.13 + heightM * 0.008 : 0.028 * crownRadiusM + 0.0105 * heightM
  return Math.min(0.5, Math.max(0.05, r))
}

/**
 * A crown wider than its own height reads as a parasol. The clear trunk takes
 * its share of a low tree, so a size nobody measured gives way; a tagged one
 * is only held to what a tree can stand under.
 */
export function crownRadiusFor(radiusM: number, heightM: number, shape: TreeShape, tagged: boolean): number {
  return shape === 'palm' ? radiusM : Math.min(radiusM, heightM * (tagged ? 0.5 : 0.37))
}

/** Share of the tree's height where the crown begins. */
export function crownBase(shape: TreeShape): number {
  const p = TREE_PROPORTIONS[shape]
  return p.trunk - (1 - p.trunk) * p.crownDrop
}

function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), s | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── Painted leaves ────────────────────────────────────────────────────────────

type G2 = CanvasRenderingContext2D

function canvas(w: number, h: number): { cv: HTMLCanvasElement; g: G2 } | null {
  if (typeof document === 'undefined') return null
  const cv = document.createElement('canvas')
  cv.width = w; cv.height = h
  const g = cv.getContext('2d')
  return g ? { cv, g } : null
}

function leaf(g: G2, x: number, y: number, a: number, len: number, wid: number, v: number): void {
  g.save(); g.translate(x, y); g.rotate(a)
  g.fillStyle = `rgb(${v | 0},${v | 0},${v | 0})`
  g.beginPath(); g.moveTo(0, 0)
  g.bezierCurveTo(len * 0.25, -wid, len * 0.7, -wid * 0.8, len, 0)
  g.bezierCurveTo(len * 0.7, wid * 0.8, len * 0.25, wid, 0, 0)
  g.fill()
  // One half of the blade turns from the light: at close range that is a leaf.
  g.fillStyle = 'rgba(0,0,0,0.16)'
  g.beginPath(); g.moveTo(0, 0)
  g.bezierCurveTo(len * 0.25, wid, len * 0.7, wid * 0.8, len, 0)
  g.fill()
  g.restore()
}

let atlas: THREE.Texture | null = null

/**
 * Four cells, value only (the instance carries the hue): two broadleaf sprays,
 * a bough of needles and a palm frond.
 */
export function crownAtlas(): THREE.Texture | null {
  if (atlas) return atlas
  const C = 512
  const c = canvas(C * 2, C * 2)
  if (!c) return null
  const { cv, g } = c
  const r = rng(11)
  for (let cell = 0; cell < 2; cell++) {
    const cx = C / 2 + cell * C, cy = C / 2
    // A few overlapping tufts, not one rosette: leaves that all point away from
    // the middle turn every spray into the same flower. Shaded ones first.
    const tufts = Array.from({ length: 7 }, (_, i) => {
      const a = i * 2.39996 + cell, d = i === 0 ? 0 : 62 + r() * 58
      return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, r: 74 + r() * 34 }
    })
    g.strokeStyle = 'rgb(60,56,48)'; g.lineWidth = 3
    for (const t of tufts) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(t.x, t.y); g.stroke() }
    for (let pass = 0; pass < 4; pass++) for (const t of tufts) for (let k = 0; k < 26; k++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * t.r
      const len = 19 + r() * 13
      leaf(g, t.x + Math.cos(a) * d, t.y + Math.sin(a) * d, a + (r() - 0.5) * 3.4, len, len * (0.32 + r() * 0.1), 58 + pass * 36 + r() * 58)
    }
  }
  // A fir bough seen from the side: twigs that leave the stem at their own angle
  // and hang, each with fine needles. Thick strokes in even rows read as a
  // herringbone weave from three metres away; what a fir shows is fringe.
  {
    const cx = C / 2, y0 = C, ROWS = 14
    for (let pass = 0; pass < 3; pass++) for (let row = 0; row < ROWS; row++) {
      const reach = 40 + 176 * Math.pow(Math.min(1, (row + 1.5) / 10), 0.8) * (row > 11 ? 0.82 : 1)
      for (const side of [-1, 1]) for (let twig = 0; twig < 2; twig++) {
        const y = y0 + 24 + (row + r() * 0.9) * 31, len = reach * (0.62 + r() * 0.42)
        const lean = -0.12 + r() * 0.42, sag = 0.25 + r() * 0.5, tone = 34 + pass * 44 + r() * 52
        const at = (u: number): [number, number] => [cx + side * len * u * Math.cos(lean), y + len * (Math.sin(lean) * u + sag * 0.42 * u * u)]
        g.strokeStyle = 'rgb(66,60,50)'; g.lineWidth = 3
        g.beginPath(); g.moveTo(...at(0)); g.quadraticCurveTo(...at(0.55), ...at(1)); g.stroke()
        const n = Math.ceil(len / 3.6)
        for (let k = 0; k < n; k++) {
          const u = ((k + r()) / n) * 1.07 - 0.07, [x, yy] = at(u), along = Math.atan2(Math.sin(lean) + sag * 0.84 * u, Math.cos(lean))
          for (const hand of [-1, 1]) {
            const dir = along + hand * (0.45 + r() * 0.75), l = (15 + r() * 12) * (1.12 - 0.5 * u), v = Math.min(235, tone + u * 46 + r() * 30)
            g.strokeStyle = `rgb(${v | 0},${v | 0},${v | 0})`; g.lineWidth = 1.7 + r() * 0.9
            g.beginPath(); g.moveTo(x, yy); g.lineTo(x + side * Math.cos(dir) * l, yy + Math.sin(dir) * l); g.stroke()
          }
        }
      }
    }
  }
  // A palm frond, foot at the left: leaflets that lie back towards the tip.
  {
    const x0 = C + 8, cy = C + C / 2
    g.strokeStyle = 'rgb(176,176,176)'; g.lineWidth = 9
    g.beginPath(); g.moveTo(x0, cy); g.lineTo(x0 + 486, cy); g.stroke()
    for (let k = 0; k < 46; k++) {
      const t = 0.1 + (k / 46) * 0.9, x = x0 + t * 470
      const len = 215 * Math.sin(Math.min(1, 0.22 + t * 0.95) * Math.PI) ** 0.6 * (t > 0.9 ? 0.75 : 1) + 24
      for (let side = -1; side <= 1; side += 2) leaf(g, x, cy, side * (1.05 - t * 0.55 + (r() - 0.5) * 0.12), len, 8.5, 108 + t * 70 + r() * 48)
    }
  }
  atlas = finish(new THREE.CanvasTexture(cv), 4)
  // Colour times alpha, so that dividing by the filtered alpha gives it back.
  atlas.premultiplyAlpha = true
  return atlas
}

let mass: THREE.Texture | null = null

/** Overlapping leaves with no holes, tiling: the skin of a crown further away. */
export function leafMass(): THREE.Texture | null {
  if (mass) return mass
  const N = 256
  const c = canvas(N, N)
  if (!c) return null
  const r = rng(5)
  c.g.fillStyle = 'rgb(84,84,84)'; c.g.fillRect(0, 0, N, N)
  for (let i = 0; i < 620; i++) {
    const x = r() * N, y = r() * N, a = r() * 6.283, len = 20 + r() * 14, v = 66 + (i / 620) * 104 + r() * 62
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) {
      if (x + dx < -40 || x + dx > N + 40 || y + dy < -40 || y + dy > N + 40) continue
      leaf(c.g, x + dx, y + dy, a, len, len * 0.36, v)
    }
  }
  mass = finish(new THREE.CanvasTexture(c.cv), 2)
  mass.wrapS = mass.wrapT = THREE.RepeatWrapping
  return mass
}

function finish(t: THREE.CanvasTexture, anisotropy: number): THREE.Texture {
  t.colorSpace = THREE.NoColorSpace
  t.anisotropy = anisotropy
  t.generateMipmaps = true
  t.minFilter = THREE.LinearMipmapLinearFilter
  return t
}

// ── Geometry ──────────────────────────────────────────────────────────────────

/** `aPart`: what a vertex belongs to. */
const BARK = 0, SPRAY = 1, FROND = 2

class TreeSoup {
  pos: number[] = []; nrm: number[] = []; corner: number[] = []; uv: number[] = []; part: number[] = []; shade: number[] = []
  vert(p: number[], n: number[], c: number[], uv: [number, number], part: number, shade: number): void {
    this.pos.push(...p); this.nrm.push(...n); this.corner.push(...c); this.uv.push(...uv); this.part.push(part); this.shade.push(shade)
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('aCorner', new THREE.Float32BufferAttribute(this.corner, 3))
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1))
    g.setAttribute('aShade', new THREE.Float32BufferAttribute(this.shade, 1))
    return g
  }
}

/** A tapering limb: the axis in the tree's unit frame, the girth in trunk radii. */
function limb(s: TreeSoup, path: ReadonlyArray<readonly [x: number, y: number, z: number, girth: number]>, sides: number, z0: number): void {
  for (let i = 0; i + 1 < path.length; i++) for (let k = 0; k < sides; k++) {
    const at = (p: readonly [number, number, number, number], a: number) => {
      const c = Math.cos(a), n = Math.sin(a)
      // Under the crown the light goes: the limbs darken into the leaves.
      s.vert([p[0], p[1], p[2]], [c, n, 0.1], [c * p[3], n * p[3], 0], [a, p[2]], BARK, p[2] < z0 ? 1 : Math.max(0.45, 1 - (p[2] - z0) * 2.4))
    }
    const a0 = (k / sides) * Math.PI * 2, a1 = ((k + 1) / sides) * Math.PI * 2
    at(path[i], a0); at(path[i], a1); at(path[i + 1], a1)
    at(path[i], a0); at(path[i + 1], a1); at(path[i + 1], a0)
  }
}

/** Farthest point of a crown from its heart in one direction (unit frame). */
function skinAt(geo: THREE.BufferGeometry, heart: THREE.Vector3, dir: THREE.Vector3): THREE.Vector3 {
  const ray = new THREE.Ray(heart, dir), hit = new THREE.Vector3(), best = heart.clone()
  const p = geo.getAttribute('position'), ix = geo.index
  const n = ix ? ix.count : p.count, at = (i: number) => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(i) : i)
  for (let i = 0; i < n; i += 3) {
    if (ray.intersectTriangle(at(i), at(i + 1), at(i + 2), false, hit) && hit.distanceToSquared(heart) > best.distanceToSquared(heart)) best.copy(hit)
  }
  return best
}

const SPRAYS: Record<TreeShape, number> = { broadleaf: 64, needleleaf: 58, columnar: 74, palm: 0, pine: 64 }

/**
 * One near tree in the unit frame of the whole tree: foot at 0, one tall, crown
 * radius one. Limb girth and spray size are kept apart (`aCorner`) because the
 * three scale differently: a tall narrow tree must not have oval leaves.
 */
export function nearTreeGeometry(shape: TreeShape): THREE.BufferGeometry {
  const s = new TreeSoup(), r = rng(shape.length * 97)
  const z0 = crownBase(shape), crownH = 1 - z0
  if (shape === 'palm') {
    limb(s, [[0, 0, -0.03, 1.5], [0.02, 0, 0.12, 1.02], [0.05, 0.02, 0.45, 0.82], [0.03, 0.01, z0 + 0.03, 0.9]], 8, 1)
    const top = [0.03, 0.01, z0 + 0.03]
    const FRONDS = 22, SEG = 4
    for (let i = 0; i < FRONDS; i++) {
      const a = i * 2.39996, lift = 1 - i / FRONDS, reach = 0.72 + r() * 0.22
      const c = Math.cos(a), n = Math.sin(a), w = 0.2
      const at = (t: number, side: number): number[] => {
        // Young fronds stand up in the middle, old ones hang below the head.
        const out = reach * (t - 0.18 * lift * t * t), z = crownH * ((0.25 + lift * 1.75) * t - (0.95 + 0.3 * (1 - lift)) * t * t)
        const fold = Math.abs(side) * -0.03
        return [top[0] + c * out - n * side * w * 0.8, top[1] + n * out + c * side * w * 0.8, top[2] + z + fold]
      }
      for (let k = 0; k < SEG; k++) {
        const t0 = k / SEG, t1 = (k + 1) / SEG, u = (t: number) => 0.5 + t * 0.5
        const put = (t: number, side: number) => s.vert(at(t, side), [c * 0.45, n * 0.45, 0.8], [0, 0, 0], [u(t), 0.25 + side * 0.24], FROND, 0.55 + 0.45 * lift * (0.4 + 0.6 * t))
        put(t0, -1); put(t1, -1); put(t1, 1); put(t0, -1); put(t1, 1); put(t0, 1)
      }
    }
    return s.geometry()
  }

  // ── Bark ──
  const heartZ = z0 + crownH * 0.42
  if (shape === 'broadleaf' || shape === 'pine') {
    limb(s, [[0, 0, -0.03, 1.45], [0.004, 0, 0.035, 1.05], [0.012, 0.006, z0 * 0.86, 0.80]], 7, z0)
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + r() * 0.6, out = 0.40 + r() * 0.22, up = z0 + crownH * (0.42 + r() * 0.22)
      const c = Math.cos(a), n = Math.sin(a)
      limb(s, [
        [0.012, 0.006, z0 * (0.80 + r() * 0.08), 0.58], [c * out * 0.42, n * out * 0.42, z0 + (up - z0) * 0.34, 0.36],
        [c * out, n * out, up, 0.12],
      ], 5, z0)
    }
  } else {
    limb(s, [[0, 0, -0.03, 1.4], [0, 0, 0.05, 1], [0, 0, heartZ, 0.6]], 6, z0)
  }

  // ── Leaves ──
  const crown = canopyGeometry(shape)
  crown.scale(1, 1, crownH); crown.translate(0, 0, z0)
  const heart = new THREE.Vector3(0, 0, heartZ), dir = new THREE.Vector3()
  const count = SPRAYS[shape]
  const sprays = Array.from({ length: count }, (_, i) => {
    let c: THREE.Vector3, out: THREE.Vector3, size: number, cell: [number, number]
    if (shape === 'needleleaf') {
      const t = Math.pow(i / count, 0.82), a = i * 2.39996, rad = 0.88 * (1 - t) + 0.02
      c = new THREE.Vector3(Math.cos(a) * rad * 0.74, Math.sin(a) * rad * 0.74, z0 + crownH * (0.08 + t * 0.86))
      out = new THREE.Vector3(Math.cos(a), Math.sin(a), 0.5).normalize()
      size = 0.20 + 0.34 * (1 - t); cell = [0, 0]
    } else {
      const y = 1 - ((i + 0.5) / count) * 1.86, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996
      dir.set(Math.cos(a) * q, Math.sin(a) * q, y * crownH * 0.9).normalize()
      c = skinAt(crown, heart, dir)
      out = c.clone().sub(heart); out.z /= crownH; out.normalize()
      size = shape === 'columnar' ? 0.44 + r() * 0.12 : 0.31 + r() * 0.17
      // Pulled in so the tips of the spray, not its middle, make the outline.
      c.lerp(heart, shape === 'columnar' ? 0.20 : 0.08 + r() * 0.22)
      cell = [r() < 0.5 ? 0 : 0.5, 0.5]
    }
    return { c, out, size, cell, roll: shape === 'needleleaf' ? (r() - 0.5) * 0.9 : r() * 6.283 }
  })
  for (const { c, out, size, cell, roll } of sprays) {
    const up = (c.z - z0) / crownH
    // The skirt of a crown is in its own shade.
    const shade = 0.52 + 0.48 * Math.min(1, Math.max(0, up * 1.15 + out.z * 0.25))
    const ca = Math.cos(roll) * size, sa = Math.sin(roll) * size
    const put = (x: number, y: number) => s.vert([c.x, c.y, c.z], [out.x, out.y, out.z + 0.12], [x * ca - y * sa, x * sa + y * ca, 1],
      [cell[0] + (x + 1) * 0.25, cell[1] + (y + 1) * 0.25], SPRAY, shade)
    put(-1, -1); put(1, -1); put(1, 1); put(-1, -1); put(1, 1); put(-1, 1)
  }
  crown.dispose()
  return s.geometry()
}

// ── Materials ─────────────────────────────────────────────────────────────────

interface CrownUniforms {
  uTime: { value: number }
  uNearR: { value: number }
}

const NEARNESS_GLSL = /* glsl */ `
  uniform float uNearR;
  // 1 on a tree that has all its leaves, 0 where it is only a crown.
  float treeNearness(vec3 seat) {
    float d = length((modelViewMatrix * vec4(seat, 1.0)).xyz);
    return 1.0 - smoothstep(uNearR * 0.72, uNearR, d);
  }
`
/** Leaves darker than the map's painted greens: a crown is mostly its own shade. */
const LEAF_TONE = 'vec3(0.50, 0.57, 0.33)'

/** What is left of the far crown inside a near one. Between a palm's fronds there is only sky. */
const CORE: Record<TreeShape, number> = { broadleaf: 0.76, columnar: 0.66, needleleaf: 0.76, palm: 0, pine: 0.72 }

/** The far crown, and the shade inside a near one. */
export function createCrownMaterial(uniforms: CrownUniforms, shape: TreeShape = 'broadleaf'): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.95 })
  m.name = 'tree-crown'
  m.customProgramCacheKey = () => 'tree-crown'
  m.userData.uniforms = uniforms
  m.userData.animated = true
  const map = leafMass()
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uLeafMass: { value: map }, uCore: { value: CORE[shape] } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        ${NEARNESS_GLSL}
        uniform float uTime, uCore;
        varying vec3 vCrown;
        varying float vNearness;`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vCrown = position; vNearness = 0.0;
        #ifdef USE_INSTANCING
          vNearness = treeNearness(instanceMatrix[3].xyz);
          vec3 heart = vec3(0.0, 0.0, 0.46);
          transformed = heart + (transformed - heart) * mix(1.0, uCore, vNearness);
          float ph = dot(fract(instanceMatrix[3].xy * 4.0e5), vec2(6.2832, 8.23));
          transformed.xy += vec2(0.8, 0.45) * (sin(uTime * 1.2 + ph) * 0.6 + sin(uTime * 2.7 + ph * 1.7) * 0.25) * 0.02 * position.z * position.z;
        #endif`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uLeafMass;
        varying vec3 vCrown;
        varying float vNearness;`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        {
          // Clumps, then leaves; both fade into their mean in the mips.
          vec2 uvc = vec2(vCrown.x + 0.62 * vCrown.y, vCrown.z * 1.25 + 0.55 * vCrown.y - 0.38 * vCrown.x);
          float lum = texture2D(uLeafMass, uvc * 0.9).g * 0.65 + texture2D(uLeafMass, uvc.yx * 0.31).g * 0.55;
          float under = mix(0.50, 1.0, smoothstep(-0.05, 0.62, vCrown.z));
          diffuseColor.rgb *= ${LEAF_TONE} * (0.24 + 1.12 * lum) * under * mix(1.0, 0.36, vNearness);
        }`)
  }
  return m
}

/** Bark for the far trunks: they step aside where the near tree brings its own. */
export function createFarTrunkMaterial(uniforms: CrownUniforms, tint: THREE.Color): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: tint, metalness: 0, roughness: 0.95 })
  m.name = 'tree-trunk'
  m.customProgramCacheKey = () => 'tree-trunk'
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${NEARNESS_GLSL}`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
          if (treeNearness(instanceMatrix[3].xyz) > 0.0) transformed = vec3(0.0);
        #endif`)
  }
  return m
}

export function createNearTreeMaterial(uniforms: CrownUniforms, bark: THREE.Color): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.42 })
  m.name = 'near-tree'
  m.alphaToCoverage = true
  // Coverage is taken from alpha, but alpha must not reach the canvas: where it
  // did, the page showed through every leaf's edge as a white line.
  m.blending = THREE.CustomBlending
  m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor
  m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor
  m.customProgramCacheKey = () => 'near-tree'
  m.userData.uniforms = uniforms
  m.userData.animated = true
  const map = crownAtlas()
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uLeaves: { value: map }, uBark: { value: bark } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        ${NEARNESS_GLSL}
        attribute vec3 aCorner;
        attribute float aPart;
        attribute float aShade;
        attribute float aTrunkM;
        uniform float uTime;
        varying vec2 vLeafUv;
        varying float vPart;
        varying float vShade;`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vLeafUv = uv; vPart = aPart; vShade = aShade;
        float crownM = length((modelViewMatrix * vec4(instanceMatrix[0].xyz, 0.0)).xyz);
        float grown = treeNearness(instanceMatrix[3].xyz);
        if (aPart < 0.5) transformed.xy += aCorner.xy * aTrunkM / crownM;
        else {
          float ph = dot(fract(instanceMatrix[3].xy * 4.0e5), vec2(6.2832, 8.23));
          transformed.xy += vec2(0.8, 0.45) * (sin(uTime * 1.2 + ph) * 0.6 + sin(uTime * 2.7 + ph * 1.7) * 0.25) * 0.02 * position.z * position.z;
        }
        if (aPart > 1.5) transformed.xy *= mix(0.6, 1.0, grown);`)
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        if (aPart > 0.5 && aPart < 1.5) {
          // A spray faces the camera and rustles about its own stalk.
          float fl = sin(uTime * 3.1 + position.x * 23.0 + position.y * 17.0) * 0.035;
          vec2 c = aCorner.xy + vec2(-aCorner.y, aCorner.x) * fl;
          mvPosition.xy += c * crownM * grown;
          // Towards the eye by a third of itself, clear of the crown behind it.
          mvPosition.xyz *= 1.0 - min(0.3, 0.12 * crownM / max(1.0, -mvPosition.z));
        }
        gl_Position = grown > 0.0 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uLeaves;
        uniform vec3 uBark;
        varying vec2 vLeafUv;
        varying float vPart;
        varying float vShade;`)
      .replace('#include <color_fragment>', /* glsl */ `
        if (vPart > 0.5) {
          vec2 dpx = max(abs(dFdx(vLeafUv)), abs(dFdy(vLeafUv))) * 1024.0;
          vec4 t = texture2D(uLeaves, vLeafUv);
          // Mips average the holes in: without this a spray thins out and
          // twinkles as it goes away.
          diffuseColor.a = min(1.0, t.a * (1.0 + 0.28 * max(0.0, log2(max(dpx.x, dpx.y)))));
          if (diffuseColor.a < alphaTest) discard;
          float lum = t.g / max(t.a, 0.08);
          #ifdef USE_COLOR
            diffuseColor.rgb = vColor.rgb;
          #endif
          diffuseColor.rgb *= ${LEAF_TONE} * (0.22 + 1.55 * lum * lum + 0.36 * lum) * vShade;
        } else {
          float grain = sin(vLeafUv.x * 9.0 + sin(vLeafUv.y * 60.0) * 0.7) * 0.10;
          diffuseColor.rgb = uBark * (0.95 + grain) * vShade;
          diffuseColor.a = 1.0;
        }`)
      // Leaves are lit as one volume: the back of a spray is not a dark side.
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
  }
  return m
}

// ── Which trees are near ──────────────────────────────────────────────────────

/**
 * The radius inside which at most `cap` of the distances fall, never past
 * `maxM`, and the trees to have ready for it (a margin further out).
 */
export function nearestTrees(
  xyz: Float64Array, eye: readonly [number, number, number], cap: number, maxM: number, marginM = NEAR_MARGIN_M,
): { radiusM: number; picked: number[] } {
  const reach = maxM + marginM, bins = new Uint32Array(Math.ceil(reach) + 1)
  const n = xyz.length / 3
  const near: number[] = [], dist: number[] = []
  for (let i = 0; i < n; i++) {
    const dx = xyz[i * 3] - eye[0], dy = xyz[i * 3 + 1] - eye[1], dz = xyz[i * 3 + 2] - eye[2]
    const d2 = dx * dx + dy * dy + dz * dz
    if (d2 >= reach * reach) continue
    const d = Math.sqrt(d2)
    near.push(i); dist.push(d); bins[Math.floor(d)]++
  }
  let edge = 0, total = 0
  while (edge < reach && total + (bins[edge] ?? 0) <= cap) { total += bins[edge] ?? 0; edge++ }
  edge = Math.min(edge, reach)
  // Nearest first: the leaves in front hide the ones behind before they are shaded.
  const order = near.map((_, k) => k).filter((k) => dist[k] < edge).sort((a, b) => dist[a] - dist[b])
  return { radiusM: Math.max(1, edge - marginM), picked: order.map((k) => near[k]) }
}

export interface NearTree {
  /** The foot, in the layer's own frame. */
  x: number; y: number; z: number
  /** The whole tree's matrix in that frame: crown radius by height. */
  matrix: THREE.Matrix4
  trunkM: number
}

/**
 * The near set of one species, and the far crowns that hand over to it. The
 * choice runs inside the far mesh's own draw, so nobody has to tick it; what it
 * writes is on screen a frame later, which the margin covers.
 */
export function attachNearTrees(
  canopy: THREE.InstancedMesh, trees: ReadonlyArray<NearTree>, shape: TreeShape, uniforms: CrownUniforms,
  mToN: number, bark: THREE.Color,
): THREE.InstancedMesh {
  const cap = Math.min(NEAR_TREE_CAP, trees.length)
  const geo = nearTreeGeometry(shape)
  const trunk = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('aTrunkM', trunk)
  const mesh = new THREE.InstancedMesh(geo, createNearTreeMaterial(uniforms, bark), cap)
  mesh.name = `osm-near-${shape}`
  // The far crown, whole in the shadow pass, already casts this tree's shadow.
  mesh.userData.noShadow = true
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.count = 0
  const tint = new THREE.Color()
  mesh.setColorAt(0, tint)
  const xyz = new Float64Array(trees.length * 3)
  trees.forEach((t, i) => { xyz[i * 3] = t.x / mToN; xyz[i * 3 + 1] = t.y / mToN; xyz[i * 3 + 2] = t.z / mToN })
  const eye = new THREE.Vector3(), last = new THREE.Vector3(Infinity, 0, 0)
  let target = 0
  canopy.onBeforeRender = (_r, _s, camera) => {
    eye.setFromMatrixPosition(camera.matrixWorld)
    canopy.worldToLocal(eye).divideScalar(mToN)
    if (!(eye.distanceTo(last) < RESELECT_M)) {
      const jumped = !(eye.distanceTo(last) < NEAR_MARGIN_M)
      last.copy(eye)
      const { radiusM, picked } = nearestTrees(xyz, [eye.x, eye.y, eye.z], cap, NEAR_TREE_MAX_M)
      picked.forEach((i, k) => {
        mesh.setMatrixAt(k, trees[i].matrix)
        canopy.getColorAt(i, tint); mesh.setColorAt(k, tint)
        trunk.setX(k, trees[i].trunkM)
      })
      mesh.count = picked.length
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      trunk.needsUpdate = true
      target = radiusM
      // Never beyond the set: a far crown out there would step aside for nobody.
      uniforms.uNearR.value = jumped ? target : Math.min(uniforms.uNearR.value, target + NEAR_MARGIN_M)
    }
    // A crowded street has a shorter reach than an empty one: glide between them.
    uniforms.uNearR.value += (target - uniforms.uNearR.value) * 0.12
  }
  return mesh
}

/** A crown for the unlit city: its shade is painted into the vertices. */
export function shadeCrown(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = geo.getAttribute('position'), n = geo.getAttribute('normal')
  const c = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const v = (0.50 + 0.34 * Math.min(1, Math.max(0, p.getZ(i) * 1.3))) * (0.86 + 0.26 * (n.getZ(i) * 0.7 - n.getX(i) * 0.4 + n.getY(i) * 0.4))
    c[i * 3] = v; c[i * 3 + 1] = v; c[i * 3 + 2] = v * 0.86
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return geo
}
