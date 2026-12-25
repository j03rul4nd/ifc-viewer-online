import { describe, it, expect } from 'vitest'
import { mendBanks } from './bank-mend'

// 41 × 41 vertices, 10 m apart. The mapped river takes the columns left of `shore(j)`.
const V = 41
const field = (f: (i: number, j: number) => number): Float32Array => Float32Array.from({ length: V * V }, (_, k) => f(k % V, Math.floor(k / V)))
const run = (heights: Float32Array, shore: (j: number) => number, lowAt: (i: number, j: number) => boolean = () => false) =>
  mendBanks({ heights, verts: V, spacingM: 10, levelAt: (k) => (k % V < shore(Math.floor(k / V)) ? 100 : null), lowAt: (k) => lowAt(k % V, Math.floor(k / V)) })

describe('mendBanks', () => {
  // The elevation's river ends one to three cells inland of the mapped one, and not evenly.
  const its = (j: number): number => 11 + (j % 3)
  const quay = field((i, j) => (i < its(j) ? 100 : i === its(j) ? 103 + (j % 2) * 3 : 109))

  it('gives a quay the height of the ground behind it, without teeth', () => {
    const out = run(quay, () => 10)!
    for (let j = 3; j < V - 3; j++) for (let i = 10; i < 20; i++) expect(Math.abs(out[j * V + i] - 109)).toBeLessThan(0.6)
  })

  it('knows the river by its own measured height, over the level it is drawn at', () => {
    const out = run(quay.map((h) => h + 2), () => 10)!
    for (let j = 3; j < V - 3; j++) expect(Math.abs(out[j * V + 10] - 111)).toBeLessThan(0.6)
  })

  it('does not touch the water, nor the ground away from it', () => {
    const out = run(quay, () => 10)!
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) if (i < 10 || i > 15) expect(out[j * V + i]).toBe(quay[j * V + i])
  })

  it('leaves a bank that comes down by itself, and flat land at the level of the water', () => {
    expect(run(field((i) => 100 + Math.max(0, i - 11) * 0.8), () => 10)).toBeNull()
    expect(run(field(() => 100.2), () => 10)).toBeNull()
  })

  it('leaves what is low by nature: a beach under its promenade', () => {
    expect(run(field((i) => (i < 14 ? 100.2 : 106)), () => 10, (i) => i < 15)).toBeNull()
  })

  it('holds a paved promenade over a river that is nearly level with it', () => {
    const flat = field((i) => (i < 13 ? 100.1 : 101.6)), out = mendBanks({ heights: flat, verts: V, spacingM: 10, levelAt: (k) => (k % V < 10 ? 100 : null), lowAt: () => false, pavedAt: (k) => k % V < 12 })!
    expect(out[20 * V + 10]).toBeCloseTo(101.5, 1)
    expect(out[20 * V + 12]).toBeCloseTo(100.1, 1)
    // The stone's edge lies between this vertex and the first of the river: both are level.
    expect(out[20 * V + 9]).toBeCloseTo(101.5, 1)
    expect(out[20 * V + 5]).toBeCloseTo(100.1, 1)
  })

  it('has nothing to do without water', () => {
    expect(mendBanks({ heights: quay, verts: V, spacingM: 10, levelAt: () => null, lowAt: () => false })).toBeNull()
  })
})
