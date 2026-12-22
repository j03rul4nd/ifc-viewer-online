// ─── Splat layer registry ───────────────────────────────────────────────────────
// Every open Gaussian-splat layer, by id: show/hide, remove (frees the Spark
// GPU buffers) and a user placement applied on top of the splat's own matrix
// (identity, or the georef placement). Serialisable mirror: stores/splatStore.
//
// Public API (other tasks call these, e.g. alignment):
//   registerSplatLayer(handle) → id
//   listSplatLayers() / getSplatLayer(id)
//   setSplatVisible(id, visible)
//   setSplatOpacity(id, 0..1) / setSplatRevealProgress(id, 0..1)
//   setSplatTransform(id, partial)   — position (m), rotation (Euler XYZ rad), uniform scale
//   removeSplatLayer(id) / removeAllSplatLayers()
//
// Free of Spark: it only touches the handle's three.js Object3D.

import * as THREE from 'three'
import type { SplatLayerHandle } from './splat-layer'
import { clamp01 } from './splat-format'
import { useSplatStore, IDENTITY_SPLAT_TRANSFORM, type SplatTransform, type SplatLayerEntry } from '../../stores/splatStore'

interface Live {
  handle: SplatLayerHandle
  /** The splat's own matrix when it was registered (georef or identity). */
  base: THREE.Matrix4
  requestRender?: () => void
}

const live = new Map<string, Live>()
let seq = 0

function apply(l: Live, t: SplatTransform): void {
  const o = l.handle.object
  const user = new THREE.Matrix4().compose(
    new THREE.Vector3(...t.position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...t.rotation, 'XYZ')),
    new THREE.Vector3(t.scale, t.scale, t.scale),
  )
  o.matrixAutoUpdate = false
  o.matrix.multiplyMatrices(user, l.base)
  o.matrix.decompose(o.position, o.quaternion, o.scale)
  o.matrixWorldNeedsUpdate = true
  l.requestRender?.()
}

export function registerSplatLayer(handle: SplatLayerHandle, requestRender?: () => void): string {
  const id = `splat-${++seq}`
  const o = handle.object
  if (o.matrixAutoUpdate) o.updateMatrix()
  live.set(id, { handle, base: o.matrix.clone(), requestRender })
  useSplatStore.getState().add({
    id, name: handle.name, count: handle.count, anchored: handle.anchored,
    visible: o.visible, opacity: 1, reveal: 1, transform: { ...IDENTITY_SPLAT_TRANSFORM },
  })
  return id
}

export function listSplatLayers(): readonly SplatLayerEntry[] {
  return useSplatStore.getState().layers
}

export function getSplatLayer(id: string): SplatLayerHandle | null {
  return live.get(id)?.handle ?? null
}

export function setSplatVisible(id: string, visible: boolean): boolean {
  const l = live.get(id)
  if (!l) return false
  l.handle.object.visible = visible
  useSplatStore.getState().patch(id, { visible })
  l.requestRender?.()
  return true
}

export function setSplatOpacity(id: string, opacity: number): boolean {
  const l = live.get(id)
  if (!l) return false
  const v = clamp01(opacity)
  l.handle.setOpacity(v)
  useSplatStore.getState().patch(id, { opacity: v })
  return true
}

export function setSplatRevealProgress(id: string, progress: number): boolean {
  const l = live.get(id)
  if (!l) return false
  const v = clamp01(progress)
  l.handle.setRevealProgress(v)
  useSplatStore.getState().patch(id, { reveal: v })
  return true
}

export function setSplatTransform(id: string, patch: Partial<SplatTransform>): boolean {
  const l = live.get(id)
  const entry = useSplatStore.getState().layers.find((x) => x.id === id)
  if (!l || !entry) return false
  const scale = patch.scale ?? entry.transform.scale
  if (!(scale > 0) || !Number.isFinite(scale)) return false
  const t: SplatTransform = {
    position: patch.position ? [...patch.position] : entry.transform.position,
    rotation: patch.rotation ? [...patch.rotation] : entry.transform.rotation,
    scale,
  }
  if (![...t.position, ...t.rotation].every(Number.isFinite)) return false
  apply(l, t)
  useSplatStore.getState().patch(id, { transform: t })
  return true
}

export function removeSplatLayer(id: string): boolean {
  const l = live.get(id)
  if (!l) return false
  live.delete(id)
  useSplatStore.getState().remove(id)
  l.handle.dispose()
  return true
}

export function removeAllSplatLayers(): void {
  for (const id of [...live.keys()]) removeSplatLayer(id)
}
