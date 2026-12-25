import { describe, expect, it } from 'vitest'
import { Vector2 } from 'three'
import { appendRailDetail, carriagewayTest, trackRuns } from './rail-detail'

const v = (x: number, y: number) => new Vector2(x, y)

describe('a tram track that enters a street', () => {
  const inStreet = carriagewayTest([{ line: [v(50, -40), v(50, 40)], half: 5 }], 40)

  it('is cut at both kerbs and leaves no gap', () => {
    const runs = trackRuns([v(0, 0), v(48, 0), v(100, 0)], inStreet, 2)
    expect(runs.map((r) => r.street)).toEqual([false, true, false])
    for (let i = 1; i < runs.length; i++) expect(runs[i].line[0].distanceTo(runs[i - 1].line[runs[i - 1].line.length - 1])).toBe(0)
    expect(Math.abs(runs[1].line[0].x - 45)).toBeLessThanOrEqual(2)
    expect(runs[2].line[runs[2].line.length - 1].x).toBe(100)
  })

  it('lies flush in the asphalt, facing up, with no sleepers', () => {
    const p: number[] = [], c: number[] = []
    appendRailDetail(p as never, c as never, [v(0, 0), v(20, 0)], 1, () => 0.2, 1.435, true, undefined, false, true)
    expect(p.length).toBe(c.length)
    expect(p.length / 9).toBe(8)
    for (let i = 0; i < p.length; i += 9) {
      expect(p[i + 2]).toBe(0.2)
      expect((p[i + 3] - p[i]) * (p[i + 7] - p[i + 1]) - (p[i + 4] - p[i + 1]) * (p[i + 6] - p[i])).toBeGreaterThan(0)
    }
  })

  it('makes no face nobody can see: undersides, and ends of a length against the next', () => {
    const p: number[] = [], c: number[] = []
    appendRailDetail(p as never, c as never, [v(0, 0), v(5, 0), v(10, 0), v(15, 0)], 1, () => 0)
    let ends = 0
    for (let i = 0; i < p.length; i += 9) {
      const nz = (p[i + 3] - p[i]) * (p[i + 7] - p[i + 1]) - (p[i + 4] - p[i + 1]) * (p[i + 6] - p[i])
      expect(nz).toBeGreaterThan(-1e-9)
      // A face across the rails, at a joint of the line.
      const x = p[i]
      if (p[i + 3] === x && p[i + 6] === x && x % 5 === 0) { ends++; expect(x === 0 || x === 15).toBe(true) }
    }
    // Two rails of three boxes, both ends, two triangles.
    expect(ends).toBe(2 * 3 * 2 * 2)
  })
})
