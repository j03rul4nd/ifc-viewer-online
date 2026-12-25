// ─── ski-relief ───────────────────────────────────────────────────────────────
// The relief of a ski area as a small picture: which way every spot faces, and where
// the woods are. The winter ground reads its light and its rock from it, so a hillside
// is lit the same across the fine relief patch and the coarse map tiles around it
// (their own triangles would show as facets on something as plain as snow).
//
// Pure. Metres, x east, z south. Built in slices: a quarter of a million ground reads.

import type { Steps } from '../geo/steps'
import type { FieldBox } from './piste-field'

export interface SkiRelief {
  w: number; h: number
  /** Normal x, normal z (0..255 = −1..1), wood 0..255; the last is the share of birches, 0..200, or 255 = stones. */
  data: Uint8Array
  /** Ground height per texel, metres, same grid. */
  heights: Float32Array
  minM: number; maxM: number
}

export interface ReliefInput {
  box: FieldBox
  cellM: number
  /** Ground height, metres, in the same unit as x and z; null = unknown. */
  groundAt(x: number, z: number): number | null
  /** Woods: rings in metres. */
  woods?: ReadonlyArray<ReadonlyArray<{ x: number; z: number }>>
  /** Mapped scree and bare rock, drawn by the ground itself. */
  rocks?: ReadonlyArray<ReadonlyArray<{ x: number; z: number }>>
  /** Or a ready answer per point, 0..1. */
  woodAt?: (x: number, z: number) => number
  /** Share of pale broadleaves by place and height, 0..1 (woods-by-region). */
  birchAt?: (x: number, z: number, y: number) => number
}

export function* skiReliefSteps(o: ReliefInput): Steps<SkiRelief> {
  const { box, cellM } = o
  const w = Math.max(4, Math.ceil((box.maxX - box.minX) / cellM)), h = Math.max(4, Math.ceil((box.maxZ - box.minZ) / cellM))
  const cx = (box.maxX - box.minX) / w, cz = (box.maxZ - box.minZ) / h
  const heights = new Float32Array(w * h)
  let minM = Infinity, maxM = -Infinity
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const y = o.groundAt(box.minX + (i + 0.5) * cx, box.minZ + (j + 0.5) * cz) ?? 0
      heights[j * w + i] = y
      if (y < minM) minM = y
      if (y > maxM) maxM = y
    }
    if (j % 3 === 2) yield
  }
  const wood = new Uint8Array(w * h), stone = new Uint8Array(w * h)
  for (const [rings, out] of [[o.woods ?? [], wood], [o.rocks ?? [], stone]] as const) for (const ring of rings) {
    const xs: number[] = []
    let z0 = Infinity, z1 = -Infinity
    for (const p of ring) { z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z) }
    const j0 = Math.max(0, Math.floor((z0 - box.minZ) / cz)), j1 = Math.min(h - 1, Math.ceil((z1 - box.minZ) / cz))
    for (let j = j0; j <= j1; j++) {
      const z = box.minZ + (j + 0.5) * cz
      xs.length = 0
      for (let k = 0, l = ring.length - 1; k < ring.length; l = k++) {
        const a = ring[l], b = ring[k]
        if ((a.z > z) !== (b.z > z)) xs.push(a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x))
      }
      xs.sort((a, b) => a - b)
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((xs[k] - box.minX) / cx - 0.5)), i1 = Math.min(w - 1, Math.floor((xs[k + 1] - box.minX) / cx - 0.5))
        for (let i = i0; i <= i1; i++) out[j * w + i] = 255
      }
    }
    yield
  }
  const data = new Uint8Array(w * h * 4)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const l = heights[j * w + Math.max(0, i - 1)], r = heights[j * w + Math.min(w - 1, i + 1)]
      const u = heights[Math.max(0, j - 1) * w + i], d = heights[Math.min(h - 1, j + 1) * w + i]
      const nx = -(r - l) / (2 * cx), nz = -(d - u) / (2 * cz), len = Math.hypot(nx, 1, nz)
      const k = (j * w + i) * 4
      data[k] = Math.round((nx / len) * 127.5 + 127.5)
      data[k + 1] = Math.round((nz / len) * 127.5 + 127.5)
      data[k + 2] = o.woodAt ? Math.round(255 * o.woodAt(box.minX + (i + 0.5) * cx, box.minZ + (j + 0.5) * cz)) : wood[j * w + i]
      data[k + 3] = stone[j * w + i] ? 255 : o.birchAt ? Math.round(200 * o.birchAt(box.minX + (i + 0.5) * cx, box.minZ + (j + 0.5) * cz, heights[j * w + i])) : 0
    }
    if (j % 24 === 23) yield
  }
  return { w, h, data, heights, minM, maxM }
}

/**
 * Elevation from which the picture shows snow: a little below the lowest lift, so the
 * resort stands in it and the far valley floor may not. A RULE, not a measurement.
 */
export function illustrativeSnowLineM(stationElevationsM: readonly number[]): number {
  if (stationElevationsM.length === 0) return 1500
  const sorted = [...stationElevationsM].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length * 0.05)] - 140
}
