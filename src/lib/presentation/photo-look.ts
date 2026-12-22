// ─── Photo look (T-408) ───────────────────────────────────────────────────────
// An opt-in "presentation look" for client mode and marketing captures:
// image-based light from a small CC0 HDRI, AgX tone mapping, a soft sun with a
// ground shadow catcher, and a material table keyed by IFC class / IfcMaterial
// name. Off by default; the viewer refuses it on coarse-pointer / low-memory
// devices. Everything it changes is recorded and put back on disable, and every
// GPU resource it creates (PMREM target, ground plane) is disposed.
//
// Fragments draws with MeshLambertMaterial, which in three r184 takes
// scene.environment as diffuse irradiance, so the HDRI lights the model without
// swapping the engine's materials. The table's roughness / metalness are kept
// for engines that can use them and to tune the env intensity per material.

import * as THREE from 'three'

export type PbrKey = 'concrete' | 'glass' | 'steel' | 'timber' | 'brick' | 'plaster' | 'mep' | 'default'

export interface PbrPreset {
  color: number
  opacity: number
  roughness: number
  metalness: number
}

/** Tuned, untextured PBR parameters (colour in sRGB). */
export const PBR_PRESETS: Readonly<Record<PbrKey, PbrPreset>> = {
  concrete: { color: 0xB9B5AE, opacity: 1, roughness: 0.85, metalness: 0 },
  glass:    { color: 0x9FB8BE, opacity: 0.32, roughness: 0.05, metalness: 0 },
  steel:    { color: 0x7E848A, opacity: 1, roughness: 0.4, metalness: 1 },
  timber:   { color: 0xB08155, opacity: 1, roughness: 0.6, metalness: 0 },
  brick:    { color: 0xA4583F, opacity: 1, roughness: 0.8, metalness: 0 },
  plaster:  { color: 0xEDEAE3, opacity: 1, roughness: 0.9, metalness: 0 },
  mep:      { color: 0x4F7FA6, opacity: 1, roughness: 0.45, metalness: 0.3 },
  default:  { color: 0xD8D4CC, opacity: 1, roughness: 0.7, metalness: 0 },
}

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
  /** Equirectangular HDR texture; injected so tests never touch the network. */
  loadEnvironment(): Promise<THREE.Texture>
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
}

export interface PhotoLook {
  readonly active: boolean
  enable(): Promise<void>
  disable(): Promise<void>
  /** Re-apply shadows to meshes streamed in after enable(). */
  refresh(): void
  dispose(): Promise<void>
}

export function createPhotoLook(host: PhotoLookHost): PhotoLook {
  let saved: Saved | null = null
  let envTarget: THREE.WebGLRenderTarget | null = null
  let ground: THREE.Mesh | null = null
  let busy: Promise<void> = Promise.resolve()

  const queue = (fn: () => Promise<void>): Promise<void> => (busy = busy.then(fn, fn))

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
    }

    // AgX ships with three ≥ r160; Neutral is the fallback.
    r.toneMapping = (THREE as { AgXToneMapping?: THREE.ToneMapping }).AgXToneMapping ?? THREE.NeutralToneMapping
    r.toneMappingExposure = 1.0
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
      scene.environmentIntensity = 0.9
    } catch (err) {
      console.warn('[PhotoLook] environment unavailable, keeping the lights only:', err)
    }

    // Soft sun fitted to the model, low and from the south-west.
    const box = host.getBounds()
    const size = box ? box.getSize(new THREE.Vector3()) : new THREE.Vector3(50, 20, 50)
    const center = box ? box.getCenter(new THREE.Vector3()) : new THREE.Vector3()
    const span = Math.max(size.x, size.z, size.y, 10) * 0.75
    sun.castShadow = true
    sun.intensity = Math.max(saved.sun.intensity, 2.2)
    sun.shadow.mapSize.set(4096, 4096)
    sun.shadow.radius = 4
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.02
    sun.position.set(center.x - span * 1.2, center.y + span * 1.6, center.z + span * 0.9)
    sun.target.position.copy(center)
    sun.target.updateMatrixWorld()
    Object.assign(sc, { left: -span, right: span, top: span, bottom: -span, near: 0.5, far: span * 6 })
    sc.updateProjectionMatrix()
    sun.shadow.map?.dispose()
    ;(sun.shadow as { map: THREE.WebGLRenderTarget | null }).map = null

    // Ground shadow catcher just under the model.
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(span * 4, span * 4),
      new THREE.ShadowMaterial({ opacity: 0.28, color: 0x1E2328 }),
    )
    g.rotation.x = -Math.PI / 2
    g.position.set(center.x, (box ? box.min.y : 0) - 0.01, center.z)
    g.receiveShadow = true
    g.name = 'photo-look-ground'
    g.userData.photoLook = true
    scene.add(g)
    ground = g

    shadowMeshes()
    await host.paint()
  }

  async function disable(): Promise<void> {
    const s = saved
    if (!s) return
    saved = null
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
    dispose: () => queue(disable),
  }
}
