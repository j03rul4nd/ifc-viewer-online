// ─── Cinematic camera paths — pure functions of t ─────────────────────────────
// A Shot is a camera move as data; `shotPoseAt(shot, bounds, aspect, t)` gives
// the eye, target and fov at local progress t (0–1). Framing reuses the Clip
// Studio maths (src/lib/capture/shots.ts) so both stay consistent. Y is up.

import { fitDistanceForView, orbitPoint, pathAt, type Bounds, type CameraPose, type Vec3 } from '../capture/shots'
import { applyEasing, clamp01, type EasingName } from './easing'

export type { Bounds, CameraPose, Vec3 }

export interface Quat { x: number; y: number; z: number; w: number }

/** A generic camera pose (COLMAP frustums, tour stops…). Looks along local −Z. */
export interface Pose { position: Vec3; quaternion: Quat; fovDeg?: number }

export type ShotType = 'orbit' | 'pushIn' | 'pullBack' | 'flyPath' | 'dolly' | 'hold' | 'keyframes'

export interface ShotParams {
  /** Heading the move starts from, degrees around Y. */
  headingDeg?: number
  /** Degrees swept around the target during the shot (orbit, push/pull drift). */
  sweepDeg?: number
  /** Elevation above the horizon, degrees. */
  elevationDeg?: number
  /** Start / end distance as multiples of the fit distance. */
  fromScale?: number
  toScale?: number
  /** Vertical fov, degrees. */
  fovDeg?: number
  /** flyPath: the poses to fly through, in order. */
  poses?: Pose[]
  /** keyframes: user-saved views; the clip interpolates them (even time per gap). */
  keyframes?: CameraPose[]
  /** dolly: lateral travel as a fraction of the bounding radius (each side). */
  travel?: number
}

export interface Shot {
  type: ShotType
  /** Seconds. */
  duration: number
  easing: EasingName
  /** Overrides the sequence bounds (e.g. a push-in on one element). */
  bounds?: Bounds
  params?: ShotParams
}

export const DEFAULT_FOV = 40

const DEFAULTS: Record<ShotType, Required<Pick<ShotParams, 'sweepDeg' | 'elevationDeg' | 'fromScale' | 'toScale'>>> = {
  orbit:    { sweepDeg: 90, elevationDeg: 28, fromScale: 1.1, toScale: 1.1 },
  pushIn:   { sweepDeg: 15, elevationDeg: 25, fromScale: 1.6, toScale: 0.75 },
  pullBack: { sweepDeg: 25, elevationDeg: 35, fromScale: 0.9, toScale: 3.2 },
  dolly:    { sweepDeg: 0,  elevationDeg: 15, fromScale: 0.9, toScale: 0.9 },
  hold:     { sweepDeg: 0,  elevationDeg: 28, fromScale: 1.1, toScale: 1.1 },
  flyPath:  { sweepDeg: 0,  elevationDeg: 0,  fromScale: 1,   toScale: 1 },
  keyframes: { sweepDeg: 0, elevationDeg: 0,  fromScale: 1,   toScale: 1 },
}

