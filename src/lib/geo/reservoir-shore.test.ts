import { describe, expect, it } from 'vitest'
import { BAND_WIDEST_M, bandAlong, type P } from './reservoir-shore'

const lake: P[] = Array.from({ length: 40 }, (_, i) => ({ x: 200 * Math.cos((i / 20) * Math.PI), y: 200 * Math.sin((i / 20) * Math.PI) }))

describe('the bare band round a reservoir', () => {
  /** Steep on the east bank, flat on the west one. */
  const ground = (x: number, y: number): number => 100 + Math.max(0, Math.hypot(x, y) - 200) * (x > 0 ? 1 : 0.1)
  it('is broad on a flat bank and thin on a steep one, on the land side whichever way it was drawn', () => {
    for (const ring of [lake, [...lake].reverse()]) {
      const [run] = bandAlong(ring, false, 100, ground, () => true)
      const at = (x: number): { wideM: number; n: P } => run.reduce((a, b) => (Math.abs(b.p.x - x) < Math.abs(a.p.x - x) ? b : a))
      expect(at(200).n.x).toBeGreaterThan(0.9)
      expect(at(200).wideM).toBeLessThan(7); expect(at(-200).wideM).toBeCloseTo(BAND_WIDEST_M, 0)
    }
  })
  it('breaks where a dam stands, and looks inwards on an island', () => {
    expect(bandAlong(lake, false, 100, ground, (x) => x < 190).length).toBeGreaterThanOrEqual(1)
    expect(bandAlong(lake, false, 100, ground, (x) => x < 190).flat().every((q) => q.p.x < 200)).toBe(true)
    expect(bandAlong(lake, true, 100, ground, () => true)[0][0].n.x).toBeLessThan(0)
  })
})
