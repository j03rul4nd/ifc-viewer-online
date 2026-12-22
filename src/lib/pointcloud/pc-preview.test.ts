import { describe, expect, it } from 'vitest'
import { PreviewSampler, previewStride, nextPreviewAt, PREVIEW_CHUNK_ID, PREVIEW_FIRST_MS, PREVIEW_UNTIL_FRACTION } from './pc-preview'

const ALL = { color: true, intensity: true, classification: true }

describe('previewStride', () => {
  it('keeps everything for small files and caps big ones', () => {
    expect(previewStride(null)).toBe(1)
    expect(previewStride(1000, 300_000)).toBe(1)
    expect(previewStride(20_000_000, 300_000)).toBe(67)
    expect(Math.ceil(20_000_000 / previewStride(20_000_000, 300_000))).toBeLessThanOrEqual(300_000)
  })
  it('doubles the gap between snapshots', () => {
    expect(nextPreviewAt(0, 0)).toBe(PREVIEW_FIRST_MS)
    expect(nextPreviewAt(0, 1)).toBe(PREVIEW_FIRST_MS * 2)
    expect(nextPreviewAt(0, 3)).toBe(PREVIEW_FIRST_MS * 8)
  })
})

describe('PreviewSampler', () => {
  it('samples 1-in-N and builds a chunk centred on its own bounds', () => {
    const s = new PreviewSampler(100, { x: 10, y: 0, z: 0 }, ALL, 0, 10)
    for (let i = 0; i < 100; i++) s.push(10 + i, 0, 0, i, i, i, 7, 2)
    expect(s.count).toBe(10)
    const c = s.snapshot()!
    expect(c.id).toBe(PREVIEW_CHUNK_ID)
    expect(c.count).toBe(10)
    // points 10, 20, ... 100 → centre 55 → origin relative to frame = 45
    expect(c.origin.x).toBeCloseTo(45)
    expect(c.positions[0]).toBeCloseTo(-45)
    expect(c.radius).toBeCloseTo(45)
    expect(c.colors![3]).toBe(10)
    expect(c.classification![0]).toBe(2)
  })
  it('leaves absent channels null', () => {
    const s = new PreviewSampler(null, { x: 0, y: 0, z: 0 }, { color: false, intensity: false, classification: false }, 0, 4)
    s.push(1, 2, 3, 0, 0, 0, 0, 0)
    const c = s.snapshot()!
    expect(c.colors).toBeNull(); expect(c.intensity).toBeNull(); expect(c.classification).toBeNull()
  })
  it('is due on the doubling clock, never empty, and stops past the cut-off', () => {
    const s = new PreviewSampler(null, { x: 0, y: 0, z: 0 }, ALL, 0, 4)
    expect(s.due(PREVIEW_FIRST_MS, 0.1)).toBe(false)   // nothing sampled yet
    s.push(1, 1, 1, 0, 0, 0, 0, 0)
    expect(s.due(PREVIEW_FIRST_MS - 1, 0.1)).toBe(false)
    expect(s.due(PREVIEW_FIRST_MS, 0.1)).toBe(true)
    s.snapshot()
    expect(s.due(PREVIEW_FIRST_MS + 1, 0.1)).toBe(false)
    expect(s.due(PREVIEW_FIRST_MS * 2, 0.1)).toBe(true)
    expect(s.due(1e9, PREVIEW_UNTIL_FRACTION)).toBe(false)
    expect(s.finished).toBe(true)
  })
  it('skips non-finite points and never exceeds its cap', () => {
    const s = new PreviewSampler(null, { x: 0, y: 0, z: 0 }, ALL, 0, 3)
    s.push(Number.NaN, 0, 0, 0, 0, 0, 0, 0)
    for (let i = 0; i < 10; i++) s.push(i, 0, 0, 0, 0, 0, 0, 0)
    expect(s.count).toBe(3)
  })
})
