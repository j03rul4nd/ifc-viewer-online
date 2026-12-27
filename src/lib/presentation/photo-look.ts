// ─── Photo look (T-408) ───────────────────────────────────────────────────────
// An opt-in "presentation look" for client mode and marketing captures:
// image-based light from a small CC0 HDRI, AgX tone mapping, a soft sun with a
// ground shadow catcher, and a material table keyed by IFC class / IfcMaterial
// name. Off by default; the viewer refuses it on coarse-pointer / low-memory
// devices. Everything it changes is recorded and put back on disable, and every
// GPU resource it creates (PMREM target, ground plane) is disposed.
//
// The table drives two things: model.highlight() paints each class its preset
// colour (Fragments' own, restorable path), and pbr-materials.ts swaps those
// Lambert materials for shared MeshStandardMaterials per frame (see there).

import * as THREE from 'three'
import { createPbrSwap, type TextureLoaderFn } from './pbr-materials'

import { PBR_PRESETS, type PbrKey } from './pbr-presets'
export { PBR_PRESETS, type PbrKey, type PbrPreset } from './pbr-presets'

// Material names first (multilingual keywords), they say more than the class.
const NAME_RULES: ReadonlyArray<[RegExp, PbrKey]> = [
  [/glas|vidrio|vidre|verre|vetro|glazing|glazed/i, 'glass'],
  [/steel|acero|acer\b|stahl|acier|acciaio|\bS2[37]5|\bS355|\bS460|metal|alumin/i, 'steel'],
  [/timber|wood|madera|fusta|holz|bois|legno|\bclt\b|glulam|brettschicht/i, 'timber'],
  [/brick|ladrillo|totxo|ziegel|brique|mattone|masonry|mampost/i, 'brick'],
  [/concrete|hormig|formig|beton|calcestruzzo|\bC\d{2}\/\d{2}\b|cement/i, 'concrete'],
  [/plaster|gypsum|yeso|guix|gips|platre|plâtre|intonaco|drywall|pladur/i, 'plaster'],
]

const CLASS_RULES: ReadonlyArray<[RegExp, PbrKey]> = [
  [/^IFC(WINDOW|CURTAINWALL)/, 'glass'],
  [/^IFC(PIPE|DUCT|CABLE|FLOW|ENERGY|DISTRIBUTION|AIRTERMINAL|SANITARY|LIGHTFIXTURE|LAMP|VALVE|PUMP|FAN|BOILER|CHILLER|OUTLET|ELECTRIC|FIRESUPPRESSION|UNITARY|SWITCHING|JUNCTION)/, 'mep'],
  [/^IFC(BEAM|COLUMN|MEMBER|PLATE|MECHANICALFASTENER|FASTENER|DISCRETEACCESSORY|REINFORCING)/, 'steel'],
  [/^IFC(SLAB|FOOTING|PILE|WALL|STAIRFLIGHT|RAMPFLIGHT|ROOF|TENDON)/, 'concrete'],
  [/^IFC(DOOR|FURNISHING|FURNITURE|SYSTEMFURNITURE)/, 'timber'],
  [/^IFC(COVERING|CEILING)/, 'plaster'],
  [/^IFC(RAILING)/, 'steel'],
]

/**
 * Which preset an element gets: its IfcMaterial name when one matches,
 * otherwise its IFC class. IFC4 "…StandardCase" classes fall to their base.
 */
export function classifyPbr(ifcClass: string, materialName?: string | null): PbrKey {
  if (materialName) {
    for (const [re, key] of NAME_RULES) if (re.test(materialName)) return key
  }
  const cls = ifcClass.toUpperCase().replace('STANDARDCASE', '').replace('ELEMENTEDCASE', '')
  for (const [re, key] of CLASS_RULES) if (re.test(cls)) return key
  return 'default'
}

/** Group element ids by preset (one paint call per preset, not per element). */
export function groupByPreset(
  typeMap: ReadonlyMap<number, string>,
  materialNames?: ReadonlyMap<number, string>,
): Map<PbrKey, number[]> {
  const out = new Map<PbrKey, number[]>()
  for (const [id, cls] of typeMap) {
    if (/^IFC(SPACE|OPENINGELEMENT|ANNOTATION|GRID)/i.test(cls)) continue
    const key = classifyPbr(cls, materialNames?.get(id))
    const list = out.get(key)
    if (list) list.push(id); else out.set(key, [id])
  }
  return out
}

