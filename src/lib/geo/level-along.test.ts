import { describe, it, expect } from 'vitest'
import { levelAlongFn, levelAlongScan, type LinePoint } from './level-along'

/** A deterministic pseudo-random sequence, so a failure reproduces. */
function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
}

/** A meandering river: a random walk with a drift, levels falling along it. */
function river(n: number, seed: number): { line: LinePoint[]; levels: number[] } {
  const r = rng(seed)
  const line: LinePoint[] = [{ nx: 0.5, ny: 0.5 }]
  const levels = [900]
  let h = 0
  for (let i = 1; i < n; i++) {
    h += (r() - 0.5) * 0.6
    const p = line[i - 1]
    line.push({ nx: p.nx + Math.cos(h) * 1e-6, ny: p.ny + Math.sin(h) * 1e-6 })
    levels.push(levels[i - 1] - r() * 0.2)
  }
  return { line, levels }
}

describe('levelAlongFn', () => {
  it('answers exactly what the linear scan answers, near and far from the line', () => {
    for (const [n, seed] of [[40, 1], [500, 2], [3000, 3]] as const) {
      const { line, levels } = river(n, seed)
      const fn = levelAlongFn(line, levels)
      const r = rng(seed + 100)
      for (let k = 0; k < 2000; k++) {
        // Mostly on the water (vertices of the ribbon), some well outside the box.
        const base = line[Math.floor(r() * n)]
        const spread = k % 10 === 0 ? 5e-4 : 2e-6
        const x = base.nx + (r() - 0.5) * spread
        const y = base.ny + (r() - 0.5) * spread
        expect(fn(x, y)).toBe(levelAlongScan(line, levels, x, y))
      }
    }
  })

  it('keeps the first segment on a tie, like the scan', () => {
    // A line that doubles back on itself: every point is equidistant from two segments.
    const line: LinePoint[] = []
    const levels: number[] = []
    for (let i = 0; i <= 40; i++) { line.push({ nx: i, ny: 0 }); levels.push(100 - i) }
    for (let i = 40; i >= 0; i--) { line.push({ nx: i, ny: 0 }); levels.push(50 - i) }
    const fn = levelAlongFn(line, levels)
    for (const [x, y] of [[3.5, 1], [20, -2], [39.9, 0.5], [-5, 3], [80, 0]]) {
      expect(fn(x, y)).toBe(levelAlongScan(line, levels, x, y))
    }
  })

  it('is fast on a long river (no main-thread stall)', () => {
    const { line, levels } = river(5000, 7)
    const fn = levelAlongFn(line, levels)
    const t = performance.now()
    let s = 0
    for (let k = 0; k < 20000; k++) { const p = line[k % 5000]; s += fn(p.nx + 1e-7, p.ny) }
    expect(Number.isFinite(s)).toBe(true)
    // The scan would be 20 000 × 5 000 = 1e8 segment tests.
    expect(performance.now() - t).toBeLessThan(1000)
  })

  it('falls back to the scan for short lines and odd input', () => {
    const line = [{ nx: 0, ny: 0 }, { nx: 1, ny: 0 }]
    expect(levelAlongFn(line, [3, 5])(0.5, 1)).toBe(4)
    const { line: l2, levels } = river(100, 9)
    expect(levelAlongFn(l2, levels)(NaN, 0)).toBe(levelAlongScan(l2, levels, NaN, 0))
  })
})
