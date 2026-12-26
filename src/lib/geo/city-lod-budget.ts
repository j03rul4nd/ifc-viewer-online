// ─── city-lod-budget ──────────────────────────────────────────────────────────
// A layer that does not fit the device's budget is made smaller before it is left
// out: first its far trees take their lighter shape for good, then what is
// furthest from the site goes, square by square. Losing the trees of the last
// 300 m is a lesser loss than losing them all, and the panel says how far they reach.
//
// Works on what city-batches and city-levels already cut in squares; a mesh in one
// piece is all or nothing, as before.

import * as THREE from 'three'
import { squareShapes } from './city-levels'

/** Closer in than this a layer reads as broken, not as reduced: it is left out whole. */
const LEAST_RADIUS_M = 250
/** The radius goes down in steps of this. */
const STEP_M = 25

/** Something of the layer that can go on its own: a packed cell, or the copies of an instanced mesh. */
interface Part {
  mesh: THREE.Mesh
  /** Of one copy. */
  triangles: number
  /** Of the cell, or of each copy, metres from the site. */
  dist: Float32Array
  shapes: ReturnType<typeof squareShapes>
}

export interface ShrunkLayer {
  triangles: number
  /** How far from the site it reaches now, metres; null when only its far trees are plainer. */
  radiusM: number | null
}

const trianglesOf = (g: THREE.BufferGeometry): number => (g.index?.count ?? g.getAttribute('position')?.count ?? 0) / 3
const within = (p: Part, r: number): number => { let n = 0; for (const d of p.dist) if (d <= r) n++; return n }
const instanced = (m: THREE.Mesh): m is THREE.InstancedMesh => (m as THREE.InstancedMesh).isInstancedMesh

/**
 * Bring a built layer, not yet in the scene, under `room` triangles, in place.
 * `site` is where the anchor is, in the layer's own space; `metre` how long one is
 * there. Null, and nothing touched, when it cannot be done decently.
 */
export function shrinkLayer(
  objects: ReadonlyArray<THREE.Object3D>, room: number, site: { x: number; y: number }, metre: number,
): ShrunkLayer | null {
  const parts: Part[] = []
  let fixed = 0, reach = 0
  const at = new THREE.Vector3(), m = new THREE.Matrix4()
  const away = (): number => { const d = Math.hypot(at.x - site.x, at.y - site.y) / metre; reach = Math.max(reach, d); return d }
  for (const root of objects) {
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || !mesh.geometry) return
      const triangles = trianglesOf(mesh.geometry)
      if (instanced(mesh) && mesh.parent?.userData.squares) {
        const dist = new Float32Array(mesh.count)
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m)
          at.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld)
          dist[i] = away()
        }
        parts.push({ mesh, triangles, dist, shapes: squareShapes(mesh) })
      } else if (!instanced(mesh) && mesh.parent?.userData.packed && mesh.geometry.boundingSphere) {
        at.copy(mesh.geometry.boundingSphere.center).applyMatrix4(mesh.matrixWorld)
        parts.push({ mesh, triangles, dist: Float32Array.of(away()), shapes: null })
      } else fixed += triangles * (instanced(mesh) ? mesh.count : 1)
    })
  }
  if (parts.length === 0 || fixed > room) return null

  let total = fixed + parts.reduce((n, p) => n + p.triangles * p.dist.length, 0)
  const nearest = (p: Part): number => p.dist.reduce((a, b) => Math.min(a, b), Infinity)
  const plainer: Part[] = []
  const trees = parts.filter((p) => p.shapes && p.shapes.length > 1).map((p) => ({ p, d: nearest(p) })).sort((a, b) => b.d - a.d)
  for (const { p, d } of trees) {
    if (total <= room || d < LEAST_RADIUS_M) break
    const n = trianglesOf(p.shapes![1].geometry)
    total += (n - p.triangles) * p.dist.length
    p.triangles = n
    plainer.push(p)
  }

  let radiusM: number | null = null
  // One radius for everything: a crown goes with its trunk and its shade.
  for (let r = Math.floor(reach / STEP_M) * STEP_M; total > room; r -= STEP_M) {
    if (r < LEAST_RADIUS_M) return null
    radiusM = r
    total = fixed + parts.reduce((n, p) => n + p.triangles * within(p, r), 0)
  }

  for (const p of plainer) { p.shapes!.shift(); p.mesh.geometry = p.shapes![0].geometry }
  if (radiusM !== null) for (const p of parts) keepWithin(p, radiusM)
  return { triangles: total, radiusM }
}

/** Drop the copies beyond a radius, or the whole part when none is left. */
function keepWithin(p: Part, r: number): void {
  const kept: number[] = []
  p.dist.forEach((d, i) => { if (d <= r) kept.push(i) })
  if (kept.length === p.dist.length) return
  const { mesh } = p
  if (kept.length === 0) {
    mesh.parent?.remove(mesh)
    // Its material is shared with what stays; so may the shape of a tree be.
    if (instanced(mesh)) mesh.dispose(); else mesh.geometry.dispose()
    return
  }
  if (!instanced(mesh)) return
  const perCopy = [mesh.instanceMatrix, mesh.instanceColor, ...Object.values(mesh.geometry.attributes)
    .filter((a) => (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute)] as Array<THREE.InstancedBufferAttribute | null>
  for (const a of perCopy) {
    if (!a) continue
    const n = a.itemSize
    kept.forEach((i, k) => { if (i !== k) a.array.copyWithin(k * n, i * n, (i + 1) * n) })
    a.needsUpdate = true
  }
  mesh.count = kept.length
  mesh.computeBoundingSphere()
}