// ─── Controller ───────────────────────────────────────────────────────────────

export interface PhotoLookHost {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  sun: THREE.DirectionalLight
  /** World box of the loaded models; null while empty. */
  getBounds(): THREE.Box3 | null
  /** Root objects whose meshes should cast / receive shadows. */
  getModelRoots(): Iterable<THREE.Object3D>
  /** Paint the material table onto the models (owned by the viewer). */
  paint(): Promise<void>
  /** Put the models' own colours back. */
  unpaint(): Promise<void>
  /** True while something else is the ground, such as the map: it carries its own shadows. */
  hasGround?(): boolean
  /** True while the models wear the colours of their files: one that is near a preset by chance is no preset. */
  ownColours?(): boolean
  /** Equirectangular HDR texture; injected so tests never touch the network. */
  loadEnvironment(): Promise<THREE.Texture>
  /** Texture loader for the triplanar concrete/timber maps; omitted = flat PBR. */
  loadTexture?: TextureLoaderFn
}

export const PHOTO_LOOK_HDRI = '/env/kloofendal_overcast_1k.hdr'

/** Default HDR loader: lazy so the loader code and file only load when used. */
export async function loadDefaultHdri(url = PHOTO_LOOK_HDRI): Promise<THREE.Texture> {
  const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js')
  const tex = await new HDRLoader().loadAsync(url)
  tex.mapping = THREE.EquirectangularReflectionMapping
  return tex
}

interface Saved {
  toneMapping: THREE.ToneMapping
  exposure: number
  environment: THREE.Texture | null
  environmentIntensity: number
  shadowType: THREE.ShadowMapType
  shadowEnabled: boolean
  sun: { castShadow: boolean; mapSize: THREE.Vector2; radius: number; bias: number; normalBias: number; position: THREE.Vector3; intensity: number
    cam: { left: number; right: number; top: number; bottom: number; near: number; far: number } }
  meshes: Map<THREE.Mesh, { cast: boolean; receive: boolean }>
  background: THREE.Scene['background']
  fog: THREE.Scene['fog']
  lights: Map<THREE.Light, number>
  sunColor: THREE.Color
}

/** Warm paper backdrop (T-405 «Hormigón») and golden-hour light. */
export const PHOTO_PAPER = 0xF4F2EE
export const PHOTO_SUN = { color: 0xFFC98E, intensity: 3.2, azimuthDeg: 225, elevationDeg: 20 }

export interface PhotoLook {
  readonly active: boolean
  enable(): Promise<void>
  disable(): Promise<void>
  /** Re-apply shadows to meshes streamed in after enable(). */
  refresh(): void
  /** Call when `hasGround` changes. */
  syncGround(): void
  dispose(): Promise<void>
}

