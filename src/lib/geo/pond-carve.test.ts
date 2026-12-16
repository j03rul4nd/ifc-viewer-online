import { describe, expect, it } from 'vitest'
import { carvePonds, pondLevelM, POND_BED_DEPTH_M, ringTester } from './pond-carve'

const square = [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40, y: 40 }, { x: 0, y: 40 }]

describe('pond carve', () => {
  it('levels the water at the low ground of the shore', () => {
    expect(pondLevelM(square, (x) => 30 + x / 10)).toBe(30)
  })

  it('holds the terrain inside a pond under its water, and leaves the rest alone', () => {
    const carve = carvePonds([square], [30])
    // A bank the DEM smeared across the middle of the pond, 2 m over the water.
    expect(carve(20, 20, 32)).toBe(30 - POND_BED_DEPTH_M)
    // Ground already under the bed stays where it is.
    expect(carve(20, 20, 25)).toBe(25)
    // Outside the pond the measurement is untouched.
    expect(carve(60, 20, 32)).toBe(32)
  })
})

describe('ringTester (T-361b)', () => {
  /** The even-odd scan, as carvePonds used to call it per sample. */
  function scan(x: number, y: number, ring: ReadonlyArray<{ x: number; y: number }>): boolean {
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j]
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside
    }
    return inside
  }
  let s = 12345
  const r = (): number => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }

  it('answers exactly what the scan answers on a long, ragged outline', () => {
    // A star-shaped reservoir with 2 000 vertices and a deep notch.
    const ring = Array.from({ length: 2000 }, (_, i) => {
      const a = (i / 2000) * Math.PI * 2
      const rad = 300 + 120 * Math.sin(a * 17) + 40 * r()
      return { x: Math.cos(a) * rad, y: Math.sin(a) * rad }
    })
    const inside = ringTester(ring)
    for (let k = 0; k < 20000; k++) {
      const x = (r() - 0.5) * 1000, y = (r() - 0.5) * 1000
      expect(inside(x, y)).toBe(scan(x, y, ring))
    }
    // On vertices and on their heights exactly.
    for (const p of ring.slice(0, 200)) expect(inside(p.x, p.y)).toBe(scan(p.x, p.y, ring))
    expect(inside(NaN, 0)).toBe(scan(NaN, 0, ring))
  })

  it('carves the same bed as before, and quickly', () => {
    const ring = Array.from({ length: 3000 }, (_, i) => {
      const a = (i / 3000) * Math.PI * 2
      return { x: Math.cos(a) * 500, y: Math.sin(a) * 200 }
    })
    const carve = carvePonds([ring], [10])
    for (let k = 0; k < 5000; k++) {
      const x = (r() - 0.5) * 1100, y = (r() - 0.5) * 450
      expect(carve(x, y, 20)).toBe(scan(x, y, ring) ? 10 - POND_BED_DEPTH_M : 20)
    }
    // A terrain patch's worth of samples: the scan would be 6e8 edge tests.
    const t = performance.now()
    let n = 0
    for (let k = 0; k < 200000; k++) if (carve((r() - 0.5) * 1100, (r() - 0.5) * 450, 20) < 20) n++
    expect(n).toBeGreaterThan(0)
    expect(performance.now() - t).toBeLessThan(1000)
  })
})
