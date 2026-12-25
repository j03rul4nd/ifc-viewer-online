// ─── lift-lod ─────────────────────────────────────────────────────────────────
// Near and far shapes of instanced things, sorted by the camera a few times a second.
//
// The sorting happens while a mesh is about to be drawn, when three.js has already sent
// this frame's buffers: the new list goes up with the next frame, so its count must wait
// for it too, or a frame would draw the old instances with the new number of them.

import * as THREE from 'three'

export interface LodSide {
  /** Write instance `i` of the source into slot `slot`. */
  put(slot: number, i: number): void
  /** The buffers changed. */
  touch(): void
  setCount(n: number): void
}

/** Milliseconds between two sortings while frames are drawn. */
const EVERY_MS = 300

export interface LodSwitch {
  /** Call from `onBeforeRender` of every mesh involved. */
  tick(camera: THREE.Camera, matrixWorld: THREE.Matrix4): void
  /** Sort now, for a viewer at this place of the group's own frame. */
  sort(x: number, y: number, z: number): void
}

export function createLodSwitch(count: number, at: (i: number, out: THREE.Vector3) => void, nearM: number, near: LodSide, far: LodSide): LodSwitch {
  const p = new THREE.Vector3(), eye = new THREE.Vector3(), inv = new THREE.Matrix4()
  const isNear = new Uint8Array(count)
  let last = -Infinity, waiting: [number, number] | null = null
  const sort = (x: number, y: number, z: number, now: boolean): void => {
    let changed = now, n = 0, f = 0
    for (let i = 0; i < count; i++) {
      at(i, p)
      const d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2
      // Two distances, or a cabin on the limit would change shape back and forth.
      const to = d < (isNear[i] ? nearM * 1.12 : nearM) ** 2 ? 1 : 0
      if (to !== isNear[i]) { isNear[i] = to; changed = true }
    }
    if (!changed) return
    for (let i = 0; i < count; i++) if (isNear[i]) near.put(n++, i); else far.put(f++, i)
    near.touch(); far.touch()
    if (now) { near.setCount(n); far.setCount(f) } else waiting = [n, f]
  }
  sort(Infinity, 0, 0, true)
  return {
    sort: (x, y, z) => { waiting = null; sort(x, y, z, true) },
    tick(camera, matrixWorld) {
      if (waiting) { near.setCount(waiting[0]); far.setCount(waiting[1]); waiting = null; return }
      const t = performance.now()
      if (t - last < EVERY_MS) return
      last = t
      eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv.copy(matrixWorld).invert())
      sort(eye.x, eye.y, eye.z, false)
    },
  }
}

/** Two instanced meshes that share a list of matrices, one shape near and another far. */
export function nearFarInstances(
  near: THREE.BufferGeometry, far: THREE.BufferGeometry, material: THREE.Material, list: readonly THREE.Matrix4[], nearM: number, name: string,
): THREE.InstancedMesh[] {
  const meshes = [new THREE.InstancedMesh(near, material, list.length), new THREE.InstancedMesh(far, material, list.length)]
  // The whole set, whichever of the two holds each of them now.
  list.forEach((m, i) => meshes[1].setMatrixAt(i, m))
  meshes[1].computeBoundingSphere()
  meshes[0].boundingSphere = meshes[1].boundingSphere!.clone()
  meshes[0].boundingSphere.radius += 5; meshes[1].boundingSphere!.radius += 5
  const side = (m: THREE.InstancedMesh): LodSide => ({
    put: (slot, i) => m.setMatrixAt(slot, list[i]),
    touch: () => { m.instanceMatrix.needsUpdate = true },
    setCount: (n) => { m.count = n },
  })
  const lod = createLodSwitch(list.length, (i, out) => out.setFromMatrixPosition(list[i]), nearM, side(meshes[0]), side(meshes[1]))
  meshes.forEach((m, i) => {
    m.name = i ? `${name}-far` : name
    m.onBeforeRender = (_r, _s, camera) => lod.tick(camera, m.matrixWorld)
  })
  return meshes
}
