// ─── FrustumSet: many camera frustums in one draw call ───────────────────────
// Every frustum is 8 edges (apex→4 corners, 4 rim edges) baked in world space
// into ONE instanced fat-line mesh (LineSegments2, a constant pixel width at
// any output size), so 1 000 cameras cost one draw call. Revealing
// N frustums is an instanceCount change. Optionally the source photo is textured on
// the far plane of up to `maxTextured` frustums (decoded lazily, downscaled,
// to keep GPU memory bounded).

import * as THREE from 'three'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import type { CameraIntrinsics, CameraPose } from './types'

export interface FrustumSetOptions {
  color?: THREE.ColorRepresentation
  /** Distance from apex to far plane, world units. */
  size?: number
  opacity?: number
  /** Edge width in output pixels (scaled for the render target). */
  lineWidth?: number
  /** Max frustums carrying their photo at once. */
  maxTextured?: number
  /** Longest side of a decoded thumbnail, px. */
  thumbnailSize?: number
}

const VERTS_PER_FRUSTUM = 16
const SEGS_PER_FRUSTUM = VERTS_PER_FRUSTUM / 2
const DEFAULT_CAM: Pick<CameraIntrinsics, 'width' | 'height' | 'fx' | 'fy' | 'cx' | 'cy'> = { width: 4, height: 3, fx: 3.464, fy: 3.464, cx: 2, cy: 1.5 }

/** The four far-plane corners in camera space (three.js frame): TL, TR, BR, BL. */
export function frustumCorners(cam: Pick<CameraIntrinsics, 'width' | 'height' | 'fx' | 'fy' | 'cx' | 'cy'> | undefined, depth: number): THREE.Vector3[] {
  const c = cam ?? DEFAULT_CAM
  const at = (u: number, v: number): THREE.Vector3 => new THREE.Vector3(((u - c.cx) / c.fx) * depth, -((v - c.cy) / c.fy) * depth, -depth)
  return [at(0, 0), at(c.width, 0), at(c.width, c.height), at(0, c.height)]
}

function disposeTexture(tex: THREE.Texture): void {
  const img = tex.image as ImageBitmap | undefined
  tex.dispose()
  if (img && typeof img.close === 'function') img.close()
}

export class FrustumSet {
  readonly object = new THREE.Group()
  private readonly lines: LineSegments2
  private readonly lineGeom: LineSegmentsGeometry
  private readonly lineMat: LineMaterial
  private readonly planes = new Map<number, THREE.Mesh>()
  private readonly loading = new Map<number, Promise<void>>()
  /** Indices that should carry a photo now (the latest setTextured call). */
  private wanted = new Set<number>()
  private imageOf: ((name: string) => Blob | undefined) | null = null
  private onLoaded: (() => void) | undefined
  private revealed: number
  private fade = 1
  /** Pose indices drawn (capture order); all by default, a subset in a clip. */
  private display: number[]
  private scale = 1
  private disposed = false
  private readonly opts: Required<FrustumSetOptions>

  constructor(
    private readonly poses: readonly CameraPose[],
    private readonly cameras: ReadonlyMap<number, CameraIntrinsics>,
    opts: FrustumSetOptions = {},
  ) {
    this.opts = { color: 0xffffff, size: 1, opacity: 1, maxTextured: 24, thumbnailSize: 256, lineWidth: 1.6, ...opts }
    this.lineGeom = new LineSegmentsGeometry()
    this.display = poses.map((_, i) => i)
    this.writePositions()
    this.lineMat = new LineMaterial({
      color: new THREE.Color(this.opts.color).getHex(), linewidth: this.opts.lineWidth, worldUnits: false,
      transparent: this.opts.opacity < 1, opacity: this.opts.opacity, toneMapped: false,
    })
    this.lines = new LineSegments2(this.lineGeom, this.lineMat)
    this.lines.frustumCulled = false
    // Pixel widths need the target's size: take it from the viewport being
    // drawn (canvas, or a 1080×1920 recording target alike).
    const vp = new THREE.Vector4()
    this.lines.onBeforeRender = (renderer) => {
      const r = renderer as THREE.WebGLRenderer
      if (typeof r.getCurrentViewport !== 'function') return
      r.getCurrentViewport(vp)
      if (vp.z > 0 && vp.w > 0) this.lineMat.resolution.set(vp.z, vp.w)
    }
    if (typeof window !== 'undefined') this.lineMat.resolution.set(window.innerWidth, window.innerHeight)
    this.lines.name = 'reality-frustums'
    this.object.add(this.lines)
    this.revealed = poses.length
  }

  get count(): number { return this.poses.length }

  /** Pose indices currently drawn (all, or the clip's subset). */
  get displayed(): readonly number[] { return this.display }

  private writePositions(): void {
    const n = this.display.length
    if (n === 0) { this.lineGeom.instanceCount = 0; return }
    const pos = new Float32Array(n * VERTS_PER_FRUSTUM * 3)
    const q = new THREE.Quaternion(), p = new THREE.Vector3()
    const depth = this.opts.size * this.scale
    this.display.forEach((pi, i) => {
      const pose = this.poses[pi]
      q.set(...pose.quaternion); p.set(...pose.position)
      const k = frustumCorners(this.camOf(pose), depth).map((v) => v.applyQuaternion(q).add(p))
      const seg = [p, k[0], p, k[1], p, k[2], p, k[3], k[0], k[1], k[1], k[2], k[2], k[3], k[3], k[0]]
      seg.forEach((v, j) => v.toArray(pos, (i * VERTS_PER_FRUSTUM + j) * 3))
    })
    this.lineGeom.setPositions(pos)
  }