export function createPhotoLook(host: PhotoLookHost): PhotoLook {
  let saved: Saved | null = null
  let envTarget: THREE.WebGLRenderTarget | null = null
  let ground: THREE.Mesh | null = null
  let busy: Promise<void> = Promise.resolve()
  let pbr: ReturnType<typeof createPbrSwap> | null = null

  const queue = (fn: () => Promise<void>): Promise<void> => (busy = busy.then(fn, fn))

  // At the foot of the model and hundreds of metres wide: over a map it cut through
  // the houses around and tinted them brown up to the model's floor.
  function syncGround(): void {
    if (ground) ground.visible = !host.hasGround?.()
  }

  function shadowMeshes(): void {
    if (!saved) return
    for (const root of host.getModelRoots()) {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh || saved!.meshes.has(m)) return
        saved!.meshes.set(m, { cast: m.castShadow, receive: m.receiveShadow })
        m.castShadow = true
        m.receiveShadow = true
      })
    }
  }

  async function enable(): Promise<void> {
    if (saved) return
    const { renderer: r, scene, sun } = host
    const sc = sun.shadow.camera as THREE.OrthographicCamera
    saved = {
      toneMapping: r.toneMapping, exposure: r.toneMappingExposure,
      environment: scene.environment, environmentIntensity: scene.environmentIntensity,
      shadowType: r.shadowMap.type, shadowEnabled: r.shadowMap.enabled,
      sun: { castShadow: sun.castShadow, mapSize: sun.shadow.mapSize.clone(), radius: sun.shadow.radius,
        bias: sun.shadow.bias, normalBias: sun.shadow.normalBias, position: sun.position.clone(), intensity: sun.intensity,
        cam: { left: sc.left, right: sc.right, top: sc.top, bottom: sc.bottom, near: sc.near, far: sc.far } },
      meshes: new Map(),
      background: scene.background, fog: scene.fog, lights: new Map(), sunColor: sun.color.clone(),
    }

    // The viewer's own ambient/fill lights would wash the image out: dim them,
    // and light the sky/ground gradient with one warm hemisphere instead.
    scene.traverse((o) => {
      const l = o as THREE.Light
      if (!l.isLight || l === sun) return
      saved!.lights.set(l, l.intensity)
      l.intensity *= 0.25
    })
    const hemi = new THREE.HemisphereLight(0xDCE6F0, 0x8A7A66, 0.45)
    hemi.name = 'photo-look-hemi'
    hemi.userData.photoLook = true
    scene.add(hemi)
    scene.background = new THREE.Color(PHOTO_PAPER)
    scene.fog = new THREE.Fog(PHOTO_PAPER, 1e4, 2e4)

    // AgX ships with three ≥ r160; Neutral is the fallback.
    r.toneMapping = (THREE as { AgXToneMapping?: THREE.ToneMapping }).AgXToneMapping ?? THREE.NeutralToneMapping
    r.toneMappingExposure = 0.72
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFShadowMap

    // Image-based light. The equirect source is freed once prefiltered.
    try {
      const hdr = await host.loadEnvironment()
      if (!saved) { hdr.dispose(); return }
      const pmrem = new THREE.PMREMGenerator(r)
      envTarget = pmrem.fromEquirectangular(hdr)
      pmrem.dispose()
      hdr.dispose()
      scene.environment = envTarget.texture
      scene.environmentIntensity = 0.55
    } catch (err) {
      console.warn('[PhotoLook] environment unavailable, keeping the lights only:', err)
    }

    // Soft sun fitted to the model, low and from the south-west.
    const box = host.getBounds()
    const size = box ? box.getSize(new THREE.Vector3()) : new THREE.Vector3(50, 20, 50)
    const center = box ? box.getCenter(new THREE.Vector3()) : new THREE.Vector3()
    const span = Math.max(size.x, size.z, size.y, 10) * 0.75
    sun.castShadow = true
    sun.intensity = PHOTO_SUN.intensity
    sun.color.set(PHOTO_SUN.color)
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.radius = 4
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.02
    // Golden hour: low sun, long defined shadows.
    const az = (PHOTO_SUN.azimuthDeg * Math.PI) / 180
    const el = (PHOTO_SUN.elevationDeg * Math.PI) / 180
    const dist = span * 3
    sun.position.set(center.x + Math.sin(az) * Math.cos(el) * dist, center.y + Math.sin(el) * dist, center.z + Math.cos(az) * Math.cos(el) * dist)
    sun.target.position.copy(center)
    sun.target.updateMatrixWorld()
    Object.assign(sc, { left: -span * 1.6, right: span * 1.6, top: span * 1.6, bottom: -span * 1.6, near: 0.5, far: span * 8 })
    sc.updateProjectionMatrix()
    sun.shadow.map?.dispose()
    ;(sun.shadow as { map: THREE.WebGLRenderTarget | null }).map = null

    // Ground shadow catcher just under the model. It must not write depth: over a
    // map it is hundreds of metres wide, and any relief lower than the model's
    // floor disappeared behind it (the relief is drawn in the transparent pass).
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(span * 10, span * 10),
      new THREE.ShadowMaterial({ opacity: 0.34, color: 0x3A2E22, depthWrite: false }),
    )
    g.rotation.x = -Math.PI / 2
    g.position.set(center.x, (box ? box.min.y : 0) - 0.01, center.z)
    g.receiveShadow = true
    g.name = 'photo-look-ground'
    g.userData.photoLook = true
    scene.add(g)
    ground = g
    syncGround()

    shadowMeshes()
    await host.paint()
    // Real PBR: one shared material per class, swapped in for each frame only.
    pbr = createPbrSwap(host.loadTexture)
    try { await pbr.loadTextures() } catch (err) { console.warn('[PhotoLook] textures unavailable, flat PBR:', err) }
    if (!saved) { pbr.dispose(); pbr = null; return }
    pbr.install(scene, () => (host.ownColours?.() ? [] : host.getModelRoots()))
  }

  async function disable(): Promise<void> {
    const s = saved
    if (!s) return
    saved = null
    pbr?.dispose()
    pbr = null
    const { renderer: r, scene, sun } = host
    r.toneMapping = s.toneMapping
    r.toneMappingExposure = s.exposure
    r.shadowMap.type = s.shadowType
    r.shadowMap.enabled = s.shadowEnabled
    scene.environment = s.environment
    scene.environmentIntensity = s.environmentIntensity
    envTarget?.dispose()
    envTarget = null
    sun.castShadow = s.sun.castShadow
    sun.shadow.mapSize.copy(s.sun.mapSize)
    sun.shadow.radius = s.sun.radius
    sun.shadow.bias = s.sun.bias
    sun.shadow.normalBias = s.sun.normalBias
    sun.position.copy(s.sun.position)
    sun.intensity = s.sun.intensity
    sun.color.copy(s.sunColor)
    for (const [l, i] of s.lights) l.intensity = i
    scene.background = s.background
    scene.fog = s.fog
    const hemi = scene.getObjectByName('photo-look-hemi')
    if (hemi) { scene.remove(hemi); (hemi as THREE.HemisphereLight).dispose() }
    const sc = sun.shadow.camera as THREE.OrthographicCamera
    Object.assign(sc, s.sun.cam)
    sc.updateProjectionMatrix()
    sun.shadow.map?.dispose()
    ;(sun.shadow as { map: THREE.WebGLRenderTarget | null }).map = null
    for (const [m, v] of s.meshes) { m.castShadow = v.cast; m.receiveShadow = v.receive }
    if (ground) {
      scene.remove(ground)
      ground.geometry.dispose()
      ;(ground.material as THREE.Material).dispose()
      ground = null
    }
    await host.unpaint()
  }

  return {
    get active() { return saved !== null },
    enable: () => queue(enable),
    disable: () => queue(disable),
    refresh: shadowMeshes,
    syncGround,
    dispose: () => queue(disable),
  }
}