/** Camera at local progress t (0–1, not yet eased). */
export function shotPoseAt(shot: Shot, bounds: Bounds, aspect: number, t: number): CameraPose {
  const b = shot.bounds ?? bounds
  const p = shot.params ?? {}
  const d = DEFAULTS[shot.type]
  const e = applyEasing(shot.easing, clamp01(t))
  const fovDeg = p.fovDeg ?? DEFAULT_FOV
  const elevation0 = p.elevationDeg ?? d.elevationDeg
  // Tight box fit (not the bounding sphere, which leaves a 9:16 frame mostly
  // empty), taken as the worst heading so the distance is the same for every
  // shot of a sequence and cuts between them do not jump.
  let fit = 0
  for (let h = 0; h < 360; h += 30) fit = Math.max(fit, fitDistanceForView(b, fovDeg, aspect, h, elevation0, 1.08))
  const heading = (p.headingDeg ?? 35) + (p.sweepDeg ?? d.sweepDeg) * e
  const elevation = p.elevationDeg ?? d.elevationDeg
  const from = p.fromScale ?? d.fromScale
  const to = p.toScale ?? d.toScale
  const scale = from + (to - from) * e

  if (shot.type === 'flyPath') {
    const keys = posesToKeyframes(p.poses ?? [], b, fovDeg)
    if (keys.length === 0) return { position: orbitPoint(b.center, fit, heading, elevation), target: b.center, fovDeg }
    return pathAt(keys, e, fovDeg)
  }
  if (shot.type === 'keyframes' && p.keyframes?.length) return keyframePoseAt(p.keyframes, e, fovDeg)
  if (shot.type === 'dolly') {
    const r = Math.hypot(b.size.x, b.size.y, b.size.z) / 2
    const travel = (p.travel ?? 0.35) * r
    const h = ((p.headingDeg ?? 35) * Math.PI) / 180
    const right = { x: Math.cos(h), y: 0, z: -Math.sin(h) }
    const off = -travel + 2 * travel * e
    const target = { x: b.center.x + right.x * off, y: b.center.y, z: b.center.z + right.z * off }
    return { position: orbitPoint(target, fit * scale, p.headingDeg ?? 35, elevation), target, fovDeg }
  }
  return { position: orbitPoint(b.center, fit * scale, heading, elevation), target: b.center, fovDeg }
}

/** Forward vector (local −Z) of a quaternion. */
export function forwardOf(q: Quat): Vec3 {
  const { x, y, z, w } = q
  return { x: -(2 * (x * z + w * y)), y: -(2 * (y * z - w * x)), z: -(1 - 2 * (x * x + y * y)) }
}

/** Quaternion that points local −Z from `eye` toward `target` with +Y up. */
export function quatLookAt(eye: Vec3, target: Vec3): Quat {
  const f = norm({ x: target.x - eye.x, y: target.y - eye.y, z: target.z - eye.z })
  const zAxis = { x: -f.x, y: -f.y, z: -f.z }
  let xAxis = cross({ x: 0, y: 1, z: 0 }, zAxis)
  if (Math.hypot(xAxis.x, xAxis.y, xAxis.z) < 1e-6) xAxis = { x: 1, y: 0, z: 0 }
  xAxis = norm(xAxis)
  const yAxis = cross(zAxis, xAxis)
  // Rotation matrix columns x, y, z → quaternion.
  const m00 = xAxis.x, m01 = yAxis.x, m02 = zAxis.x
  const m10 = xAxis.y, m11 = yAxis.y, m12 = zAxis.y
  const m20 = xAxis.z, m21 = yAxis.z, m22 = zAxis.z
  const tr = m00 + m11 + m22
  if (tr > 0) {
    const s = 0.5 / Math.sqrt(tr + 1)
    return { w: 0.25 / s, x: (m21 - m12) * s, y: (m02 - m20) * s, z: (m10 - m01) * s }
  }
  if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22)
    return { w: (m21 - m12) / s, x: 0.25 * s, y: (m01 + m10) / s, z: (m02 + m20) / s }
  }
  if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22)
    return { w: (m02 - m20) / s, x: (m01 + m10) / s, y: 0.25 * s, z: (m12 + m21) / s }
  }
  const s = 2 * Math.sqrt(1 + m22 - m00 - m11)
  return { w: (m10 - m01) / s, x: (m02 + m20) / s, y: (m12 + m21) / s, z: 0.25 * s }
}

/** Poses → look-at keyframes; the target sits a bounds-radius ahead of each pose. */
export function posesToKeyframes(poses: readonly Pose[], b: Bounds, fovDeg: number): CameraPose[] {
  const ahead = Math.max(1, Math.hypot(b.size.x, b.size.y, b.size.z) / 4)
  return poses.map((p) => {
    const f = forwardOf(p.quaternion)
    return {
      position: p.position,
      target: { x: p.position.x + f.x * ahead, y: p.position.y + f.y * ahead, z: p.position.z + f.z * ahead },
      fovDeg: p.fovDeg ?? fovDeg,
    }
  })
}

