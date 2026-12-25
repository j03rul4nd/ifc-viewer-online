// ─── PBR material swap for the photo look (T-408) ─────────────────────────────
// Fragments draws with MeshLambertMaterial and REASSIGNS mesh.material on every
// update (highlight changes rebuild a material array per mesh), so a permanent
// per-mesh swap would be undone, and swapping the engine's shared materials
// would corrupt its material list. Instead the swap is per frame: on
// scene.onBeforeRender every Lambert material that carries a preset colour is
// replaced by ONE shared PBR material for that preset, and onAfterRender puts
// the very same original objects back (kept in a WeakMap). Fragments never
// sees the PBR materials; turning the look off is just uninstalling the hooks.

import * as THREE from 'three'
import { PBR_PRESETS, type PbrKey } from './pbr-presets'

export type TextureLoaderFn = (url: string) => Promise<THREE.Texture>

export const PBR_TEXTURES: Partial<Record<PbrKey, { color: string; rough: string; metres: number }>> = {
  concrete: { color: '/env/pbr/concrete_color.jpg', rough: '/env/pbr/concrete_rough.jpg', metres: 2.5 },
  timber:   { color: '/env/pbr/timber_color.jpg',   rough: '/env/pbr/timber_rough.jpg',   metres: 1.2 },
}

const KEYS = Object.keys(PBR_PRESETS) as PbrKey[]
const presetColors = KEYS.map((k) => [k, new THREE.Color(PBR_PRESETS[k].color)] as const)

/** Which preset a Lambert material was painted with (by its colour), if any. */
export function presetOfColor(c: THREE.Color, tolerance = 0.02): PbrKey | null {
  for (const [k, pc] of presetColors) {
    if (Math.abs(pc.r - c.r) <= tolerance && Math.abs(pc.g - c.g) <= tolerance && Math.abs(pc.b - c.b) <= tolerance) return k
  }
  return null
}

/**
 * Box/triplanar projection in world space, metres → tiles. web-ifc gives no
 * UVs, so colour and roughness are sampled on the three world planes and
 * blended by the face normal (from screen-space derivatives: no extra varying
 * for normals, works for batched and instanced meshes alike).
 */
