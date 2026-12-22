import { describe, expect, it, vi } from 'vitest'

vi.mock('@sparkjsdev/spark', () => ({}))
import { robustBounds } from './splat-layer'

describe('robustBounds', () => {
  it('ignores floaters far from the subject', () => {
    const xs: number[] = [], ys: number[] = [], zs: number[] = []
    for (let i = 0; i < 1000; i++) { xs.push(i / 100); ys.push(0); zs.push(-(i / 100)) }
    xs.push(5000); ys.push(5000); zs.push(-5000)   // one stray splat
    const b = robustBounds(xs, ys, zs)!
    expect(b.max[0]).toBeLessThan(11)
    expect(b.min[2]).toBeGreaterThan(-11)
  })
  it('is null for nothing or nothing finite', () => {
    expect(robustBounds([], [], [])).toBeNull()
    expect(robustBounds([NaN], [NaN], [NaN])).toBeNull()
  })
})
