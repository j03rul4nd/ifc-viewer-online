import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { blendWithFill, cleanFill, coverageInDisc, restoreKept } from './patch-merge'
import { despeckleHeightGrid, clampHeightGrid } from '../height-grid-clamp'
import { lowerEnvelope } from '../lower-envelope'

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

  it('real Montserrat 5 m cliffs: no seam step beyond the true terrain step + 5 m', () => {
    // 100×100 cells of IGN MDT05 (EPSG:25830, decimetres) from the steepest
    // 500 m of the Montserrat test file — the relief where a constant shift
    // left 10–15 m steps.
    const raw = new Int16Array(new Uint8Array(readFileSync(resolve(__dirname, '__fixtures__', 'montserrat-5m-100x100.i16'))).buffer)
    const N = 100
    const truth = Float32Array.from(raw, (v) => v / 10)
    // "Terrarium": the same ground at 30 m (6×6 block mean), 4 m low and
    // tilting away by up to 6 m — two DEMs that disagree locally.
    const fill = new Float32Array(N * N)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const bx = Math.floor(x / 6) * 6, by = Math.floor(y / 6) * 6
      let s = 0, c = 0
      for (let j = by; j < Math.min(N, by + 6); j++) for (let i = bx; i < Math.min(N, bx + 6); i++) { s += truth[j * N + i]; c++ }
      fill[y * N + x] = s / c - 4 + 0.06 * x
    }
    // The user DEM covers the middle 50×50 only.
    const g = new Float32Array(N * N).fill(NaN)
    for (let y = 25; y < 75; y++) for (let x = 25; x < 75; x++) g[y * N + x] = truth[y * N + x]
    blendWithFill(g, fill, N, 50) // 250 m at 5 m cells
    let excess = 0
    for (let y = 0; y < N; y++) for (let x = 1; x < N; x++) {
      const a = Math.abs(g[y * N + x] - g[y * N + x - 1])
      const b = Math.max(Math.abs(truth[y * N + x] - truth[y * N + x - 1]), Math.abs(fill[y * N + x] - fill[y * N + x - 1]))
      excess = Math.max(excess, a - b)
    }
    for (let y = 1; y < N; y++) for (let x = 0; x < N; x++) {
      const a = Math.abs(g[y * N + x] - g[(y - 1) * N + x])
      const b = Math.max(Math.abs(truth[y * N + x] - truth[(y - 1) * N + x]), Math.abs(fill[y * N + x] - fill[(y - 1) * N + x]))
      excess = Math.max(excess, a - b)
    }
    expect(excess).toBeLessThan(5)
    // The source is untouched away from the seam.
    expect(g[50 * N + 50]).toBe(truth[50 * N + 50])
  })

  it('a DTM-sourced cell equals its source sample: only the fill is cleaned (no envelope on the source)', () => {
    const raw = new Int16Array(new Uint8Array(readFileSync(resolve(__dirname, '__fixtures__', 'montserrat-5m-100x100.i16'))).buffer)
    const N = 100
    const truth = Float32Array.from(raw, (v) => v / 10)
    const g = new Float32Array(N * N).fill(NaN)
    for (let y = 25; y < 75; y++) for (let x = 25; x < 75; x++) g[y * N + x] = truth[y * N + x]
    const fill = Float32Array.from(truth, (v) => v - 3)
    cleanFill(fill, N, 5)
    blendWithFill(g, fill, N, 20)
    // The worker saves the merged grid and restores it after its whole-grid
    // clean-up; emulate that clean-up eroding everything.
    const keep = Float32Array.from(g)
    despeckleHeightGrid(g, N, N)
    clampHeightGrid(g)
    const env = lowerEnvelope(g, N, N, 5)
    expect(env.maxDropM).toBeGreaterThan(1) // the envelope would erode these cliffs
    restoreKept(g, keep)
    // Interior source cells (beyond the band/4 seam) are the survey's own values.
    for (let y = 31; y < 69; y++) for (let x = 31; x < 69; x++) expect(g[y * N + x]).toBe(truth[y * N + x])
  })
})
