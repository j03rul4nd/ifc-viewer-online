// ─── pc-preview ───────────────────────────────────────────────────────────────
// A thin, early "first look" of a whole-file scan while it is still decoding.
//
// The chunker only emits a chunk once a voxel cell has filled, and survey tiles
// (PNOA, AHN, USGS) are stored in acquisition order, which spreads points evenly
// over the whole tile: every cell fills at the same slow pace, so nothing shows
// for the first quarter of a long decode. A regular 1-in-N sample of what has
// been decoded so far, however, IS already a faithful sketch of the whole site.
//
// The worker keeps that sample and posts it as a single replaceable chunk on a
// doubling clock (1 s, 2 s, 4 s ...) until real chunks have taken over; the main
// thread swaps it in place and removes it when the load completes. Its points
// are a subset of the real ones, so where both are drawn they coincide exactly.

import type { PointAttributesPresent, PointChunk } from './pc-types'

/** The preview chunk's id — one per cloud, replaced in place. */
export const PREVIEW_CHUNK_ID = '__preview__'
/** Points kept in the preview at most. Small enough to upload in one frame. */
export const PREVIEW_MAX_POINTS = 300_000
/** First snapshot after this long decoding; then the gap doubles. */
export const PREVIEW_FIRST_MS = 900
/** Stop previewing once this share of the file is decoded (real chunks own it by then). */
export const PREVIEW_UNTIL_FRACTION = 0.6

/** Keep 1 in `stride` points so the sample never exceeds `max` over the file. */
export function previewStride(declaredCount: number | null, max = PREVIEW_MAX_POINTS): number {
  if (!declaredCount || !Number.isFinite(declaredCount) || declaredCount <= max) return 1
  return Math.ceil(declaredCount / max)
}

/** Next snapshot time given the previous one (doubling gaps, measured from start). */
export function nextPreviewAt(startedAt: number, snapshots: number): number {
  return startedAt + PREVIEW_FIRST_MS * Math.pow(2, snapshots)
}

export class PreviewSampler {
  private readonly stride: number
  private readonly cap: number
  private seen = 0
  private n = 0
  private readonly xyz: Float64Array
  private readonly rgb: Uint8Array
  private readonly inten: Uint8Array
  private readonly cls: Uint8Array
  private snapshots = 0
  private readonly startedAt: number
  /** True once no further snapshot should be posted. */
  finished = false

  constructor(
    declaredCount: number | null,
    private readonly frameOrigin: { x: number; y: number; z: number },
    private readonly attributes: Pick<PointAttributesPresent, 'color' | 'intensity' | 'classification'>,
    now: number,
    cap = PREVIEW_MAX_POINTS,
  ) {
    this.cap = cap
    this.stride = previewStride(declaredCount, cap)
    this.xyz = new Float64Array(cap * 3)
    this.rgb = new Uint8Array(cap * 3)
    this.inten = new Uint8Array(cap)
    this.cls = new Uint8Array(cap)
    this.startedAt = now
  }

  get count(): number { return this.n }

  push(x: number, y: number, z: number, r: number, g: number, b: number, intensity: number, classification: number): void {
    if (this.finished) return
    if (this.seen++ % this.stride !== 0 || this.n >= this.cap) return
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return
    const i = this.n++
    this.xyz[i * 3] = x; this.xyz[i * 3 + 1] = y; this.xyz[i * 3 + 2] = z
    this.rgb[i * 3] = r; this.rgb[i * 3 + 1] = g; this.rgb[i * 3 + 2] = b
    this.inten[i] = intensity; this.cls[i] = classification
  }

  /** Whether a snapshot is due now. Never before there is something to show. */
  due(now: number, fraction: number): boolean {
    if (this.finished) return false
    if (fraction >= PREVIEW_UNTIL_FRACTION) { this.finished = true; return false }
    return this.n > 0 && now >= nextPreviewAt(this.startedAt, this.snapshots)
  }

  /** Build the chunk for what is sampled so far (copies; the sampler keeps going). */
  snapshot(): PointChunk | null {
    const count = this.n
    if (count === 0) return null
    this.snapshots++
    let minX = Infinity, minY = Infinity, minZ = Infinity
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
    const p = this.xyz
    for (let i = 0; i < count; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]
      if (x < minX) minX = x; if (x > maxX) maxX = x
      if (y < minY) minY = y; if (y > maxY) maxY = y
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z
    }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = p[i * 3] - cx
      positions[i * 3 + 1] = p[i * 3 + 1] - cy
      positions[i * 3 + 2] = p[i * 3 + 2] - cz
    }
    const hx = (maxX - minX) / 2, hy = (maxY - minY) / 2, hz = (maxZ - minZ) / 2
    const o = this.frameOrigin
    return {
      id: PREVIEW_CHUNK_ID,
      origin: { x: cx - o.x, y: cy - o.y, z: cz - o.z },
      radius: Math.sqrt(hx * hx + hy * hy + hz * hz) || 1e-3,
      count,
      positions,
      // Absent channels stay null, exactly as the chunker sends them, so the
      // preview shades the same way the real chunks will.
      colors: this.attributes.color ? this.rgb.slice(0, count * 3) : null,
      intensity: this.attributes.intensity ? this.inten.slice(0, count) : null,
      classification: this.attributes.classification ? this.cls.slice(0, count) : null,
      confidence: null,
    }
  }
}
