// ─── street-surface worker ────────────────────────────────────────────────────
// Joins the streets of a district into surfaces (see lib/geo/street-surface).
//
// IN   { id, input: Packed }
// OUT  { id, surfaces: Packed }, or { id } alone when it failed: the caller then
//      does the work itself, and any error shows there.

import { runToEnd } from '../lib/geo/steps'
import { streetSurfaceSteps } from '../lib/geo/street-surface'
import { packSurfaces, unpackInput, type Packed } from '../lib/geo/street-surface-wire'

self.onmessage = (e: MessageEvent<{ id: number; input: Packed }>): void => {
  const { id, input } = e.data
  try {
    const surfaces = runToEnd(packSurfaces(runToEnd(streetSurfaceSteps(runToEnd(unpackInput(input))))))
    self.postMessage({ id, surfaces }, { transfer: [surfaces.data.buffer] })
  } catch {
    self.postMessage({ id })
  }
}