// ─── Capture framing ─────────────────────────────────────────────────────────

export type PhotoShot = 'wide' | 'detail'
export const PHOTO_FOV = 35

/**
 * A level architectural camera (no pitch, so verticals stay vertical) from a
 * low three-quarter angle. 'wide' makes the model fill ~70 % of the frame;
 * 'detail' looks at the lower front corner from close by.
 */
export function photoCameraPose(box: THREE.Box3, shot: PhotoShot, aspect: number, fovDeg = PHOTO_FOV): { position: THREE.Vector3; target: THREE.Vector3 } {
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const vFov = (fovDeg * Math.PI) / 180
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
  const az = (-35 * Math.PI) / 180
  const dir = new THREE.Vector3(Math.sin(az), 0, Math.cos(az))
  if (shot === 'wide') {
    // Width seen from a three-quarter angle ≈ the projected footprint.
    const across = Math.abs(size.x * Math.cos(az)) + Math.abs(size.z * Math.sin(az))
    const depth = Math.abs(size.x * Math.sin(az)) + Math.abs(size.z * Math.cos(az))
    const fill = 0.7
    const dH = across / fill / (2 * Math.tan(hFov / 2))
    const dV = size.y / fill / (2 * Math.tan(vFov / 2))
    const d = Math.max(dH, dV) + depth / 2
    const target = new THREE.Vector3(center.x, box.min.y + size.y * 0.45, center.z)
    return { position: target.clone().addScaledVector(dir, d), target }
  }
  // Detail: the corner nearest the camera, at storey scale.
  const corner = new THREE.Vector3(dir.x < 0 ? box.min.x : box.max.x, box.min.y, dir.z < 0 ? box.min.z : box.max.z)
  const storeyish = Math.min(Math.max(size.y * 0.3, 6), 14)
  const target = new THREE.Vector3(
    corner.x + (center.x - corner.x) * 0.25, box.min.y + storeyish * 0.6, corner.z + (center.z - corner.z) * 0.25)
  const d = storeyish / 0.7 / (2 * Math.tan(vFov / 2))
  const side = new THREE.Vector3(Math.sin(az - 0.6), 0, Math.cos(az - 0.6))
  return { position: target.clone().addScaledVector(side, d * 1.4).setY(target.y), target }
}
