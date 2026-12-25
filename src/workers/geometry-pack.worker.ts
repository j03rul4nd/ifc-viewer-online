// ─── geometry-pack worker ─────────────────────────────────────────────────────
// Turns a built mesh into packed cells (see lib/geo/geometry-pack).
//
// IN   { id, src, metre, ordered, cells }
// OUT  { id, cells }, or { id } alone when it failed: the caller keeps the mesh.

import { packGeometry, packTransfers, type PackSource } from '../lib/geo/geometry-pack'

export interface PackJob { id: number; src: PackSource; metre: number; ordered: boolean[]; cells: boolean }

self.onmessage = (e: MessageEvent<PackJob>): void => {
  const { id, src, metre, ordered, cells: inCells } = e.data
  try {
    const cells = packGeometry(src, { metre, cells: inCells, ordered: (i) => ordered[i] ?? false })
    self.postMessage({ id, cells }, { transfer: cells ? packTransfers(cells) : [] })
  } catch {
    self.postMessage({ id, cells: null })
  }
}
