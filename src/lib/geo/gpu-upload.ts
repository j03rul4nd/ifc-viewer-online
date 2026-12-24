// ─── gpu-upload ───────────────────────────────────────────────────────────────
// Apart from render-scheduler, which code outside the map also loads and which
// must not bring three.js with it.

import * as THREE from 'three'
import { slice, yieldToMain } from './render-scheduler'

/**
 * Send an object's buffers to the GPU before it joins the scene, a little per
 * task. three.js uploads a geometry the first time it is drawn, and a whole
 * district joining at once was one frame of hundreds of milliseconds. Drawn
 * here into one pixel, with one plain material that writes nothing.
 */
export async function uploadGeometry(
  renderer: THREE.WebGLRenderer | null | undefined, root: THREE.Object3D, alive: () => boolean, budgetMs = 6,
): Promise<void> {
  if (!renderer?.setRenderTarget || !renderer.render) return
  const meshes: THREE.Object3D[] = []
  root.traverse((o) => { if ((o as THREE.Mesh).geometry) meshes.push(o) })
  const target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false })
  const scene = new THREE.Scene()
  const plain = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })
  const camera = new THREE.OrthographicCamera()
  const timer = slice(budgetMs)
  try {
    for (const o of meshes) {
      const m = o as THREE.InstancedMesh
      // The buffers are what is sent, so a stand-in that shares them will do.
      const copy = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, plain, 0) : new THREE.Mesh(m.geometry, plain)
      if (copy instanceof THREE.InstancedMesh) Object.assign(copy, { instanceMatrix: m.instanceMatrix, instanceColor: m.instanceColor, count: m.count })
      copy.frustumCulled = false
      scene.add(copy)
      const before = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      try { renderer.render(scene, camera) } finally { renderer.setRenderTarget(before) }
      scene.remove(copy)
      if (!timer.due()) continue
      await yieldToMain()
      if (!alive()) return
      timer.reset()
    }
  } catch {
    // Only means the first frame uploads instead.
  } finally {
    target.dispose()
    plain.dispose()
  }
}
