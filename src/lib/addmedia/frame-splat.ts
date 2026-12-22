// Frame the first splat opened on an empty scene. Without an IFC nothing else
// sets the camera, and a capture away from the origin (or larger than the
// default view) would open off-screen.
import * as THREE from 'three'

interface Framable { object: THREE.Object3D }
interface ViewHost { setView(position: THREE.Vector3, target: THREE.Vector3): void }

/** Camera for a box: from the south-east, above, far enough to see all of it. */
export function viewForBox(box: THREE.Box3, fovDeg = 45): { position: THREE.Vector3; target: THREE.Vector3 } | null {
  if (box.isEmpty()) return null
  const target = box.getCenter(new THREE.Vector3())
  const radius = Math.max(0.5, box.getSize(new THREE.Vector3()).length() / 2)
  const dist = radius / Math.sin((fovDeg * Math.PI) / 360)
  const position = new THREE.Vector3(1, 0.8, 1).normalize().multiplyScalar(dist).add(target)
  return { position, target }
}

export function frameSplatOnEmptyScene(layers: readonly Framable[], host: ViewHost | null): void {
  if (!host || layers.length === 0) return
  const obj = layers[layers.length - 1].object as THREE.Object3D & { getBoundingBox?(centersOnly?: boolean): THREE.Box3 }
  try {
    obj.updateMatrixWorld(true)
    const local = obj.getBoundingBox?.(true)
    const box = local ? local.clone().applyMatrix4(obj.matrixWorld) : new THREE.Box3().setFromObject(obj)
    const v = viewForBox(box)
    if (v) host.setView(v.position, v.target)
  } catch { /* leave the view as it is */ }
}
