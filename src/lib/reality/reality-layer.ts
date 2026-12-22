// ─── RealityLayer: frustums + trajectory + sparse points of one capture ──────

import * as THREE from 'three'
import { FrustumSet, type FrustumSetOptions } from './frustum-set'
import { SparsePoints, densityPointScale } from './sparse-points'
import { CAPTURE_COLORS, TrajectoryLine } from './trajectory-line'
import { rotateVec } from './convert'
import { subjectBox, type SubjectBox } from './subject'
import type { RealityCapture, Vec3 } from './types'

export interface RealityLayerOptions {
  /** Trajectory colour (orange = capture A, cyan = capture B). */
  trajectoryColor?: THREE.ColorRepresentation
  frustumColor?: THREE.ColorRepresentation
  /** Frustum depth; default 5 % of the subject's radius (see subjectBox). */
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

/**
 * Frustum outline colour. A mid-tone blue: white vanished against the light
 * viewer background and the white grid, black against the dark theme.
 */
export const FRUSTUM_COLOR = 0x4f7fe8

/** Point sprite size as a fraction of the subject radius. */
export const POINT_SIZE_OF_RADIUS = 0.032

/**
 * Frustum depth: 5 % of the subject radius, but never so big that neighbours
 * along a dense video path melt into one band (≤ 3 × the median spacing,
 * floored at 80 % of the base size).
 */
export function frustumSizeFor(subjectRadius: number, centres: readonly Vec3[]): number {
  const base = subjectRadius * 0.05
  if (centres.length < 3) return base
  const gaps: number[] = []
  for (let i = 1; i < centres.length; i++) {
    const a = centres[i - 1], b = centres[i]
    gaps.push(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]))
  }
  gaps.sort((x, y) => x - y)
  const med = gaps[Math.floor(gaps.length / 2)]
  return med > 0 ? Math.min(base, Math.max(base * 0.8, med * 3)) : base
}

/**
 * Photo thumbnails on frustums: how many and how big. Phones and low-memory
 * devices get fewer, smaller ones (each is a GPU texture).
 */
export function thumbnailBudget(env: { coarsePointer?: boolean; deviceMemory?: number } = probeDevice()): { count: number; px: number } {
  const constrained = !!env.coarsePointer || (env.deviceMemory !== undefined && env.deviceMemory <= 4)
  return constrained ? { count: 16, px: 160 } : { count: 48, px: 256 }
}

function probeDevice(): { coarsePointer?: boolean; deviceMemory?: number } {
  if (typeof window === 'undefined') return {}
  const coarsePointer = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : false
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return { coarsePointer, deviceMemory }
}

export class RealityLayer {
  readonly object = new THREE.Group()
  readonly frustums: FrustumSet
  readonly trajectory: TrajectoryLine | null
  readonly points: SparsePoints | null
  private progress = 1
  /** What the cameras film, layer-local (robust, outliers cropped). */
  readonly subject: SubjectBox

  constructor(readonly capture: RealityCapture, private readonly opts: RealityLayerOptions = {}) {
    this.object.name = `reality:${capture.name}`
    const centres = capture.poses.map((p) => p.position)
    this.subject = subjectBox(capture.poses, capture.points)
    const size = opts.frustumSize ?? frustumSizeFor(this.subject.radius, centres)
    const budget = thumbnailBudget()
    const fo: FrustumSetOptions = { size, color: opts.frustumColor ?? FRUSTUM_COLOR, maxTextured: opts.maxTextured ?? budget.count, thumbnailSize: budget.px }
    this.frustums = new FrustumSet(capture.poses, capture.cameras, fo)
    this.object.add(this.frustums.object)
    this.trajectory = centres.length >= 2 ? new TrajectoryLine(centres, { color: opts.trajectoryColor ?? CAPTURE_COLORS.a, width: 4 }) : null
    if (this.trajectory) this.object.add(this.trajectory.object)
    this.points = capture.points && capture.points.positions.length > 0 ? new SparsePoints(capture.points, { size: this.subject.radius * POINT_SIZE_OF_RADIUS * densityPointScale(capture.points.positions.length / 3) }) : null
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

  /** World-space box of the subject (for framing a clip). */
  subjectBounds(): THREE.Box3 {
    this.object.updateMatrixWorld(true)
    return new THREE.Box3(new THREE.Vector3(...this.subject.min), new THREE.Vector3(...this.subject.max)).applyMatrix4(this.object.matrixWorld)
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
