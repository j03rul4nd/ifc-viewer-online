// ─── camera-glide ─────────────────────────────────────────────────────────────
// A slower, softer framing move for content that ARRIVES (a scan, a capture, a
// splat), as opposed to a click on "frame" where snappy is right. camera-controls
// already eases every transition; this only lengthens its smoothing for one
// move and puts it back once the camera has landed. Reduced motion: no move,
// the view is set at once.

import type * as THREE from 'three'
import { prefersReducedMotion } from './pointcloud/pc-reveal'

/** camera-controls smoothTime for an arrival framing (seconds, ~time to reach target). */
export const GLIDE_SMOOTH_TIME = 0.6

export interface GlideControls {
  smoothTime: number
  fitToBox(box: THREE.Box3, enableTransition: boolean): Promise<unknown> | unknown
}

/** Restore the controls' own smoothing after this many ms even if the promise never settles. */
const RESTORE_AFTER_MS = 4_000

export function glideToBox(
  controls: GlideControls, box: THREE.Box3, opts: { reducedMotion?: boolean } = {},
): void {
  glide(controls, (transition) => controls.fitToBox(box, transition), opts)
}

/**
 * Run one camera move with the arrival smoothing. `move(true)` must start a
 * camera-controls transition and return its promise; with reduced motion it is
 * called with `false` and the view lands at once.
 */
export function glide(
  controls: Pick<GlideControls, 'smoothTime'>,
  move: (transition: boolean) => Promise<unknown> | unknown,
  opts: { reducedMotion?: boolean } = {},
): void {
  const reduced = opts.reducedMotion ?? prefersReducedMotion()
  if (reduced) { void move(false); return }
  type Tagged = Pick<GlideControls, 'smoothTime'> & { __glideBase?: number }
  const c = controls as Tagged
  // Never compound: a glide started mid-glide keeps the original base.
  const original = c.__glideBase ?? c.smoothTime
  c.__glideBase = original
  c.smoothTime = Math.max(original, GLIDE_SMOOTH_TIME)
  let restored = false
  const restore = (): void => {
    if (restored) return
    restored = true
    if (c.__glideBase === original) { c.smoothTime = original; delete c.__glideBase }
  }
  const timer = setTimeout(restore, RESTORE_AFTER_MS)
  void Promise.resolve()
    .then(() => move(true))
    .catch(() => undefined)
    .then(() => { clearTimeout(timer); restore() })
}

/** Polar angle (from straight down) an arrival view is eased into: a calm three-quarter view. */
export const ARRIVAL_POLAR_MIN = Math.PI * 0.2   // 36° from vertical: never a flat plan
export const ARRIVAL_POLAR_MAX = Math.PI * 0.36  // 65° from vertical: never edge-on

/** Clamp a polar angle into the three-quarter band (pure, for tests). */
export function arrivalPolar(polar: number): number {
  if (!Number.isFinite(polar)) return ARRIVAL_POLAR_MAX
  return Math.min(ARRIVAL_POLAR_MAX, Math.max(ARRIVAL_POLAR_MIN, polar))
}

export interface ObliqueControls {
  smoothTime: number
  azimuthAngle: number
  polarAngle: number
  rotateTo(azimuth: number, polar: number, enableTransition: boolean): Promise<unknown> | unknown
  fitToSphere(sphere: THREE.Sphere | THREE.Object3D, enableTransition: boolean): Promise<unknown> | unknown
}

/**
 * Frame newly arrived content from a three-quarter view, keeping the user's
 * heading. fitToBox snaps the camera to the nearest box face, which turns a
 * 1 km survey tile into an edge-on sliver seen from eye level; this keeps the
 * azimuth, tilts into a readable band, and fits the bounding sphere.
 */
export function glideToBoxOblique(
  controls: ObliqueControls, sphere: THREE.Sphere, opts: { reducedMotion?: boolean } = {},
): void {
  const polar = arrivalPolar(controls.polarAngle)
  glide(controls, (transition) => Promise.all([
    controls.rotateTo(controls.azimuthAngle, polar, transition),
    controls.fitToSphere(sphere, transition),
  ]), opts)
}
