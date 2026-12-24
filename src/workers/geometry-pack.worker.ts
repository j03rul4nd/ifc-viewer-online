// ─── geometry-pack worker ─────────────────────────────────────────────────────
// Turns a built mesh into packed cells (see lib/geo/geometry-pack).
//
// IN   { id, src, metre, ordered }
// OUT  { id, cells }, or { id } alone when it failed: the caller keeps the mesh.

import { packGeometry, packTransfers, type PackSource } from '../lib/geo/geometry-pack'

export interface PackJob { id: number; src: PackSource; metre: number; ordered: boolean[] }

self.onmessage = (e: MessageEvent<PackJob>): void => {
  const { id, src, metre, ordered } = e.data
  try {
    const cells = packGeometry(src, { metre, ordered: (i) => ordered[i] ?? false })
    self.postMessage({ id, cells }, { transfer: cells ? packTransfers(cells) : [] })
  } catch {
    self.postMessage({ id, cells: null })
  }
}
