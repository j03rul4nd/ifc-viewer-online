// ─── Reality layers in cinematics ─────────────────────────────────────────────
// Every RealityLayer in the scene registers itself for the cinematic timeline:
// its frustums (+ trajectory, hidden during a clip like the reference reels)
// under 'frustums', its sparse points (living points) under 'points'.
// Auto-registers on import and unregisters on remove.

import * as THREE from 'three'
import { registerCinematicLayer, type Fadeable } from '../cinematic/tracks'
import type { Bounds, CameraPose } from '../cinematic/path'
import { livingPointsFadeable, livingSizeBoostFor } from '../cinematic/living-points'
import { SPARSE_REF_POINTS } from './sparse-points'
import { getRealityLayers, onRealityLayersChange } from './import'
import type { RealityLayer } from './reality-layer'

/** Frustum outline colour in a clip: white, like the reference reels (black background). */
export const CLIP_FRUSTUM_COLOR = 0xffffff
/** Frustum edge width in a clip, output pixels (readable at 1080p, not a band). */
export const CLIP_FRUSTUM_LINE_PX = 2.4
/** Trajectory in a clip: a thin path line under the frustums. */
export const CLIP_TRAJECTORY_PX = 1.6
export const CLIP_TRAJECTORY_OPACITY = 0.6

/**
 * Most frustums drawn in a clip. Few enough that each one, scaled to its gap,
 * shows a readable photo from the overview distance (36 were ~20 px specks).
 */
export const CLIP_MAX_FRUSTUMS = 18

/**
 * Size multiplier for the clip's frustum subset: depth ≈ 80 % of the gap
 * between drawn neighbours, so each photo reads from the overview yet they
 * still stand apart along the path; within 0.5–4 × the base depth.
 */
export function clipFrustumScale(baseSize: number, spacing: number): number {
  if (!(baseSize > 0) || !(spacing > 0)) return 1
  return Math.min(4, Math.max(0.5, (0.8 * spacing) / baseSize))
}

/**
 * Frustums of one capture: fade + one-by-one reveal along the capture order
 * (≥ 1 shown). During a clip only the evenly spaced subset that carries the
 * photo thumbnails is drawn, white, a bit bigger, with a thin path line.
 */
export function frustumsFadeable(layer: RealityLayer): Fadeable {
  const fs = layer.frustums
  const n = fs.count
  let touched = false
  let saved: { color: number; width: number } | null = null
  let opacity = 1, reveal = 1
  const ensure = () => {
    touched = true
    if (saved) return
    saved = { color: fs.color, width: fs.lineWidth }
    // The evenly spaced subset matches the thumbnails decoded at import.
    const cap = Math.min(fs.maxTextured, CLIP_MAX_FRUSTUMS)
    const subset = n > cap ? (cap === fs.maxTextured ? fs.defaultTexturedIndices() : fs.evenIndices(cap)) : null
    fs.setDisplay(subset, 1)
    fs.setDisplay(subset, clipFrustumScale(fs.size, fs.displayedSpacing()))
    // Every drawn frustum carries its photo: the clip subset (≤ 36) is not the
    // import's (up to 48), so re-texture to exactly what is drawn.
    if (fs.hasImages) void fs.setTextured(subset ?? fs.evenIndices(n))
    fs.setColor(CLIP_FRUSTUM_COLOR)
    fs.setLineWidth(CLIP_FRUSTUM_LINE_PX)
    layer.trajectory?.setWidth(CLIP_TRAJECTORY_PX)
  }
  const applyPath = () => {
    if (!layer.trajectory) return
    layer.trajectory.setOpacity(CLIP_TRAJECTORY_OPACITY * opacity)
    layer.trajectory.setRevealSegments(Math.ceil(reveal * n) - 1)
  }
  return {
    setOpacity(v) {
      ensure()
      opacity = Math.max(0, Math.min(1, v))
      fs.setOpacity(opacity)
      applyPath()
    },
    setRevealProgress(v) {
      ensure()
      reveal = Math.max(0, Math.min(1, v))
      fs.setRevealCount(Math.max(1, Math.ceil(reveal * n)))
      applyPath()
    },
    ready() {
      ensure()
      return fs.whenTexturesReady()
    },
    restore() {
      if (!touched) return
      touched = false
      if (saved) {
        fs.setColor(saved.color)
        fs.setLineWidth(saved.width)
        saved = null
      }
      fs.setDisplay(null, 1)
      if (fs.hasImages) void fs.setTextured(fs.defaultTexturedIndices())
      fs.setOpacity(1)
      fs.setRevealCount(n)
      opacity = 1; reveal = 1
      layer.trajectory?.setWidth(4)
      layer.trajectory?.setOpacity(1)
      layer.trajectory?.setRevealSegments(n)
    },
  }
}

