// ─── Model load ───────────────────────────────────────────────────────────────
// What a loaded model holds on the card, read from its tiles. The engine knows,
// but in its workers; the meshes on this side say the same without asking. Their
// arrays are dropped once uploaded, so the sizes come from the counts.

import type * as THREE from 'three'

export interface TileLoad { gpuBytes: number; triangles: number; tiles: number }

/** Of one vertex as the engine sends it: position, packed normal, item id, face id. */
const VERTEX_BYTES = 12 + 3 + 4 + 3

const bytesOf = (a: THREE.BufferAttribute | undefined): number | null =>
  a?.array ? a.array.byteLength : null

export function tileLoad(root: THREE.Object3D): TileLoad {
  const out: TileLoad = { gpuBytes: 0, triangles: 0, tiles: 0 }
  root.traverse((o) => {
    const g = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).geometry : null
    if (!g) return
    out.tiles++
    const index = g.index, position = g.attributes.position as THREE.BufferAttribute | undefined
    const count = position?.count ?? 0
    let held = 0, known = true
    for (const name in g.attributes) {
      const b = bytesOf(g.attributes[name] as THREE.BufferAttribute)
      if (b === null) known = false; else held += b
    }
    out.gpuBytes += known ? held : count * VERTEX_BYTES
    if (!index) { out.triangles += count / 3; return }
    out.gpuBytes += bytesOf(index) ?? index.count * (count > 65_535 ? 4 : 2)
    // Hidden elements stay in the buffer; what is drawn is in the groups.
    out.triangles += (g.groups.length ? g.groups.reduce((n, x) => n + Math.min(x.count, index.count), 0) : index.count) / 3
  })
  return out
}
