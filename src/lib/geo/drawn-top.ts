// ─── drawn-top ────────────────────────────────────────────────────────────────
// How high the street is DRAWN at a point: relief, plus whatever is laid on it.
//
// Paving is triangles metres long over a relief that bends between their
// corners, so it runs up to 20 cm off "ground plus paving". An opening edged by
// that sum leaves the paving hanging over it, or a slit beside it. So the edge
// asks the surfaces themselves, near the opening only.
//
// Reads geometry, touches nothing.

import * as THREE from 'three'
import type { Steps } from './sliced'

/** Laid on the ground: everything else over it is furniture, or a deck. */
const RISE_M = 0.8
const SINK_M = 0.35
const CELL_M = 1

export interface PlanBox { x0: number; x1: number; z0: number; z1: number }

/** Highest surface of the meshes near the ground at a point, null where nothing is laid. */
export function* drawnTopSteps(
  meshes: ReadonlyArray<THREE.Mesh>, boxes: ReadonlyArray<PlanBox>, groundAt: (x: number, z: number) => number,
): Steps<(x: number, z: number) => number | null> {
  const cells = new Map<string, number[]>(), tris: number[] = []
  const box = new THREE.Box3(), inv = new THREE.Matrix4(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  let work = 0
  for (const m of meshes) {
    const p = m.geometry.getAttribute('position') as THREE.BufferAttribute | undefined
    if (!p || !(p.array ?? (p as unknown as THREE.InterleavedBufferAttribute).data?.array)) continue
    m.updateWorldMatrix(true, false)
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox()
    box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld)
    const near = boxes.filter((b) => box.max.x > b.x0 && box.min.x < b.x1 && box.max.z > b.z0 && box.min.z < b.z1)
    if (near.length === 0) continue
    // Asked in the mesh's own frame: most of a district is nowhere near, and is not transformed.
    inv.copy(m.matrixWorld).invert()
    const own = near.map((b) => new THREE.Box3(new THREE.Vector3(b.x0, box.min.y - 1, b.z0), new THREE.Vector3(b.x1, box.max.y + 1, b.z1)).applyMatrix4(inv))
    const ix = m.geometry.index, n = ix ? ix.count : p.count, range = m.geometry.drawRange
    for (let i = range.start; i + 2 < Math.min(n, range.start + range.count); i += 3) {
      if (++work % 60_000 === 0) yield
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2
      const x = [p.getX(a), p.getX(b), p.getX(c)], y = [p.getY(a), p.getY(b), p.getY(c)]
      const lx = Math.min(...x), hx = Math.max(...x), ly = Math.min(...y), hy = Math.max(...y)
      if (!own.some((q) => hx > q.min.x && lx < q.max.x && hy > q.min.y && ly < q.max.y)) continue
      v[0].fromBufferAttribute(p, a).applyMatrix4(m.matrixWorld); v[1].fromBufferAttribute(p, b).applyMatrix4(m.matrixWorld); v[2].fromBufferAttribute(p, c).applyMatrix4(m.matrixWorld)
      const [A, B, C] = v, area = (B.x - A.x) * (C.z - A.z) - (B.z - A.z) * (C.x - A.x)
      if (Math.abs(area) < 1e-5) continue
      const id = tris.length
      tris.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z)
      for (const q of near) {
        const i0 = Math.floor(Math.max(q.x0, Math.min(A.x, B.x, C.x)) / CELL_M), i1 = Math.floor(Math.min(q.x1, Math.max(A.x, B.x, C.x)) / CELL_M)
        const j0 = Math.floor(Math.max(q.z0, Math.min(A.z, B.z, C.z)) / CELL_M), j1 = Math.floor(Math.min(q.z1, Math.max(A.z, B.z, C.z)) / CELL_M)
        for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) { const key = `${k},${j}`, list = cells.get(key); if (list) list.push(id); else cells.set(key, [id]) }
      }
    }
  }
  return (x, z) => {
    const g = groundAt(x, z)
    let top: number | null = null
    for (const t of cells.get(`${Math.floor(x / CELL_M)},${Math.floor(z / CELL_M)}`) ?? []) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => tris[t + i])
      const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax)
      const a = ((bx - x) * (cz - z) - (bz - z) * (cx - x)) / area, b = ((cx - x) * (az - z) - (cz - z) * (ax - x)) / area, c = 1 - a - b
      if (a < -1e-4 || b < -1e-4 || c < -1e-4) continue
      const y = a * ay + b * by + c * cy
      if (y > g - SINK_M && y < g + RISE_M && (top === null || y > top)) top = y
    }
    return top
  }
}
