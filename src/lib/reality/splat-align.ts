// ─── Splats trained from a COLMAP project sit in its frame ───────────────────
// A splat trained on a COLMAP reconstruction (Brush, gsplat, Postshot…) keeps
// COLMAP's world coordinates. The RealityLayer of that project shows the same
// coordinates under a levelling rotation (cameras' up → +Y), so a splat dropped
// without a georef gets the layer's transform and lines up with its frustums
// and points. The splat is also cropped radially around the capture subject:
// the smeared periphery far from it never reaches the frame.

import * as THREE from 'three'
import type { RealityLayer } from './reality-layer'

export interface AlignableSplat {
  object: THREE.Object3D
  anchored: boolean
  setCrop?(crop: { center: THREE.Vector3; radius: number; up?: THREE.Vector3; top?: number; maxSize?: number } | null): void
}

/** Subject box of a capture in its own (COLMAP) frame. */
export function layerLocalSubject(layer: Pick<RealityLayer, 'subject'>): THREE.Box3 {
  return new THREE.Box3(new THREE.Vector3(...layer.subject.min), new THREE.Vector3(...layer.subject.max))
}

/**
 * True when a splat's own box looks like it was trained from this capture:
 * the subject centre lies inside the splat box and the sizes are within two
 * orders of magnitude (a splat of another place or scale does not qualify).
 */
export function sharesCaptureFrame(splatLocal: THREE.Box3, subjectLocal: THREE.Box3): boolean {
  if (splatLocal.isEmpty() || subjectLocal.isEmpty()) return false
  const c = subjectLocal.getCenter(new THREE.Vector3())
  if (!splatLocal.containsPoint(c)) return false
  const a = splatLocal.getSize(new THREE.Vector3()).length()
  const b = subjectLocal.getSize(new THREE.Vector3()).length()
  if (!(a > 0 && b > 0)) return false
  const r = a / b
  return r > 0.2 && r < 100
}

/** Crop radius around the subject: its half-diagonal plus a margin for the ground around it. */
export const CROP_OF_SUBJECT_RADIUS = 1.6

/** Splats bigger than this share of the subject radius are floaters (sky, haze). */
export const MAX_SPLAT_OF_SUBJECT_RADIUS = 0.04

/**
 * Crop around a capture's subject, in the capture's own frame: a sphere of
 * CROP_OF_SUBJECT_RADIUS × its radius, cut a little above the subject's top
 * (98th percentile of the sparse points along the cameras' up), no floaters.
 */
export function cropForCapture(layer: Pick<RealityLayer, 'subject' | 'capture' | 'object'>): { center: THREE.Vector3; radius: number; up: THREE.Vector3; top: number; maxSize: number } {
  const center = new THREE.Vector3(...layer.subject.center)
  const r = layer.subject.radius
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(layer.object.quaternion.clone().invert()).normalize()
  let top = r
  const pts = layer.capture.points?.positions
  if (pts && pts.length >= 30) {
    const n = pts.length / 3
    const hs: number[] = []
    for (let i = 0; i < n; i++) {
      const dx = pts[i * 3] - center.x, dy = pts[i * 3 + 1] - center.y, dz = pts[i * 3 + 2] - center.z
      if (dx * dx + dy * dy + dz * dz > (r * CROP_OF_SUBJECT_RADIUS) ** 2) continue
      hs.push(dx * up.x + dy * up.y + dz * up.z)
    }
    if (hs.length >= 10) { hs.sort((a, b) => a - b); top = hs[Math.floor(hs.length * 0.98)] }
  }
  return { center, radius: r * CROP_OF_SUBJECT_RADIUS, up, top: top + r * 0.08, maxSize: r * MAX_SPLAT_OF_SUBJECT_RADIUS }
}

/** Splat box in its own frame (Spark meshes expose getBoundingBox; else geometry-free fallback). */
function localBox(o: THREE.Object3D): THREE.Box3 {
  const g = (o as unknown as { getBoundingBox?: (centersOnly?: boolean) => THREE.Box3 }).getBoundingBox
  if (typeof g === 'function') return g.call(o, true)
  const b = new THREE.Box3().setFromObject(o)
  o.updateMatrixWorld(true)
  return b.applyMatrix4(o.matrixWorld.clone().invert())
}

/**
 * Give an unanchored splat the transform of the capture it was trained from
 * (first match) and crop it around the subject. Returns the matched layer.
 */
export function alignSplatToCapture(splat: AlignableSplat, layers: readonly RealityLayer[]): RealityLayer | null {
  if (splat.anchored) return null
  const box = localBox(splat.object)
  for (const layer of layers) {
    const subject = layerLocalSubject(layer)
    if (!sharesCaptureFrame(box, subject)) continue
    layer.object.updateMatrix()
    const o = splat.object
    o.matrixAutoUpdate = true
    layer.object.matrix.decompose(o.position, o.quaternion, o.scale)
    o.updateMatrixWorld(true)
    const crop = cropForCapture(layer)
    o.userData.realityCrop = crop
    splat.setCrop?.(crop)
    return layer
  }
  return null
}

/**
 * World box of a splat for framing: the crop sphere when it was aligned to a
 * capture (its far smear is hidden anyway), else its whole box.
 */
export function splatWorldBox(o: THREE.Object3D): THREE.Box3 {
  o.updateMatrixWorld(true)
  const crop = o.userData.realityCrop as { center: THREE.Vector3; radius: number; up?: THREE.Vector3; top?: number } | undefined
  if (crop && crop.up && crop.top !== undefined) {
    // A levelled site is a disc, not a ball: frame its plan (where the fade
    // starts, not where it ends) and its height up to the cut.
    const worldUp = crop.up.clone().transformDirection(o.matrixWorld)
    if (worldUp.y > 0.97) {
      const s = o.matrixWorld.getMaxScaleOnAxis()
      const c = crop.center.clone().applyMatrix4(o.matrixWorld)
      const r = crop.radius * 0.85 * s
      return new THREE.Box3(
        new THREE.Vector3(c.x - r, c.y - crop.radius * 0.2 * s, c.z - r),
        new THREE.Vector3(c.x + r, c.y + Math.max(crop.top, crop.radius * 0.1) * s, c.z + r),
      )
    }
  }
  if (crop) {
    const r = crop.radius
    return new THREE.Box3().setFromCenterAndSize(crop.center, new THREE.Vector3(2 * r, 2 * r, 2 * r)).applyMatrix4(o.matrixWorld)
  }
  return new THREE.Box3().setFromObject(o)
}
