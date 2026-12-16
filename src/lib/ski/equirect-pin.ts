// ─── 360 photo pinned in 3D ─────────────────────────────────────────────────────
// An equirect photo (Insta360 .jpg export, iPhone panorama) becomes a clickable
// marker at its GPS pose. Clicking it enters a sphere view: an inside-out
// sphere textured with the photo, centred on the capture point, the camera
// orbiting a few centimetres around it so dragging looks around. `exit()`
// restores the previous view. The texture only exists while inside and is
// disposed on exit; everything is released by `dispose()`.

import * as THREE from 'three'
import type { SceneAnchor } from '../geo/scene-anchor'
import {
  extractXmp, parseGPano, pinScenePosition, readJpegGps, resolveHeading, sphereYaw, headingToSceneDir,
  type PhotoGps,
} from './equirect-pose'

export interface EquirectHost {
  scene: THREE.Scene
  renderer: THREE.WebGLRenderer
  camera(): THREE.Camera
  canvas: HTMLCanvasElement
  requestRender(): void
  getView(): { position: THREE.Vector3; target: THREE.Vector3 }
  setView(position: THREE.Vector3, target: THREE.Vector3): void
}

export interface EquirectPinOptions {
  anchor: SceneAnchor
  /** Overrides the photo's EXIF GPS (e.g. a frame of a GPS track). */
  gps?: PhotoGps
  lowMemory?: boolean
  /** Sphere radius, metres. Large enough to hold the camera, small enough to stay inside the far plane. */
  radiusM?: number
  onEnter?: () => void
  onExit?: () => void
}

export interface EquirectPin {
  name: string
  gps: PhotoGps
  headingDeg: number
  headingFromMetadata: boolean
  marker: THREE.Object3D
  readonly inside: boolean
  enter(): Promise<void>
  exit(): void
  /** Manual heading correction, degrees clockwise (applied live when inside). */
  setYawOffset(deg: number): void
  dispose(): void
}

const HEAD_BYTES = 256 * 1024

/** Texture width for an equirect: capped by the GPU and, on low-memory devices, at 4096 px. */
export function equirectTextureWidth(sourceWidth: number, maxTextureSize: number, lowMemory: boolean): number {
  const cap = Math.min(maxTextureSize, lowMemory ? 4096 : 8192)
  return Math.max(1, Math.min(sourceWidth, cap))
}

export async function createEquirectPin(host: EquirectHost, file: File, opts: EquirectPinOptions): Promise<EquirectPin> {
  const head = new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer())
  const gps = opts.gps ?? readJpegGps(head)
  if (!gps) throw new Error(`${file.name}: no GPS position in the photo`)
  const xmp = extractXmp(head)
  const { headingDeg, fromMetadata } = resolveHeading(xmp ? parseGPano(xmp) : null, gps)
  const pos = pinScenePosition(opts.anchor, gps)
  const radius = opts.radiusM ?? 40

  const markerGeo = new THREE.SphereGeometry(1.2, 16, 12)
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xf2a33a })
  const marker = new THREE.Mesh(markerGeo, markerMat)
  marker.position.set(pos.x, pos.y, pos.z)
  marker.name = `equirect-pin:${file.name}`
  host.scene.add(marker)
  host.requestRender()

  let yawOffset = 0
  let inside = false
  let sphere: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> | null = null
  let saved: { position: THREE.Vector3; target: THREE.Vector3 } | null = null
  let disposed = false

  const applyYaw = (): void => {
    if (sphere) sphere.rotation.y = sphereYaw(headingDeg, opts.anchor.rotationDeg, yawOffset)
    host.requestRender()
  }

  const loadTexture = async (): Promise<THREE.Texture> => {
    const probe = await createImageBitmap(file)
    const w = equirectTextureWidth(probe.width, host.renderer.capabilities.maxTextureSize, opts.lowMemory ?? false)
    let bmp = probe
    if (w < probe.width) {
      bmp = await createImageBitmap(file, { resizeWidth: w, resizeHeight: Math.round(w / 2), resizeQuality: 'high', imageOrientation: 'flipY' })
      probe.close()
    } else {
      probe.close()
      bmp = await createImageBitmap(file, { imageOrientation: 'flipY' })
    }
    const tex = new THREE.Texture(bmp)
    tex.flipY = false
    tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }

  const pin: EquirectPin = {
    name: file.name, gps, headingDeg, headingFromMetadata: fromMetadata, marker,
    get inside() { return inside },
    async enter() {
      if (inside || disposed) return
      const tex = await loadTexture()
      if (disposed) { (tex.image as ImageBitmap).close?.(); tex.dispose(); return }
      const geo = new THREE.SphereGeometry(radius, 64, 32)
      geo.scale(-1, 1, 1)
      const mat = new THREE.MeshBasicMaterial({ map: tex, depthWrite: false })
      sphere = new THREE.Mesh(geo, mat)
      sphere.position.copy(marker.position)
      sphere.renderOrder = 1000
      sphere.name = `equirect-sphere:${file.name}`
      host.scene.add(sphere)
      applyYaw()
      saved = host.getView()
      marker.visible = false
      const d = headingToSceneDir(headingDeg + yawOffset, opts.anchor.rotationDeg)
      const eye = marker.position.clone().add(new THREE.Vector3(-d.x, 0, -d.z).multiplyScalar(0.1))
      host.setView(eye, marker.position.clone())
      inside = true
      opts.onEnter?.()
    },
    exit() {
      if (!inside) return
      inside = false
      if (sphere) {
        sphere.removeFromParent()
        sphere.geometry.dispose()
        const map = sphere.material.map
        ;(map?.image as ImageBitmap | undefined)?.close?.()
        map?.dispose()
        sphere.material.dispose()
        sphere = null
      }
      marker.visible = true
      if (saved) host.setView(saved.position, saved.target)
      saved = null
      host.requestRender()
      opts.onExit?.()
    },
    setYawOffset(deg) { yawOffset = deg; applyYaw() },
    dispose() {
      if (disposed) return
      pin.exit()
      disposed = true
      host.canvas.removeEventListener('pointerdown', onDown)
      host.canvas.removeEventListener('pointerup', onUp)
      window.removeEventListener('keydown', onKey)
      marker.removeFromParent()
      markerGeo.dispose()
      markerMat.dispose()
      host.requestRender()
    },
  }

  // Click (not drag) on the marker enters; Escape exits.
  let down: { x: number; y: number } | null = null
  const raycaster = new THREE.Raycaster()
  const onDown = (e: PointerEvent): void => { down = { x: e.clientX, y: e.clientY } }
  const onUp = (e: PointerEvent): void => {
    if (!down || inside) return
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y)
    down = null
    if (moved > 5) return
    const r = host.canvas.getBoundingClientRect()
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    raycaster.setFromCamera(ndc, host.camera())
    if (raycaster.intersectObject(marker, false).length > 0) void pin.enter()
  }
  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape' && inside) pin.exit() }
  host.canvas.addEventListener('pointerdown', onDown)
  host.canvas.addEventListener('pointerup', onUp)
  window.addEventListener('keydown', onKey)

  return pin
}
