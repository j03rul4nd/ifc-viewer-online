import { describe, expect, it } from 'vitest'
import { paintRoad, type Owns, type PaintRoad } from './road-paint'

const end = { junction: false, back: 0 }
/** A straight one-way street along x, `lanes` × `lane` metres wide. */
const street = (lanes: number, lane: number, busLanes: number[]): PaintRoad => ({
  centre: [{ x: 0, y: 0 }, { x: 100, y: 0 }], halfWidths: [(lanes * lane) / 2, (lanes * lane) / 2],
  lanes, oneway: true, reverse: false, centreLine: false, edgeLines: false, start: end, end, drivesLeft: false, busLanes,
})
/** The letters: every quad that is neither as long as a line nor part of an arrow. */
const word = (road: PaintRoad, owns: Owns = () => true) => {
  const plain = paintRoad({ ...road, busLanes: [] }, owns), key = (q: unknown): string => JSON.stringify(q)
  const others = new Set(plain.map(key))
  return paintRoad(road, owns).filter((q) => !others.has(key(q)) && Math.max(...q.quad.map((p) => p.x)) - Math.min(...q.quad.map((p) => p.x)) < 2.7)
    .filter((q) => Math.max(...q.quad.map((p) => p.y)) - Math.min(...q.quad.map((p) => p.y)) < 1)
}

describe('the word on a bus lane', () => {
  it.each([2.4, 3, 3.6])('stays inside its lane of %s m, clear of the lines', (lane) => {
    for (const at of [1, 2]) {
      const ys = word(street(3, lane, [at])).flatMap((q) => q.quad.map((p) => p.y))
        .filter((y) => Math.abs(y - (1 - at) * lane) < lane * 0.45)
      expect(ys.length).toBeGreaterThan(20)
      const mid = (1 - at) * lane
      expect(Math.max(...ys) - mid).toBeLessThan(lane * 0.36)
      expect(mid - Math.min(...ys)).toBeLessThan(lane * 0.36)
    }
  })
  it('is left out where a kerb would cut it', () => {
    const road = street(3, 3, [2]), whole = word(road).length
    // The pavement comes 1 m into the lane.
    const cut = word(road, (_x, y) => y > -3.5).length
    expect(whole).toBeGreaterThan(10)
    expect(cut).toBeLessThan(5)
  })
})
