// ─── Reality layers in cinematics ─────────────────────────────────────────────
// Every RealityLayer in the scene registers itself for the cinematic timeline:
// its frustums (+ trajectory, hidden during a clip like the reference reels)
// under 'frustums', its sparse points (living points) under 'points'.
// Auto-registers on import and unregisters on remove.

import * as THREE from 'three'
import { registerCinematicLayer, type Fadeable } from '../cinematic/tracks'
import type { Bounds, CameraPose } from '../cinematic/path'
import { livingPointsFadeable } from '../cinematic/living-points'
import { getRealityLayers, onRealityLayersChange } from './import'
import type { RealityLayer } from './reality-layer'

/** Frustums of one capture: fade + one-by-one reveal along the capture order (≥ 1 shown). */
export function frustumsFadeable(layer: RealityLayer): Fadeable {
  const n = layer.frustums.count
  let touched = false
  return {
    setOpacity(v) {
      touched = true
      layer.frustums.setOpacity(v)
      layer.trajectory?.setOpacity(0)
    },
    setRevealProgress(v) {
      touched = true
      layer.frustums.setRevealCount(Math.max(1, Math.ceil(Math.max(0, Math.min(1, v)) * n)))
    },
    restore() {
      if (!touched) return
      touched = false
      layer.frustums.setOpacity(1)
      layer.frustums.setRevealCount(n)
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
      offs.push(registerCinematicLayer('points', livingPointsFadeable(layer.points.object, { scatter: layer.subject.radius * 0.3, yMin: sb.min.y, yMax: sb.max.y })))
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
