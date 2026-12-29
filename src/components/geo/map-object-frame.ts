// Fly to the selected thing of the map, from the side the reader is already on.

import * as THREE from 'three'
import type { ViewerAPI } from '../../lib/viewer'

/** The pose that shows a box from the present direction, no flatter and no steeper than reads well. Pure. */
export function framePose(box: THREE.Box3, eye: THREE.Vector3, target: THREE.Vector3): { position: THREE.Vector3; target: THREE.Vector3 } {
  const centre = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3())
  const from = eye.clone().sub(target)
  const flat = Math.hypot(from.x, from.z) || 1
  const up = Math.max(0.42, Math.min(1.2, from.y / flat))
  // A street a kilometre long is not seen whole: its middle is.
  const reach = Math.max(28, Math.min(420, Math.max(size.x, size.y * 1.6, size.z) * 1.25))
  const way = new THREE.Vector3(from.x / flat, up, from.z / flat).normalize()
  return { position: centre.clone().addScaledVector(way, reach), target: centre }
}

export async function frameSelected(viewer: ViewerAPI | null): Promise<void> {
  const geo = await viewer?.getGeo()
  const box = geo?.objects().box()
  if (!viewer || !box) return
  const now = viewer.getCameraViewpoint()
  if (!now) return
  const { position: p, target: q } = now
  const pose = framePose(box, new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(q.x, q.y, q.z))
  viewer.setCameraLookAt(pose.position, pose.target, true)
}
