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

interface Part { mesh: THREE.Mesh; distM: number; triangles: number; shapes: ReturnType<typeof squareShapes> }

export interface ShrunkLayer {
  triangles: number
  /** How far from the site it reaches now, metres; null when only its far trees are plainer. */
  radiusM: number | null
}

const trianglesOf = (g: THREE.BufferGeometry): number => (g.index?.count ?? g.getAttribute('position')?.count ?? 0) / 3
const copies = (m: THREE.Mesh): number => (m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1

/**
 * Bring a built layer, not yet in the scene, under `room` triangles, in place.
 * `site` is where the anchor is, in the layer's own space; `metre` how long one is
 * there. Null, and nothing touched, when it cannot be done decently.
 */
export function shrinkLayer(
  objects: ReadonlyArray<THREE.Object3D>, room: number, site: { x: number; y: number }, metre: number,
): ShrunkLayer | null {
  const parts: Part[] = []
  let fixed = 0
  const at = new THREE.Vector3()
  for (const root of objects) {
    root.updateMatrixWorld(true)
    root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || !mesh.geometry) return
      const n = trianglesOf(mesh.geometry) * copies(mesh)
      const sphere = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).boundingSphere : mesh.geometry.boundingSphere
      if (!sphere || !(mesh.parent?.userData.packed || mesh.parent?.userData.squares)) { fixed += n; return }
      at.copy(sphere.center).applyMatrix4(mesh.matrixWorld)
      parts.push({ mesh, distM: Math.hypot(at.x - site.x, at.y - site.y) / metre, triangles: n, shapes: squareShapes(mesh) })
    })
  }
  if (parts.length < 2 || fixed > room) return null
  parts.sort((a, b) => a.distM - b.distM)

  let total = fixed + parts.reduce((n, p) => n + p.triangles, 0)
  const plainer: Part[] = []
  for (let i = parts.length - 1; i >= 0 && total > room; i--) {
    const p = parts[i]
    if (!p.shapes || p.shapes.length < 2 || p.distM < LEAST_RADIUS_M) continue
    const n = trianglesOf(p.shapes[1].geometry) * copies(p.mesh)
    total += n - p.triangles
    p.triangles = n
    plainer.push(p)
  }

  // A crown and its trunk are in different meshes at the same place: they go together.
  let keep = parts.length
  while (keep > 0 && total > room) {
    const edge = parts[keep - 1].distM - 2
    while (keep > 0 && parts[keep - 1].distM >= edge) total -= parts[--keep].triangles
  }
  const radiusM = keep < parts.length ? (keep > 0 ? parts[keep - 1].distM : 0) : null
  if (radiusM !== null && radiusM < LEAST_RADIUS_M) return null

  for (const p of plainer) { p.shapes!.shift(); p.mesh.geometry = p.shapes![0].geometry }
  for (const p of parts.slice(keep)) {
    p.mesh.parent?.remove(p.mesh)
    // Its material is shared with the squares that stay.
    p.mesh.geometry.dispose()
    if ((p.mesh as THREE.InstancedMesh).isInstancedMesh) (p.mesh as THREE.InstancedMesh).dispose()
  }
  return { triangles: total, radiusM }
}
