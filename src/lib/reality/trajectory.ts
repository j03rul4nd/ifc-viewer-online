// ─── TUM / KITTI trajectory readers ──────────────────────────────────────────
// TUM RGB-D: `timestamp tx ty tz qx qy qz qw` per line, camera-to-world, '#' comments.
// KITTI odometry: 12 numbers per line, the row-major 3x4 [R|t] camera-to-world.
// Both use the CV camera frame (looks +Z, Y down) → converted to three.js.
// PURE.

import { cvPoseToThree, quatWxyzToMat3, type Mat3 } from './convert'
import type { CameraPose } from './types'

function rows(text: string): number[][] {
  const out: number[][] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line === '' || line.startsWith('#') || line.startsWith('//')) continue
    const nums = line.split(/[\s,]+/).map(Number)
    if (nums.some((x) => !Number.isFinite(x))) return []
    out.push(nums)
  }
  return out
}

export type TrajectoryFormat = 'tum' | 'kitti'

/** Which pose format a text is, or null when it is neither (e.g. an XYZ point list). */
export function sniffTrajectory(text: string): TrajectoryFormat | null {
  const r = rows(text.slice(0, 64 * 1024).replace(/\n[^\n]*$/, ''))
  if (r.length === 0) return null
  if (r.every((x) => x.length === 8)) return 'tum'
  if (r.every((x) => x.length === 12)) return 'kitti'
  return null
}

export function parseTum(text: string): CameraPose[] {
  return rows(text).filter((r) => r.length === 8).map((r, i) => {
    const [ts, tx, ty, tz, qx, qy, qz, qw] = r
    return { name: `pose_${i}`, timestamp: ts, ...cvPoseToThree(quatWxyzToMat3(qw, qx, qy, qz), [tx, ty, tz]) }
  })
}

export function parseKitti(text: string): CameraPose[] {
  return rows(text).filter((r) => r.length === 12).map((r, i) => {
    const m: Mat3 = [r[0], r[1], r[2], r[4], r[5], r[6], r[8], r[9], r[10]]
    return { name: `pose_${i}`, ...cvPoseToThree(m, [r[3], r[7], r[11]]) }
  })
}
