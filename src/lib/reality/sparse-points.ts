// ─── Sparse SfM points with their colours ────────────────────────────────────
// Points are shuffled once (deterministic) so revealing a prefix reads as the
// cloud filling in everywhere at once — the "sparse → dense" feel.

import * as THREE from 'three'
import type { SparsePointCloud } from './types'

export interface SparsePointsOptions {
  /** World units (sizeAttenuation on). */
  size?: number
}

export function shuffledOrder(n: number, seed = 1): Uint32Array {
  const idx = new Uint32Array(n)
  for (let i = 0; i < n; i++) idx[i] = i
  let s = seed >>> 0 || 1
  for (let i = n - 1; i > 0; i--) {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0
    const j = s % (i + 1)
    const t = idx[i]; idx[i] = idx[j]; idx[j] = t
  }
  return idx
}

/** COLMAP colours are sRGB bytes; three wants linear vertex colours (else they wash out grey). */
export const SRGB_TO_LINEAR: Float32Array = (() => {
  const t = new Float32Array(256)
  for (let i = 0; i < 256; i++) { const c = i / 255; t[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return t
})()

/**
 * A sparse SfM cloud has a few thousand points; a dense COLMAP cloud (a whole
 * church) has hundreds of thousands, and at the sparse size they merge into
 * large overlapping dots (a 38k-point church read as confetti). Point spacing on a surface falls with sqrt(count),
 * so the sprite shrinks with it, down to a floor that still reads.
 */
export const SPARSE_REF_POINTS = 8_000
export function densityPointScale(count: number): number {
  if (!(count > SPARSE_REF_POINTS)) return 1
  return Math.max(0.3, Math.sqrt(SPARSE_REF_POINTS / count))
}

export class SparsePoints {
  readonly object: THREE.Points
  private readonly mat: THREE.PointsMaterial
  private readonly baseSize: number
  readonly count: number

  constructor(cloud: SparsePointCloud, opts: SparsePointsOptions = {}) {
    const n = cloud.positions.length / 3
    this.count = n
    const order = shuffledOrder(n)
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3)
    for (let k = 0; k < n; k++) {
      const i = order[k]
      for (let c = 0; c < 3; c++) { pos[k * 3 + c] = cloud.positions[i * 3 + c]; col[k * 3 + c] = SRGB_TO_LINEAR[cloud.colors[i * 3 + c]] }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const ca = new THREE.BufferAttribute(col, 3)
    g.setAttribute('color', ca)
    g.computeBoundingBox(); g.computeBoundingSphere()
    this.baseSize = opts.size ?? 0.02
    this.mat = new THREE.PointsMaterial({ size: this.baseSize, vertexColors: true, sizeAttenuation: true })
    this.object = new THREE.Points(g, this.mat)
    this.object.name = 'reality-sparse-points'
  }

  setSize(size: number): void { this.mat.size = size }

  /** 0..1: fraction of points drawn; points also grow from 60 % to full size. */
  setReveal(t: number): void {
    const k = Math.max(0, Math.min(1, t))
    this.object.geometry.setDrawRange(0, Math.round(k * this.count))
    this.mat.size = this.baseSize * (0.6 + 0.4 * k)
  }

  dispose(): void {
    this.object.geometry.dispose(); this.mat.dispose(); this.object.removeFromParent()
  }
}
