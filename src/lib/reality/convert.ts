// ─── Coordinate conversion ───────────────────────────────────────────────────
// COLMAP / TUM / KITTI cameras use the computer-vision frame: +X right, +Y DOWN,
// looking along +Z. three.js cameras look along -Z with +Y up. The two differ by
// a 180° turn about X, i.e. R_three = R_cv · diag(1, -1, -1).
//
// COLMAP stores the WORLD-TO-CAMERA transform: x_cam = R · x_world + t, so the
// camera centre is C = -Rᵀ·t and its camera-to-world rotation is Rᵀ.
// TUM and KITTI store CAMERA-TO-WORLD poses directly.
//
// PURE: arrays in, arrays out (no three.js import, unit tested).

import type { Quat, Vec3 } from './types'

/** Row-major 3x3. */
export type Mat3 = [number, number, number, number, number, number, number, number, number]

/** Quaternion (w, x, y, z) → row-major rotation matrix. Normalises first. */
export function quatWxyzToMat3(w: number, x: number, y: number, z: number): Mat3 {
  const n = Math.hypot(w, x, y, z) || 1
  w /= n; x /= n; y /= n; z /= n
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ]
}

/** Row-major rotation matrix → quaternion in three.js order (x, y, z, w). */
export function mat3ToQuat(m: Mat3): Quat {
  const [m11, m12, m13, m21, m22, m23, m31, m32, m33] = m
  const tr = m11 + m22 + m33
  let x: number, y: number, z: number, w: number
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1)
    w = 0.25 / s; x = (m32 - m23) * s; y = (m13 - m31) * s; z = (m21 - m12) * s
  } else if (m11 > m22 && m11 > m33) {
    const s = 2 * Math.sqrt(1 + m11 - m22 - m33)
    w = (m32 - m23) / s; x = 0.25 * s; y = (m12 + m21) / s; z = (m13 + m31) / s
  } else if (m22 > m33) {
    const s = 2 * Math.sqrt(1 + m22 - m11 - m33)
    w = (m13 - m31) / s; x = (m12 + m21) / s; y = 0.25 * s; z = (m23 + m32) / s
  } else {
    const s = 2 * Math.sqrt(1 + m33 - m11 - m22)
    w = (m21 - m12) / s; x = (m13 + m31) / s; y = (m23 + m32) / s; z = 0.25 * s
  }
  return [x, y, z, w]
}

export function transpose(m: Mat3): Mat3 {
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]
}

/** Camera-to-world rotation in CV convention → three.js camera convention. */
export function cvToThreeRotation(r: Mat3): Mat3 {
  // R · diag(1,-1,-1): negate the 2nd and 3rd columns.
  return [r[0], -r[1], -r[2], r[3], -r[4], -r[5], r[6], -r[7], -r[8]]
}

/** COLMAP world-to-camera (qvec wxyz, tvec) → camera centre + three.js orientation. */
export function colmapToThree(qvec: [number, number, number, number], tvec: Vec3): { position: Vec3; quaternion: Quat } {
  const r = quatWxyzToMat3(qvec[0], qvec[1], qvec[2], qvec[3])
  const rt = transpose(r)
  const [tx, ty, tz] = tvec
  const position: Vec3 = [
    -(rt[0] * tx + rt[1] * ty + rt[2] * tz),
    -(rt[3] * tx + rt[4] * ty + rt[5] * tz),
    -(rt[6] * tx + rt[7] * ty + rt[8] * tz),
  ]
  return { position, quaternion: mat3ToQuat(cvToThreeRotation(rt)) }
}

/** Camera-to-world pose in CV convention (TUM, KITTI) → three.js orientation. */
export function cvPoseToThree(r: Mat3, t: Vec3): { position: Vec3; quaternion: Quat } {
  return { position: [t[0], t[1], t[2]], quaternion: mat3ToQuat(cvToThreeRotation(r)) }
}

/** Rotate a vector by a quaternion (x, y, z, w). */
export function rotateVec(q: Quat, v: Vec3): Vec3 {
  const [qx, qy, qz, qw] = q
  const [vx, vy, vz] = v
  const ix = qw * vx + qy * vz - qz * vy
  const iy = qw * vy + qz * vx - qx * vz
  const iz = qw * vz + qx * vy - qy * vx
  const iw = -qx * vx - qy * vy - qz * vz
  return [
    ix * qw + iw * -qx + iy * -qz - iz * -qy,
    iy * qw + iw * -qy + iz * -qx - ix * -qz,
    iz * qw + iw * -qz + ix * -qy - iy * -qx,
  ]
}
