import { describe, expect, it } from 'vitest'
import { SCAN_MODEL_RENDER_ORDER, SCAN_MODEL_SOLID_RENDER_ORDER, scanModelDepthBias, scanModelRenderOrder } from './scan-model'
import { SPARSE_REF_POINTS, densityPointScale } from './sparse-points'
import { LIVING_SIZE_BOOST, LIVING_SIZE_BOOST_DENSE, livingSizeBoostFor } from '../cinematic/living-points'

describe('scan model depth', () => {
  it('a solid model draws before the grid, splat and points (all at 0 / -1)', () => {
    expect(scanModelRenderOrder(true)).toBe(SCAN_MODEL_SOLID_RENDER_ORDER)
    expect(SCAN_MODEL_SOLID_RENDER_ORDER + 1).toBeLessThan(-1)
  })
  it('a see-through model still draws over the scan', () => {
    expect(scanModelRenderOrder(false)).toBe(SCAN_MODEL_RENDER_ORDER)
    expect(SCAN_MODEL_RENDER_ORDER).toBeGreaterThan(0)
  })
  it('bias scales with the model and is clamped', () => {
    expect(scanModelDepthBias(50)).toBeCloseTo(0.6)
    expect(scanModelDepthBias(20)).toBeCloseTo(0.24)
    expect(scanModelDepthBias(0.1)).toBe(0.02)
    expect(scanModelDepthBias(1e6)).toBe(0.6)
    expect(scanModelDepthBias(0)).toBe(0)
    expect(scanModelDepthBias(Number.NaN)).toBe(0)
  })
})

describe('point size by density', () => {
  it('sparse clouds keep their size', () => {
    expect(densityPointScale(500)).toBe(1)
    expect(densityPointScale(SPARSE_REF_POINTS)).toBe(1)
  })
  it('dense clouds shrink with sqrt(count), floored', () => {
    expect(densityPointScale(SPARSE_REF_POINTS * 4)).toBeCloseTo(0.5)
    expect(densityPointScale(1e7)).toBe(0.3)
  })
  it('clip boost tapers for dense clouds', () => {
    expect(livingSizeBoostFor(1000, SPARSE_REF_POINTS)).toBe(LIVING_SIZE_BOOST)
    expect(livingSizeBoostFor(38_000, SPARSE_REF_POINTS)).toBe(LIVING_SIZE_BOOST_DENSE)
    const mid = livingSizeBoostFor(SPARSE_REF_POINTS * 2, SPARSE_REF_POINTS)
    expect(mid).toBeLessThan(LIVING_SIZE_BOOST); expect(mid).toBeGreaterThan(LIVING_SIZE_BOOST_DENSE)
  })
})