/** Union of the visible captures' subjects (what to frame), or null. */
export function realitySubjectBox(layers: readonly RealityLayer[] = getRealityLayers()): THREE.Box3 | null {
  const box = new THREE.Box3()
  for (const l of layers) if (l.object.visible) box.union(l.subjectBounds())
  return box.isEmpty() ? null : box
}

export function boxToBounds(box: THREE.Box3): Bounds {
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3())
  return { center: { x: c.x, y: c.y, z: c.z }, size: { x: s.x, y: s.y, z: s.z } }
}

/** True when `other` reaches into `subject` (grown by `margin` × its size). */
export function boxesOverlap(subject: THREE.Box3, other: THREE.Box3, margin = 0.25): boolean {
  if (subject.isEmpty() || other.isEmpty()) return false
  const grow = subject.getSize(new THREE.Vector3()).multiplyScalar(margin)
  return subject.clone().expandByVector(grow).intersectsBox(other)
}

/**
 * A close, slightly oblique view of the first visible capture's first
 * frustum: the frustum and its photo fill the frame (the reels' opening).
 */
export function captureFocusPose(layers: readonly RealityLayer[] = getRealityLayers()): CameraPose | undefined {
  const layer = layers.find((l) => l.object.visible && l.capture.poses.length > 0)
  if (!layer) return undefined
  layer.object.updateMatrixWorld(true)
  const pose = layer.capture.poses[0]
  const s = layer.frustums.size
  const q = new THREE.Quaternion(...pose.quaternion).premultiply(layer.object.getWorldQuaternion(new THREE.Quaternion()))
  const apex = layer.object.localToWorld(new THREE.Vector3(...pose.position))
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q)
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q)
  const eye = apex.clone().addScaledVector(fwd, -s * 1.5).addScaledVector(up, s * 0.55).addScaledVector(right, s * 0.8)
  const target = apex.clone().addScaledVector(fwd, s * 0.7)
  return { position: { x: eye.x, y: eye.y, z: eye.z }, target: { x: target.x, y: target.y, z: target.z }, fovDeg: 40 }
}

const registered = new Map<RealityLayer, Array<() => void>>()
let installed: (() => void) | null = null

function sync(): void {
  const now = new Set(getRealityLayers())
  for (const [layer, offs] of registered) {
    if (!now.has(layer)) { offs.forEach((f) => f()); registered.delete(layer) }
  }
  for (const layer of now) {
    if (registered.has(layer)) continue
    const offs = [registerCinematicLayer('frustums', frustumsFadeable(layer))]
    if (layer.points) {
      const sb = layer.subjectBounds()
      offs.push(registerCinematicLayer('points', livingPointsFadeable(layer.points.object, { scatter: layer.subject.radius * 0.3, yMin: sb.min.y, yMax: sb.max.y, sizeBoost: livingSizeBoostFor(layer.points.count, SPARSE_REF_POINTS) })))
    }
    registered.set(layer, offs)
  }
}

/** Idempotent. Returns the uninstall function. */
export function installRealityCinematics(): () => void {
  if (installed) return installed
  sync()
  const off = onRealityLayersChange(sync)
  installed = () => {
    off()
    for (const offs of registered.values()) offs.forEach((f) => f())
    registered.clear()
    installed = null
  }
  return installed
}
