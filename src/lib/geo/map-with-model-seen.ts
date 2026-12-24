// ─── map-with-model-seen ──────────────────────────────────────────────────────
// Is any of the city to be seen from here?
//
// Inside a building, in a basement or with the nose against a wall, the whole
// district was still drawn behind the model on every frame: millions of
// triangles that the card threw away one by one. Boxes and rays cannot tell (a
// slit, a glass front, a section cut through the wall), so the card is asked
// with the model itself: its opaque tiles drawn alone in a picture of a few
// thousand pixels. One uncovered sample is a way out, and the city stands.
//
// Three rules keep it honest:
//  · the small picture sees a third further to each side than the screen, so a
//    door is known before it comes into view;
//  · its answer holds only near the place and heading it was asked from;
//  · it only counts while the camera moves. At rest everything is drawn, and
//    whatever changed (an element hidden, a section moved) is simply there.
//
// The judge is pure; the class below draws.

import * as THREE from 'three'

export interface Pose { x: number; y: number; z: number; dx: number; dy: number; dz: number }

/** The probe sees this much wider than the screen (of the tangent of the half angle). */
export const WIDER = 1.35
/** An answer is good while the camera has turned less than this (cosine)… */
const TURN_COS = Math.cos((6 * Math.PI) / 180)
/** …and moved less than this, metres. */
const MOVE_M = 0.6
/** Asked this often while the way out is closed, and while it is open. */
export const ASK_CLOSED_MS = 60
export const ASK_OPEN_MS = 700
/** Closed twice running before anything is left out. */
const SURE = 2

export class SeenJudge {
  private at: Pose | null = null
  private closed = 0
  private askedAt = -Infinity

  /** Worth asking now? Only from inside the box of a model, while moving. */
  due(now: number, inside: boolean, moving: boolean): boolean {
    if (!inside || !moving) return false
    return now - this.askedAt >= (this.closed > 0 ? ASK_CLOSED_MS : ASK_OPEN_MS)
  }
  asked(now: number): void { this.askedAt = now }
  answer(covered: boolean, from: Pose): void { this.at = from; this.closed = covered ? this.closed + 1 : 0 }
  forget(): void { this.at = null; this.closed = 0 }

  /** May the city be left out of this frame? */
  hides(p: Pose, inside: boolean, moving: boolean): boolean {
    if (!inside) { this.forget(); return false }
    if (!moving || this.closed < SURE || !this.at) return false
    const a = this.at
    return a.dx * p.dx + a.dy * p.dy + a.dz * p.dz >= TURN_COS && Math.hypot(a.x - p.x, a.y - p.y, a.z - p.z) <= MOVE_M
  }
}

const W = 128, H = 72

export class OutsideProbe {
  readonly judge = new SeenJudge()
  private target: THREE.WebGLRenderTarget | null = null
  private readonly scene = new THREE.Scene()
  private readonly paint = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false })
  private readonly eye = new THREE.PerspectiveCamera()
  private readonly clear = new THREE.Color()
  private readonly pixels = new Uint8Array(W * H * 4)
  private busy = false
  private off = false
  /** Pictures asked for, for the measurements. */
  asks = 0

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.scene.matrixWorldAutoUpdate = false
    this.scene.overrideMaterial = this.paint
  }

  /** The context went: whatever was being read will not come. */
  lost(): void { this.busy = false; this.judge.forget() }

  /** Draw the models alone and ask how much they cover. `meshes`: their opaque tiles. */
  ask(now: number, camera: THREE.PerspectiveCamera, meshes: THREE.Object3D[], pose: Pose): void {
    if (this.busy || this.off) return
    this.judge.asked(now)
    if (meshes.length === 0) { this.judge.answer(false, pose); return }
    const r = this.renderer
    const was = r.getRenderTarget(), alpha = r.getClearAlpha(), auto = r.shadowMap.autoUpdate, clearing = r.autoClear
    r.getClearColor(this.clear)
    try {
      this.target ??= new THREE.WebGLRenderTarget(W, H, { samples: 4, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
      const e = this.eye
      e.fov = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * WIDER / (camera.zoom || 1)) * (180 / Math.PI)
      e.aspect = camera.aspect; e.near = camera.near; e.far = camera.far
      e.updateProjectionMatrix()
      e.matrixAutoUpdate = false
      e.matrixWorldAutoUpdate = false
      e.matrixWorld.copy(camera.matrixWorld)
      e.matrixWorldInverse.copy(camera.matrixWorldInverse)
      // Borrowed, not moved: a mesh keeps its parent, and nothing here writes matrices.
      this.scene.children = meshes
      r.shadowMap.autoUpdate = false
      r.autoClear = true
      r.setClearColor(0x000000, 0)
      r.setRenderTarget(this.target)
      r.render(this.scene, e)
      this.asks++
      this.busy = true
      void r.readRenderTargetPixelsAsync(this.target, 0, 0, W, H, this.pixels)
        .then(() => { this.judge.answer(covered(this.pixels), pose) }, () => { this.judge.forget() })
        .finally(() => { this.busy = false })
    } catch { this.off = true; this.judge.forget() } finally {
      this.scene.children = []
      r.setRenderTarget(was)
      r.setClearColor(this.clear, alpha)
      r.shadowMap.autoUpdate = auto
      r.autoClear = clearing
    }
  }

  dispose(): void { this.target?.dispose(); this.target = null; this.paint.dispose(); this.off = true }
}

/** Every sample of every pixel has something of the model in it. */
export function covered(rgba: Uint8Array): boolean {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 255) return false
  return true
}

/** The tiles that stop the eye: no glass, nothing hidden, nothing that is only lines. */
export function opaqueTiles(root: THREE.Object3D, out: THREE.Object3D[] = []): THREE.Object3D[] {
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.geometry?.attributes?.position) return
    const mats = Array.isArray(m.material) ? m.material : [m.material]
    if (mats.some((x) => x.transparent || x.visible === false || !(x as THREE.MeshLambertMaterial).isMeshLambertMaterial)) return
    out.push(m)
  })
  return out
}
