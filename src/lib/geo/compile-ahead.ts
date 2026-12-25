// ─── compile-ahead ────────────────────────────────────────────────────────────
// Compile shader programs ahead of the first frame, with a wait that always ends.
//
// three's own `compileAsync` starts the compile and then polls every material
// each 10 ms until its program is ready. It reads `currentProgram` without
// checking it is still there, so a material disposed of in the meantime throws
// "Cannot read properties of undefined (reading 'isReady')" inside a timer: the
// error reaches the page and the promise never settles. Nor can it be told to
// stop, so giving up on it leaves the poll running. The map did both: a district
// whose programs took longer than the time limit was superseded by a newer build
// and its materials disposed of, with three still asking after them.
//
// The compile here is three's (`compile`, the same first half `compileAsync`
// has); only the wait is ours. A material without a program has nothing left to
// wait for, and the poll ends with the time limit.

import type * as THREE from 'three'

const POLL_MS = 10

/** True for a real renderer; a stub under test has nothing to compile with. */
export function canCompileAhead(renderer: THREE.WebGLRenderer | null | undefined): renderer is THREE.WebGLRenderer {
  const r = renderer as Partial<THREE.WebGLRenderer> | null | undefined
  return typeof r?.compile === 'function' && typeof r.properties?.get === 'function'
}

/**
 * Compile `object`'s programs and wait for the driver to link them off the main
 * thread (`KHR_parallel_shader_compile`). Resolves when every program is ready
 * or its material is gone, and after `timeoutMs` at the latest. Asking a program
 * whether it is ready does not block where the extension exists; where it does
 * not, three answers yes at once and the link wait lands on first use.
 *
 * The compile itself is issued before this returns, so state set around the call
 * (the render target) applies to it. Rejects only if that part throws.
 */
export async function compileAhead(
  renderer: THREE.WebGLRenderer,
  object: THREE.Object3D,
  camera: THREE.Camera,
  scene: THREE.Scene | null,
  timeoutMs: number,
): Promise<void> {
  // The typings leave out that the target scene may be null, its default.
  const waiting = new Set(renderer.compile(object, camera, scene as THREE.Scene))
  const start = performance.now()
  for (;;) {
    for (const material of waiting) {
      const { currentProgram } = renderer.properties.get(material) as { currentProgram?: { isReady(): boolean } }
      if (!currentProgram || currentProgram.isReady()) waiting.delete(material)
    }
    if (waiting.size === 0 || performance.now() - start >= timeoutMs) return
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
  }
}
