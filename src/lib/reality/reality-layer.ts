// ─── RealityLayer: frustums + trajectory + sparse points of one capture ──────

import * as THREE from 'three'
import { FrustumSet, type FrustumSetOptions } from './frustum-set'
import { SparsePoints } from './sparse-points'
import { CAPTURE_COLORS, TrajectoryLine } from './trajectory-line'
import { rotateVec } from './convert'
import type { RealityCapture, Vec3 } from './types'

export interface RealityLayerOptions {
  /** Trajectory colour (orange = capture A, cyan = capture B). */
  trajectoryColor?: THREE.ColorRepresentation
  frustumColor?: THREE.ColorRepresentation
  /** Frustum depth; default 4 % of the camera path's extent. */
  frustumSize?: number
  maxTextured?: number
  /** Rotate the layer so the cameras' average "up" becomes +Y (default true). */
  levelToCameras?: boolean
  /** Photos, keyed by pose name (see matchImages). */
  images?: ReadonlyMap<string, Blob>
  /** Called when something changes that needs a frame (lazy thumbnails). */
  onChange?: () => void
}

/** Rotation turning the mean camera up vector into +Y, as an (x, y, z, w) quaternion. */
export function levellingQuaternion(capture: RealityCapture): THREE.Quaternion {
  const up = new THREE.Vector3()
  for (const p of capture.poses) up.add(new THREE.Vector3(...rotateVec(p.quaternion, [0, 1, 0])))
  if (up.lengthSq() < 1e-9) return new THREE.Quaternion()
  return new THREE.Quaternion().setFromUnitVectors(up.normalize(), new THREE.Vector3(0, 1, 0))
}

export function pathExtent(points: readonly Vec3[]): number {
  if (points.length < 2) return 1
  const b = new THREE.Box3()
  for (const p of points) b.expandByPoint(new THREE.Vector3(...p))
  return b.getSize(new THREE.Vector3()).length() || 1
}

export class RealityLayer {
  readonly object = new THREE.Group()
  readonly frustums: FrustumSet
  readonly trajectory: TrajectoryLine | null
  readonly points: SparsePoints | null
  private progress = 1

  constructor(readonly capture: RealityCapture, private readonly opts: RealityLayerOptions = {}) {
    this.object.name = `reality:${capture.name}`
    const centres = capture.poses.map((p) => p.position)
    const extent = pathExtent(centres)
    const size = opts.frustumSize ?? extent * 0.035
    const fo: FrustumSetOptions = { size, color: opts.frustumColor ?? 0xffffff, maxTextured: opts.maxTextured ?? 24 }
    this.frustums = new FrustumSet(capture.poses, capture.cameras, fo)
    this.object.add(this.frustums.object)
    this.trajectory = centres.length >= 2 ? new TrajectoryLine(centres, { color: opts.trajectoryColor ?? CAPTURE_COLORS.a, width: 4 }) : null
    if (this.trajectory) this.object.add(this.trajectory.object)
    this.points = capture.points && capture.points.positions.length > 0 ? new SparsePoints(capture.points, { size: extent * 0.004 }) : null
    if (this.points) this.object.add(this.points.object)
    if (opts.levelToCameras !== false) this.object.quaternion.copy(levellingQuaternion(capture))
    const imgs = opts.images
    if (imgs && imgs.size > 0) void this.frustums.setTextured(this.frustums.defaultTexturedIndices(), (n) => imgs.get(n), opts.onChange)
  }

  /**
   * 0..1 reveal for cinematics: frustums and trajectory grow along the capture
   * order over the whole range; points fill in from t = 0.15 to 1.
   */
  setRevealProgress(t: number): void {
    const k = Math.max(0, Math.min(1, t))
    this.progress = k
    const n = this.capture.poses.length
    this.frustums.setRevealCount(Math.ceil(k * n))
    this.trajectory?.setRevealSegments(Math.ceil(k * n) - 1)
    this.points?.setReveal((k - 0.15) / 0.85)
  }

  get revealProgress(): number { return this.progress }

  setResolution(width: number, height: number): void { this.trajectory?.setResolution(width, height) }

  /**
   * World-space bounds for framing: camera centres plus the 5-95 % range of the
   * sparse points per axis (SfM clouds carry far outliers that would shrink the
   * view to a dot).
   */
  bounds(quantile = 0.05): THREE.Box3 {
    this.object.updateMatrixWorld(true)
    const local = new THREE.Box3()
    for (const p of this.capture.poses) local.expandByPoint(new THREE.Vector3(...p.position))
    const pts = this.capture.points?.positions
    if (pts && pts.length >= 30) {
      const n = pts.length / 3
      const lo: number[] = [], hi: number[] = []
      for (let c = 0; c < 3; c++) {
        const axis = new Float32Array(n)
        for (let i = 0; i < n; i++) axis[i] = pts[i * 3 + c]
        axis.sort()
        const q = Math.max(0, Math.min(0.49, quantile))
        lo.push(axis[Math.floor(n * q)]); hi.push(axis[Math.min(n - 1, Math.floor(n * (1 - q)))])
      }
      local.expandByPoint(new THREE.Vector3(lo[0], lo[1], lo[2])).expandByPoint(new THREE.Vector3(hi[0], hi[1], hi[2]))
    }
    return local.applyMatrix4(this.object.matrixWorld)
  }

  dispose(): void {
    this.frustums.dispose(); this.trajectory?.dispose(); this.points?.dispose()
    this.object.removeFromParent()
  }
}
