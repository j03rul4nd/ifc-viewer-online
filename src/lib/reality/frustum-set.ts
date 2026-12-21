// ─── FrustumSet: many camera frustums in one draw call ───────────────────────
// Every frustum is 8 edges (apex→4 corners, 4 rim edges) baked in world space
// into ONE LineSegments, so 1 000 cameras cost one draw call. Revealing N
// frustums is a drawRange change. Optionally the source photo is textured on
// the far plane of up to `maxTextured` frustums (decoded lazily, downscaled,
// to keep GPU memory bounded).

import * as THREE from 'three'
import type { CameraIntrinsics, CameraPose } from './types'

export interface FrustumSetOptions {
  color?: THREE.ColorRepresentation
  /** Distance from apex to far plane, world units. */
  size?: number
  opacity?: number
  /** Max frustums carrying their photo at once. */
  maxTextured?: number
  /** Longest side of a decoded thumbnail, px. */
  thumbnailSize?: number
}

const VERTS_PER_FRUSTUM = 16
const DEFAULT_CAM: Pick<CameraIntrinsics, 'width' | 'height' | 'fx' | 'fy' | 'cx' | 'cy'> = { width: 4, height: 3, fx: 3.464, fy: 3.464, cx: 2, cy: 1.5 }

/** The four far-plane corners in camera space (three.js frame): TL, TR, BR, BL. */
export function frustumCorners(cam: Pick<CameraIntrinsics, 'width' | 'height' | 'fx' | 'fy' | 'cx' | 'cy'> | undefined, depth: number): THREE.Vector3[] {
  const c = cam ?? DEFAULT_CAM
  const at = (u: number, v: number): THREE.Vector3 => new THREE.Vector3(((u - c.cx) / c.fx) * depth, -((v - c.cy) / c.fy) * depth, -depth)
  return [at(0, 0), at(c.width, 0), at(c.width, c.height), at(0, c.height)]
}

export class FrustumSet {
  readonly object = new THREE.Group()
  private readonly lines: THREE.LineSegments
  private readonly lineMat: THREE.LineBasicMaterial
  private readonly planes = new Map<number, THREE.Mesh>()
  private readonly loading = new Set<number>()
  private revealed: number
  private fade = 1
  private disposed = false
  private readonly opts: Required<FrustumSetOptions>

