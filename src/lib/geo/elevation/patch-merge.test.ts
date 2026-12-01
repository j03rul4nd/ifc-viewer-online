import { describe, expect, it } from 'vitest'
import { blendWithFill, coverageInDisc } from './patch-merge'

describe('patch-merge', () => {
  // 100×100 patch; the "user DEM" covers only the central 30×30 (9 %), like a
  // 2 km IGN tile inside a ~2.8 km terrain patch at a finer zoom.
  const W = 100
  const make = () => {
    const g = new Float32Array(W * W).fill(NaN)
    for (let y = 35; y < 65; y++) for (let x = 35; x < 65; x++) g[y * W + x] = 50
    return g
  }

  it('covers the model footprint even when the patch is mostly nodata', () => {
    const g = make()
    expect(coverageInDisc(g, W, { x: 50, y: 50 }, 10)).toBe(1)
    expect(coverageInDisc(g, W, { x: 10, y: 10 }, 5)).toBe(0)
  })

  it('fills the rest from the fill, shifted to meet the source, and blends the seam', () => {
    const g = make()
    const fill = new Float32Array(W * W).fill(40) // Terrarium 10 m lower
    const off = blendWithFill(g, fill, W, 5)
    expect(off).toBeCloseTo(10, 5)
    expect(g.every((v) => !Number.isNaN(v))).toBe(true)
    expect(g[50 * W + 50]).toBe(50) // source kept under the model
    expect(g[5 * W + 5]).toBeCloseTo(50, 5) // fill shifted: no step at the seam
  })
})