/**
 * A default fly-through when no capture poses exist: a low pass that sweeps
 * across the model at about a third of its height, always looking at it.
 */
export function defaultFlyPoses(b: Bounds, n = 6): Pose[] {
  const r = Math.max(1, Math.hypot(b.size.x, b.size.z) / 2)
  const y = b.center.y - b.size.y / 2 + b.size.y * 0.35
  const poses: Pose[] = []
  for (let i = 0; i < n; i++) {
    const a = (-70 + (140 * i) / (n - 1)) * (Math.PI / 180)
    const rr = r * (1.6 - 0.5 * Math.sin((Math.PI * i) / (n - 1)))
    const position = { x: b.center.x + Math.sin(a) * rr, y, z: b.center.z + Math.cos(a) * rr }
    poses.push({ position, quaternion: quatLookAt(position, b.center) })
  }
  return poses
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x }
}

function norm(v: Vec3): Vec3 {
  const l = Math.hypot(v.x, v.y, v.z) || 1
  return { x: v.x / l, y: v.y / l, z: v.z / l }
}

// ── User keyframes: Catmull-Rom position, slerped orientation ───────────────

/**
 * Pose at progress e (0–1, already eased) through user keyframes. Every gap
 * gets the same time; within a gap the eye follows a Catmull-Rom curve, the
 * look direction is slerped between the two keyframe orientations and the
 * look-at distance and fov interpolate, so the camera never snaps.
 */
export function keyframePoseAt(keys: readonly CameraPose[], e: number, fallbackFov = DEFAULT_FOV): CameraPose {
  if (keys.length === 1) return keys[0]
  const n = keys.length - 1
  const x = clamp01(e) * n
  const i = Math.min(n - 1, Math.floor(x))
  const u = x - i
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n, i + 2)]
  const position = catmullRom(k0.position, k1.position, k2.position, k3.position, u)
  const q = slerp(quatLookAt(k1.position, k1.target), quatLookAt(k2.position, k2.target), u)
  const f = forwardOf(q)
  const d = lerpN(len(k1.position, k1.target), len(k2.position, k2.target), u)
  return {
    position,
    target: { x: position.x + f.x * d, y: position.y + f.y * d, z: position.z + f.z * d },
    fovDeg: lerpN(k1.fovDeg ?? fallbackFov, k2.fovDeg ?? fallbackFov, u),
  }
}

/** Spherical interpolation, shortest arc. */
export function slerp(a: Quat, b: Quat, t: number): Quat {
  let { x, y, z, w } = b
  let cos = a.x * x + a.y * y + a.z * z + a.w * w
  if (cos < 0) { x = -x; y = -y; z = -z; w = -w; cos = -cos }
  let ka = 1 - t, kb = t
  if (cos < 0.9995) {
    const th = Math.acos(cos), s = Math.sin(th)
    ka = Math.sin((1 - t) * th) / s
    kb = Math.sin(t * th) / s
  }
  const r = { x: a.x * ka + x * kb, y: a.y * ka + y * kb, z: a.z * ka + z * kb, w: a.w * ka + w * kb }
  const l = Math.hypot(r.x, r.y, r.z, r.w) || 1
  return { x: r.x / l, y: r.y / l, z: r.z / l, w: r.w / l }
}

function catmullRom(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): Vec3 {
  const t2 = t * t, t3 = t2 * t
  const f = (a: number, b: number, c: number, d: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
  return { x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y), z: f(p0.z, p1.z, p2.z, p3.z) }
}

function lerpN(a: number, b: number, t: number): number { return a + (b - a) * t }
function len(a: Vec3, b: Vec3): number { return Math.max(1e-3, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)) }