function addTriplanar(mat: THREE.MeshStandardMaterial, color: THREE.Texture, rough: THREE.Texture, metres: number): void {
  const uniforms = { tpColor: { value: color }, tpRough: { value: rough }, tpScale: { value: 1 / metres } }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTpWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 tpW = vec4(transformed, 1.0);
  #ifdef USE_BATCHING
    tpW = batchingMatrix * tpW;
  #endif
  #ifdef USE_INSTANCING
    tpW = instanceMatrix * tpW;
  #endif
  vTpWorld = (modelMatrix * tpW).xyz;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vTpWorld;
uniform sampler2D tpColor;
uniform sampler2D tpRough;
uniform float tpScale;
vec3 tpWeights() {
  vec3 n = abs(normalize(cross(dFdx(vTpWorld), dFdy(vTpWorld))));
  n = pow(n, vec3(4.0));
  return n / max(n.x + n.y + n.z, 1e-4);
}
vec4 tpSample(sampler2D t, vec3 w) {
  vec3 p = vTpWorld * tpScale;
  return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z;
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  vec3 tpw = tpWeights();
  diffuseColor.rgb *= tpSample(tpColor, tpw).rgb * 1.15;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor *= mix(0.75, 1.25, tpSample(tpRough, tpw).g);`)
  }
  mat.customProgramCacheKey = () => `photo-triplanar-${metres}`
  mat.needsUpdate = true
}

function makeMaterial(key: PbrKey): THREE.MeshStandardMaterial {
  const p = PBR_PRESETS[key]
  const m = new THREE.MeshStandardMaterial({
    color: p.color, roughness: p.roughness, metalness: p.metalness,
    transparent: p.opacity < 1, opacity: p.opacity, side: THREE.DoubleSide,
  })
  m.name = `photo-look-${key}`
  if (key === 'glass') { m.depthWrite = false; m.envMapIntensity = 2.2 }
  if (key === 'steel') m.envMapIntensity = 1.2
  // Textures multiply over the colour: start from white-ish so they read true.
  if (PBR_TEXTURES[key]) m.color.set(0xffffff).lerp(new THREE.Color(p.color), 0.9)
  return m
}

export interface PbrSwap {
  /** Shared material for a preset (one per class, created on first use). */
  materialFor(key: PbrKey): THREE.MeshStandardMaterial
  install(scene: THREE.Scene, roots: () => Iterable<THREE.Object3D>): void
  uninstall(): void
  /** Swap in / restore without a renderer (exposed for tests). */
  swapIn(roots: Iterable<THREE.Object3D>): void
  swapOut(): void
  loadTextures(): Promise<void>
  dispose(): void
}

export function createPbrSwap(loadTexture?: TextureLoaderFn): PbrSwap {
  const shared = new Map<PbrKey, THREE.MeshStandardMaterial>()
  const textures: THREE.Texture[] = []
  const mapping = new WeakMap<THREE.Material, THREE.Material | null>()
  const originals = new WeakMap<THREE.Mesh, THREE.Material | THREE.Material[]>()
  let swapped: THREE.Mesh[] = []
  let installed: { scene: THREE.Scene; before: THREE.Scene['onBeforeRender']; after: THREE.Scene['onAfterRender'] } | null = null

  function materialFor(key: PbrKey): THREE.MeshStandardMaterial {
    let m = shared.get(key)
    if (!m) { m = makeMaterial(key); shared.set(key, m) }
    return m
  }

  function mapOne(mat: THREE.Material): THREE.Material {
    let to = mapping.get(mat)
    if (to === undefined) {
      const lam = mat as THREE.MeshLambertMaterial
      const key = lam.isMeshLambertMaterial ? presetOfColor(lam.color) : null
      to = key ? materialFor(key) : null
      mapping.set(mat, to)
    }
    // A model cut at a storey stays cut when it is drawn with the stand-in.
    if (to) { to.clippingPlanes = mat.clippingPlanes; to.clipIntersection = mat.clipIntersection }
    return to ?? mat
  }

  function swapIn(roots: Iterable<THREE.Object3D>): void {
    for (const root of roots) {
      root.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh || !mesh.material) return
        const cur = mesh.material
        let next: THREE.Material | THREE.Material[]
        let changed = false
        if (Array.isArray(cur)) {
          next = cur.map((m) => { const t = mapOne(m); if (t !== m) changed = true; return t })
        } else {
          next = mapOne(cur); changed = next !== cur
        }
        if (!changed) return
        originals.set(mesh, cur)
        mesh.material = next
        swapped.push(mesh)
      })
    }
  }

  function swapOut(): void {
    for (const mesh of swapped) {
      const orig = originals.get(mesh)
      if (orig) mesh.material = orig
      originals.delete(mesh)
    }
    swapped = []
  }

  return {
    materialFor,
    swapIn,
    swapOut,
    install(scene, roots) {
      if (installed) return
      const before = scene.onBeforeRender
      const after = scene.onAfterRender
      installed = { scene, before, after }
      scene.onBeforeRender = function (...args) { before.apply(this, args); swapIn(roots()) }
      scene.onAfterRender = function (...args) { swapOut(); after.apply(this, args) }
    },
    uninstall() {
      swapOut()
      if (!installed) return
      installed.scene.onBeforeRender = installed.before
      installed.scene.onAfterRender = installed.after
      installed = null
    },
    async loadTextures() {
      if (!loadTexture) return
      await Promise.all((Object.entries(PBR_TEXTURES) as [PbrKey, NonNullable<typeof PBR_TEXTURES[PbrKey]>][]).map(async ([key, t]) => {
        const [color, rough] = await Promise.all([loadTexture(t.color), loadTexture(t.rough)])
        for (const tex of [color, rough]) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4; textures.push(tex) }
        color.colorSpace = THREE.SRGBColorSpace
        addTriplanar(materialFor(key), color, rough, t.metres)
      }))
    },
    dispose() {
      this.uninstall()
      for (const m of shared.values()) m.dispose()
      shared.clear()
      for (const t of textures) t.dispose()
      textures.length = 0
    },
  }
}

/** Default lazy loader for the texture files. */
export const loadTextureDefault: TextureLoaderFn = (url) => new THREE.TextureLoader().loadAsync(url)
