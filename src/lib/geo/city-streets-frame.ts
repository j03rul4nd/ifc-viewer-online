// ─── city-streets-frame ───────────────────────────────────────────────────────
// Between a data tile's units, metres around a cell, and the scene's normalized
// plane. All three are linear in each other (web mercator).

import { groundSamplesZ, type GroundSamples } from './ground-samples'
import type { Pt } from './city-cells'

export interface StreetFrame {
  toM(p: Pt): Pt
  metresPerTileUnit: number
  /** Normalized position of the cell's centre, and metres → normalized. */
  origin: { x: number; y: number }
  mToN: number
  under: GroundSamples | null
}

/** The frame of the square centred on `centre` (tile units) of a data tile. */
export function streetFrame(
  tile: { z: number; x: number; y: number }, extent: number, centre: Pt, anchorLat: number, under: GroundSamples | null,
): StreetFrame {
  const n = 2 ** tile.z
  const mToN = 1 / (40_075_016.686 * Math.cos((anchorLat * Math.PI) / 180))
  const k = 1 / (n * extent * mToN)
  return {
    toM: (p) => ({ x: (p.x - centre.x) * k, y: (centre.y - p.y) * k }),
    metresPerTileUnit: k, mToN, under,
    origin: { x: (tile.x + centre.x / extent) / n - 0.5, y: 0.5 - (tile.y + centre.y / extent) / n },
  }
}

/** Ground under a point of the cell, scene metres over the datum. */
export function cellGroundZ(f: StreetFrame, p: Pt): number {
  return f.under ? groundSamplesZ(f.under, f.origin.x + p.x * f.mToN, f.origin.y + p.y * f.mToN) / f.mToN : 0
}
