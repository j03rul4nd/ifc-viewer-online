// ─── Reality capture in the viewer drop path ─────────────────────────────────
// Lazy-loaded from App: the three.js scene objects stay out of the entry chunk.

import * as THREE from 'three'
import { importRealityCapture } from './import'
import { prefersReducedMotion, runRevealTween, SEQUENCE_REVEAL_MS } from '../pointcloud/pc-reveal'

export interface RealityViewerApi {
  drawingHost(): { scene: THREE.Scene; requestRender(): void }
  /** Only its camera setter is used, to frame the capture. */
  splatHost(): { setView(position: THREE.Vector3, target: THREE.Vector3, smooth?: boolean): void } | null
  getModelBounds?(): { center: { x: number; y: number; z: number }; size: { x: number; y: number; z: number } } | null
}

function modelBoxOf(api: RealityViewerApi): THREE.Box3 | null {
  const m = api.getModelBounds?.()
  if (!m || !(m.size.x > 0 || m.size.y > 0 || m.size.z > 0)) return null
  return new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(m.center.x, m.center.y, m.center.z), new THREE.Vector3(m.size.x, m.size.y, m.size.z))
}

/** A three-quarter view from above that holds the whole box. */
export function viewForBox(box: THREE.Box3): { position: THREE.Vector3; target: THREE.Vector3 } {
  const target = box.getCenter(new THREE.Vector3())
  const r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 1e-3)
  const dir = new THREE.Vector3(1, 0.9, 1.2).normalize()
  return { target, position: target.clone().addScaledVector(dir, r * 2) }
}

export type RealityDropNotice =
  | { kind: 'imported'; name: string; cameras: number; points: number }
  | { kind: 'failed'; file: string; detail: string }

/** Import the capture part of a drop; resolves with the files it did not use. */
export async function openRealityDrop(files: File[], getApi: () => RealityViewerApi | null, notify: (n: RealityDropNotice) => void): Promise<File[]> {
  const api = getApi()
  if (!api) return files
  const host = api.drawingHost()
  const r = await importRealityCapture(files, { scene: host.scene, requestRender: host.requestRender, frameBox: (b) => { const v = viewForBox(b); api.splatHost()?.setView(v.position, v.target, true) }, modelBox: () => modelBoxOf(api) })
  // The capture lays itself down: frustums appear along the path in capture
  // order, the trajectory draws behind them, the sparse points fill in. Under
  // reduced motion everything is simply there.
  for (const l of r.layers) {
    runRevealTween((p) => { l.setRevealProgress(p); host.requestRender() },
      prefersReducedMotion() ? 0 : SEQUENCE_REVEAL_MS, undefined, (t) => t < 1 ? 1 - Math.pow(1 - t, 2) : 1)
  }
  for (const l of r.layers) notify({ kind: 'imported', name: l.capture.name, cameras: l.capture.poses.length, points: l.points?.count ?? 0 })
  for (const e of r.errors) notify({ kind: 'failed', file: e.file, detail: e.message })
  return r.rest
}
