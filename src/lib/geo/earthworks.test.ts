import { describe, expect, it } from 'vitest'
import { onMouth, planEarthworks, type EarthWay, type P2 } from './earthworks'

/** A straight way between two points with one level per vertex, on flat ground. */
function way(id: string, points: P2[], elevationM: number[], more: Partial<EarthWay> = {}): EarthWay {
  const stationM = [0]
  for (let i = 1; i < points.length; i++) stationM.push(stationM[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y))
  return { id, points, elevationM, stationM, groundM: points.map(() => 0), halfWidthM: 2.25, functional: 'railway',
    structure: 'ground', sunk: elevationM.some((e) => e < 0), drawn: true, ...more }
}
const area = (r: ReadonlyArray<P2>): number => Math.abs(r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a.x * b.y - b.x * a.y }, 0)) / 2
const inside = (x: number, y: number, r: ReadonlyArray<P2>): boolean => {
  let hit = false
  r.forEach((a, i) => { const b = r[(i + 1) % r.length]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) hit = !hit })
  return hit
}

describe('parallel tracks that go under an oblique road', () => {
  // Three tracks 5 m apart, each mapped into its tunnel 4 m further on.
  const ways = [0, 1, 2].flatMap((k) => {
    const x = k * 5, y = k * 4
    return [
      way(`t${k}`, [{ x, y: -120 }, { x, y }], [-3, -7]),
      way(`b${k}`, [{ x, y }, { x, y: y + 60 }], [-7, -7], { structure: 'tunnel' }),
    ]
  })
  const works = planEarthworks(ways, () => 0)

  it('stand in one wall instead of a flight of steps', () => {
    expect(works.portals).toHaveLength(3)
    for (const p of works.portals) {
      expect(Math.abs(p.skew)).toBeCloseTo(0.8, 2)
      for (const q of works.portals) {
        const dx = q.at.x - p.at.x, dy = q.at.y - p.at.y, lat = dy * p.into.x - dx * p.into.y
        expect(dx * p.into.x + dy * p.into.y).toBeCloseTo(lat * p.skew, 5)
      }
    }
  })

  it('open the ground up to that wall and no further', () => {
    const open = (x: number, y: number): boolean => works.cuts.some((r) => inside(x, y, r.outer))
    for (const x of [-2, 0, 2, 4, 6, 8, 10, 12]) {
      expect(open(x, x * 0.8 - 1)).toBe(true)
      expect(open(x, x * 0.8 + 1)).toBe(false)
    }
    const line = works.cuts.flatMap((r) => r.outer).filter((v) => works.portals.some((p) => onMouth(p, v.x, v.y, 0.3)))
    expect(line.length).toBeGreaterThan(0)
  })
})

describe('what stands under a raised platform', () => {
  const street = way('s', [{ x: -50, y: 0 }, { x: 0, y: 0 }, { x: 50, y: 10 }], [0, 0, 0], { functional: 'road', halfWidthM: 5, structure: 'covered' })
  const ring = [{ x: -4, y: -60 }, { x: 4, y: -60 }, { x: 4, y: 60 }, { x: -4, y: 60 }]
  const works = planEarthworks([street], () => 0)

  it('leaves the street free, bend and all', () => {
    const feet = works.footing(ring, 7, 1)
    expect(feet).toHaveLength(2)
    for (const [x, y] of [[-3, 0], [0, 0], [3, 0.6], [0, 4.5], [0, -4.5]]) expect(feet.some((f) => inside(x, y, f))).toBe(false)
    expect(feet.reduce((s, f) => s + area(f), 0)).toBeGreaterThan(8 * 105)
  })

  it('comes down whole where the street is up there with it', () => {
    expect(works.footing(ring, 1.5, 1)).toHaveLength(1)
  })
})
