import { describe, expect, it } from 'vitest'
import { courtLines, rectOfRing } from './court-lines'

/** A rectangle turned by `a` radians about somewhere that is not the origin. */
const rect = (long: number, wide: number, a = 0.4): Array<{ x: number; y: number }> =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => {
    const x = (s * long) / 2, y = (t * wide) / 2
    return { x: 310 + x * Math.cos(a) - y * Math.sin(a), y: -80 + x * Math.sin(a) + y * Math.cos(a) }
  })

describe('court lines', () => {
  it('finds the rectangle whatever way it lies', () => {
    for (const a of [0, 0.4, 1.5, 2.9]) {
      const r = rectOfRing(rect(28, 15, a))!
      expect(r.long).toBeCloseTo(28, 6)
      expect(r.wide).toBeCloseTo(15, 6)
      expect(r.share).toBeCloseTo(1, 6)
      expect(r.c.x).toBeCloseTo(310, 6)
    }
  })
  it('draws a court where the outline has its size, and nothing where it has not', () => {
    expect(courtLines('basketball', rect(28, 15)).length).toBeGreaterThan(20)
    expect(courtLines('tennis', rect(36, 18)).length).toBeGreaterThan(8)
    expect(courtLines('soccer', rect(100, 62)).length).toBeGreaterThan(20)
    expect(courtLines('basketball', rect(45, 30))).toEqual([])
    expect(courtLines('soccer', rect(40, 20))).toEqual([])
    expect(courtLines('petanque', rect(28, 15))).toEqual([])
    expect(courtLines(undefined, rect(28, 15))).toEqual([])
    // An L is no court, whatever box it fits.
    expect(courtLines('basketball', [{ x: 0, y: 0 }, { x: 28, y: 0 }, { x: 28, y: 7 }, { x: 12, y: 7 }, { x: 12, y: 15 }, { x: 0, y: 15 }])).toEqual([])
  })
  it('keeps every line on the court', () => {
    for (const [sport, l, w] of [['basketball', 28, 15], ['tennis', 24, 11.2], ['handball', 40, 20], ['padel', 20, 10], ['volleyball', 18, 9], ['soccer', 100, 62]] as const) {
      const lines = courtLines(sport, rect(l, w, 0)).flat()
      expect(lines.length, sport).toBeGreaterThan(20)
      for (const p of lines) {
        expect(Math.abs(p.x - 310), sport).toBeLessThan(l / 2 + 0.06)
        expect(Math.abs(p.y + 80), sport).toBeLessThan(w / 2 + 0.06)
      }
    }
  })
})
