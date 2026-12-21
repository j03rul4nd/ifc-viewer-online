// ─── The subject of a capture: what the cameras look at ──────────────────────
// SfM clouds carry a halo of far points (sky, background, mismatches) and the
// cameras themselves sit far out on an orbit. For framing a clip and sizing
// gizmos we want the thing being filmed: the point the optical axes converge
// on, and the robust (percentile) box of the points around it. Pure math, all
// in the capture's own (layer-local) frame.

import { rotateVec } from './convert'
import type { CameraPose, SparsePointCloud, Vec3 } from './types'

export interface SubjectBox {
  min: Vec3
  max: Vec3
  center: Vec3
  /** Half the box diagonal. */
  radius: number
}

/**
 * Least-squares point closest to every camera's optical axis (three.js
 * cameras look down −Z). Null when the axes are (nearly) parallel — e.g. a
 * straight fly-over — where no single focus exists.
 */
export function opticalFocus(poses: readonly CameraPose[]): Vec3 | null {
  if (poses.length < 2) return null
  // Σ (I − d dᵀ) x = Σ (I − d dᵀ) p
  const A = [0, 0, 0, 0, 0, 0, 0, 0, 0], b = [0, 0, 0]
  for (const pose of poses) {
    const d = rotateVec(pose.quaternion, [0, 0, -1])
    const p = pose.position
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const m = (r === c ? 1 : 0) - d[r] * d[c]
        A[r * 3 + c] += m
        b[r] += m * p[c]
      }
    }
  }
  const det = (m: number[]) => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6])
  const D = det(A)
  // Scale-free conditioning check: parallel axes make A rank-deficient.
  if (!Number.isFinite(D) || Math.abs(D) < 1e-6 * poses.length ** 3) return null
  const col = (i: number) => { const m = A.slice(); for (let r = 0; r < 3; r++) m[r * 3 + i] = b[r]; return det(m) / D }
  return [col(0), col(1), col(2)]
}

function quantile(sorted: Float32Array, q: number): number {
  return sorted[Math.max(0, Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * q)))]
}

/**
 * Robust box of the subject. Points are kept within `reach` × (median camera
 * distance to the focus) of the focus, then cropped to the [q, 1−q]
 * percentile per axis. Without a focus (or too few points) it falls back to
 * the percentile box of all points, then to the camera centres.
 */
export function subjectBox(poses: readonly CameraPose[], points: SparsePointCloud | null, opts: { q?: number; reach?: number } = {}): SubjectBox {
  const q = opts.q ?? 0.02, reach = opts.reach ?? 0.75
  const focus = opticalFocus(poses)
  const pts = points?.positions
  const n = pts ? pts.length / 3 : 0
  let keep: number[] = []
  if (pts && n > 0) {
    if (focus) {
      const dist = poses.map((p) => Math.hypot(p.position[0] - focus[0], p.position[1] - focus[1], p.position[2] - focus[2])).sort((a, b) => a - b)
      const r = (dist[Math.floor(dist.length / 2)] || 1) * reach
      const r2 = r * r
      for (let i = 0; i < n; i++) {
        const dx = pts[i * 3] - focus[0], dy = pts[i * 3 + 1] - focus[1], dz = pts[i * 3 + 2] - focus[2]
        if (dx * dx + dy * dy + dz * dz <= r2) keep.push(i)
      }
    }
    if (keep.length < 30) keep = Array.from({ length: n }, (_, i) => i)
  }
  let min: Vec3, max: Vec3
  if (keep.length >= 10 && pts) {
    min = [0, 0, 0]; max = [0, 0, 0]
    for (let c = 0; c < 3; c++) {
      const axis = new Float32Array(keep.length)
      keep.forEach((i, k) => { axis[k] = pts[i * 3 + c] })
      axis.sort()
      min[c] = quantile(axis, q); max[c] = quantile(axis, 1 - q)
    }
  } else {
    const src = poses.length ? poses.map((p) => p.position) : [[0, 0, 0] as Vec3]
    min = [Infinity, Infinity, Infinity]; max = [-Infinity, -Infinity, -Infinity]
    for (const p of src) for (let c = 0; c < 3; c++) { min[c] = Math.min(min[c], p[c]); max[c] = Math.max(max[c], p[c]) }
  }
  const center: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
  const radius = Math.max(1e-3, Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2)
  return { min, max, center, radius }
}
