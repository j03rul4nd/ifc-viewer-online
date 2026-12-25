import { describe, expect, it } from 'vitest'
import { forestTile } from './forest-tile'

describe('forest tile', () => {
  const px = 128, t = forestTile(px)
  it('is a dense wood with gaps, the same every time', () => {
    let covered = 0
    for (let i = 0; i < px * px; i++) if (t[i * 4] > 0) covered++
    expect(covered / (px * px)).toBeGreaterThan(0.55)
    expect(covered / (px * px)).toBeLessThan(0.95)
    expect(forestTile(px)).toEqual(t)
  })
  it('repeats without a seam: opposite edges differ no more than any two neighbours', () => {
    const step = (a: number, b: number) => { let s = 0; for (let y = 0; y < px; y++) s += Math.abs(t[(y * px + a) * 4] - t[(y * px + b) * 4]); return s / px }
    let inside = 0
    for (let x = 1; x < px; x++) inside = Math.max(inside, step(x - 1, x))
    expect(step(px - 1, 0)).toBeLessThanOrEqual(inside * 1.05)
  })
})