  constructor(
    private readonly poses: readonly CameraPose[],
    private readonly cameras: ReadonlyMap<number, CameraIntrinsics>,
    opts: FrustumSetOptions = {},
  ) {
    this.opts = { color: 0xffffff, size: 1, opacity: 1, maxTextured: 24, thumbnailSize: 256, ...opts }
    const pos = new Float32Array(poses.length * VERTS_PER_FRUSTUM * 3)
    const q = new THREE.Quaternion(), p = new THREE.Vector3()
    poses.forEach((pose, i) => {
      q.set(...pose.quaternion); p.set(...pose.position)
      const k = frustumCorners(this.camOf(pose), this.opts.size).map((v) => v.applyQuaternion(q).add(p))
      const seg = [p, k[0], p, k[1], p, k[2], p, k[3], k[0], k[1], k[1], k[2], k[2], k[3], k[3], k[0]]
      seg.forEach((v, j) => v.toArray(pos, (i * VERTS_PER_FRUSTUM + j) * 3))
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.lineMat = new THREE.LineBasicMaterial({ color: this.opts.color, transparent: this.opts.opacity < 1, opacity: this.opts.opacity })
    this.lines = new THREE.LineSegments(g, this.lineMat)
    this.lines.name = 'reality-frustums'
    this.object.add(this.lines)
    this.revealed = poses.length
  }

  get count(): number { return this.poses.length }

  private camOf(pose: CameraPose): CameraIntrinsics | undefined {
    return pose.cameraId !== undefined ? this.cameras.get(pose.cameraId) : undefined
  }

  /** Show only the first `n` frustums (capture order). */
  setRevealCount(n: number): void {
    this.revealed = Math.max(0, Math.min(this.poses.length, Math.round(n)))
    this.lines.geometry.setDrawRange(0, this.revealed * VERTS_PER_FRUSTUM)
    for (const [i, m] of this.planes) m.visible = i < this.revealed
  }

  setColor(color: THREE.ColorRepresentation): void { this.lineMat.color.set(color) }

  /** Whole-set opacity (lines and photos), 0..1 — cinematics fade through this. */
  setOpacity(v: number): void {
    this.fade = Math.max(0, Math.min(1, v))
    const k = this.fade * this.opts.opacity
    const mats: THREE.Material[] = [this.lineMat, ...[...this.planes.values()].map((m) => m.material as THREE.Material)]
    for (const m of mats) {
      const transparent = k < 1
      if (m.transparent !== transparent) { m.transparent = transparent; m.needsUpdate = true }
      m.opacity = k
    }
    this.object.visible = k > 0.004
  }

  /** Evenly spaced indices, at most `maxTextured`. */
  defaultTexturedIndices(): number[] {
    const n = this.poses.length, m = Math.min(n, this.opts.maxTextured)
    if (m === 0) return []
    return Array.from({ length: m }, (_, i) => Math.round((i * (n - 1)) / Math.max(1, m - 1)))
      .filter((v, i, a) => a.indexOf(v) === i)
  }

  /**
   * Put photos on the far plane of these frustums (and drop the others), capped
   * at `maxTextured`. `imageOf` returns the photo for a pose name, if any.
   */
  async setTextured(indices: readonly number[], imageOf: (name: string) => Blob | undefined, onLoaded?: () => void): Promise<void> {
    const want = new Set(indices.slice(0, this.opts.maxTextured))
    for (const [i, m] of this.planes) if (!want.has(i)) { this.disposePlane(m); this.planes.delete(i) }
    await Promise.all([...want].map(async (i) => {
      if (this.planes.has(i) || this.loading.has(i)) return
      const pose = this.poses[i]
      const blob = pose && imageOf(pose.name)
      if (!blob) return
      this.loading.add(i)
      try {
        const tex = await this.decode(blob)
        if (!tex) return
        if (this.disposed || !want.has(i)) { tex.dispose(); return }
        const mesh = this.buildPlane(pose, tex)
        mesh.visible = i < this.revealed
        this.planes.set(i, mesh)
        this.object.add(mesh)
        onLoaded?.()
      } finally { this.loading.delete(i) }
    }))
  }

  private async decode(blob: Blob): Promise<THREE.Texture | null> {
    if (typeof createImageBitmap !== 'function') return null
    const s = this.opts.thumbnailSize
    let bmp: ImageBitmap
    try {
      const probe = await createImageBitmap(blob)
      const k = s / Math.max(probe.width, probe.height)
      if (k >= 1) bmp = probe
      else { bmp = await createImageBitmap(probe, { resizeWidth: Math.round(probe.width * k), resizeHeight: Math.round(probe.height * k), resizeQuality: 'medium' }); probe.close() }
    } catch { return null }
    const tex = new THREE.Texture(bmp as unknown as HTMLImageElement)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.flipY = false
    tex.needsUpdate = true
    return tex
  }

  private buildPlane(pose: CameraPose, tex: THREE.Texture): THREE.Mesh {
    const k = frustumCorners(this.camOf(pose), this.opts.size)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([k[0], k[1], k[2], k[3]].flatMap((v) => v.toArray()), 3))
    // flipY=false (ImageBitmap): v=0 is the image's top row.
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2))
    g.setIndex([0, 3, 2, 0, 2, 1])
    const op = this.opts.opacity * this.fade
    const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent: op < 1, opacity: op, toneMapped: false })
    const mesh = new THREE.Mesh(g, mat)
    mesh.position.set(...pose.position)
    mesh.quaternion.set(...pose.quaternion)
    mesh.name = 'reality-frustum-photo'
    return mesh
  }

  private disposePlane(m: THREE.Mesh): void {
    const mat = m.material as THREE.MeshBasicMaterial
    const img = mat.map?.image as ImageBitmap | undefined
    mat.map?.dispose(); mat.dispose(); m.geometry.dispose()
    if (img && typeof img.close === 'function') img.close()
    m.removeFromParent()
  }

  dispose(): void {
    this.disposed = true
    for (const m of this.planes.values()) this.disposePlane(m)
    this.planes.clear()
    this.lines.geometry.dispose()
    this.lineMat.dispose()
    this.object.removeFromParent()
  }
}