  /**
   * Draw only these poses (a clip shows ~50 evenly spaced cameras instead of
   * hundreds melting into one band), `sizeScale` × the base depth. Photos on
   * frustums outside the subset are hidden, not dropped. null = all, scale 1.
   */
  setDisplay(indices: readonly number[] | null, sizeScale = 1): void {
    const all = this.poses.map((_, i) => i)
    const next = indices ? [...new Set(indices)].filter((i) => i >= 0 && i < this.poses.length).sort((a, b) => a - b) : all
    const scale = Math.max(0.05, sizeScale)
    if (scale === this.scale && next.length === this.display.length && next.every((v, i) => v === this.display[i])) return
    this.display = next
    this.scale = scale
    this.writePositions()
    for (const m of this.planes.values()) m.scale.setScalar(this.scale)
    this.setRevealCount(this.revealed)
  }

  /** Evenly spaced pose indices, at most `max` (capture order). */
  evenIndices(max: number): number[] {
    const n = this.poses.length, m = Math.min(n, Math.max(0, Math.floor(max)))
    if (m === 0) return []
    return Array.from({ length: m }, (_, i) => Math.round((i * (n - 1)) / Math.max(1, m - 1)))
      .filter((v, i, a) => a.indexOf(v) === i)
  }

  /** Median distance between consecutive drawn frustums (0 with < 2). */
  displayedSpacing(): number {
    const gaps: number[] = []
    for (let i = 1; i < this.display.length; i++) {
      const a = this.poses[this.display[i - 1]].position, b = this.poses[this.display[i]].position
      gaps.push(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]))
    }
    if (!gaps.length) return 0
    gaps.sort((x, y) => x - y)
    return gaps[gaps.length >> 1]
  }

  /** Apex → far-plane depth, world units. */
  get size(): number { return this.opts.size }

  /** Frustums currently drawn (tests / UI). */
  get revealedCount(): number { return this.revealed }

  private camOf(pose: CameraPose): CameraIntrinsics | undefined {
    return pose.cameraId !== undefined ? this.cameras.get(pose.cameraId) : undefined
  }

  /** Show only the first `n` frustums (capture order). */
  setRevealCount(n: number): void {
    this.revealed = Math.max(0, Math.min(this.poses.length, Math.round(n)))
    let shown = 0
    while (shown < this.display.length && this.display[shown] < this.revealed) shown++
    this.lineGeom.instanceCount = shown * SEGS_PER_FRUSTUM
    const drawn = new Set(this.display)
    for (const [i, m] of this.planes) m.visible = i < this.revealed && drawn.has(i)
  }

  setColor(color: THREE.ColorRepresentation): void { this.lineMat.color.set(color) }

  /** Current outline colour as 0xRRGGBB. */
  get color(): number { return this.lineMat.color.getHex() }

  /** Edge width in output pixels. */
  setLineWidth(px: number): void { this.lineMat.linewidth = Math.max(0.5, px) }
  get lineWidth(): number { return this.lineMat.linewidth }

  /** Most frustums that carry a photo at once. */
  get maxTextured(): number { return this.opts.maxTextured }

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
  defaultTexturedIndices(): number[] { return this.evenIndices(this.opts.maxTextured) }

  /**
   * Put photos on the far plane of these frustums (and drop the others), capped
   * at `maxTextured`. `imageOf` returns the photo for a pose name, if any.
   */
  async setTextured(indices: readonly number[], imageOf?: (name: string) => Blob | undefined, onLoaded?: () => void): Promise<void> {
    if (imageOf) this.imageOf = imageOf
    if (onLoaded) this.onLoaded = onLoaded
    const want = new Set(indices.slice(0, this.opts.maxTextured))
    this.wanted = want
    for (const [i, m] of this.planes) if (!want.has(i)) { this.disposePlane(m); this.planes.delete(i) }
    const get = this.imageOf
    if (!get) return
    await Promise.all([...want].map((i) => {
      if (this.planes.has(i)) return undefined
      const inflight = this.loading.get(i)
      if (inflight) return inflight
      const pose = this.poses[i]
      const blob = pose && get(pose.name)
      if (!blob) return undefined
      const job = (async () => {
        try {
          const tex = await this.decode(blob)
          if (!tex) return
          if (this.disposed || !this.wanted.has(i) || this.planes.has(i)) { disposeTexture(tex); return }
          const mesh = this.buildPlane(pose, tex)
          mesh.visible = i < this.revealed && this.display.includes(i)
          mesh.scale.setScalar(this.scale)
          this.planes.set(i, mesh)
          this.object.add(mesh)
          this.onLoaded?.()
        } finally { this.loading.delete(i) }
      })()
      this.loading.set(i, job)
      return job
    }))
  }

  /** Can this set put photos on frustums (images were given)? */
  get hasImages(): boolean { return this.imageOf !== null }

  /** Indices carrying a photo now (tests / clips). */
  get texturedIndices(): number[] { return [...this.planes.keys()].sort((a, b) => a - b) }

  /** Resolves once every thumbnail still decoding has landed (a recorder waits on this). */
  async whenTexturesReady(): Promise<void> {
    while (this.loading.size) await Promise.all([...this.loading.values()])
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
    this.lineGeom.dispose()
    this.lineMat.dispose()
    this.object.removeFromParent()
  }
}
