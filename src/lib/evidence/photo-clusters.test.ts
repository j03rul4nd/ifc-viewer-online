import { describe, expect, it } from 'vitest'
import { boundsOfDots, clustersOf, GAP_PX, NEAREST, opensAt, type Dot } from './photo-clusters'

const dot = (id: string, lat: number, lon: number, at: string | null = '2026-03-02T10:00:00'): Dot => ({ id, lat, lon, at })
/** Always the same ones. */
const many = (n: number): Dot[] => { let s = 7; const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647; return Array.from({ length: n }, (_, i) => dot(`p${i}`, 41.38 + (r() - 0.5) * 0.4, 2.17 + (r() - 0.5) * 0.4, `2026-03-${String(1 + (i % 28)).padStart(2, '0')}`)) }

describe('photos on the map', () => {
  it('joins what falls together and shows the newest on its face', () => {
    const t = clustersOf([dot('old', 41.4, 2.17, '2026-01-01'), dot('new', 41.40001, 2.17001, '2026-02-01'), dot('far', 40.4, -3.7)])
    const l = t.at(10)
    expect(l.map((c) => c.ids.length).sort()).toEqual([1, 2])
    expect(t.of('old', 10)!.cover).toBe('new')
    expect(t.at(1)).toHaveLength(1)
  })
  it('loses none and repeats none at any zoom', () => {
    const dots = many(600), t = clustersOf(dots)
    for (let z = 1; z <= NEAREST; z++) { const ids = t.at(z).flatMap((c) => c.ids); expect(ids).toHaveLength(600); expect(new Set(ids).size).toBe(600) }
  })
  it('leaves no two pictures one on top of the other', () => {
    const t = clustersOf(many(300))
    for (const z of [9, 12, 15]) {
      const l = t.at(z), px = 256 * 2 ** z
      for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) expect(Math.max(Math.abs(l[i].x - l[j].x), Math.abs(l[i].y - l[j].y)) * px).toBeGreaterThanOrEqual(GAP_PX - 1e-6)
    }
  })
  it('opens a group into parts of itself', () => {
    const t = clustersOf(many(300))
    for (let z = 5; z < NEAREST; z++) for (const c of t.at(z + 1)) { const up = t.of(c.cover, z)!; expect(c.ids.every((id) => up.ids.includes(id))).toBe(true) }
  })
  it('says when a group opens, and when it never does', () => {
    const apart = clustersOf([dot('a', 41.4, 2.17), dot('b', 41.401, 2.17)]), same = clustersOf([dot('a', 41.4, 2.17), dot('b', 41.4, 2.17)])
    const z = opensAt(apart, apart.at(8)[0], 8)!
    expect(apart.at(z)).toHaveLength(2); expect(apart.at(z - 1)).toHaveLength(1)
    expect(opensAt(same, same.at(8)[0], 8)).toBeNull()
  })
  it('leaves out a place that is not one', () => {
    expect(clustersOf([dot('a', NaN, 2), dot('b', 91, 2), dot('c', 10, 2)]).at(3).map((c) => c.cover)).toEqual(['c'])
    expect(clustersOf([]).at(3)).toEqual([])
    expect(boundsOfDots([])).toBeNull()
  })
  it('deals out five thousand photos in the time of a blink', () => {
    const t = clustersOf(many(5000)), from = performance.now()
    for (let z = NEAREST; z >= 1; z--) t.at(z)
    expect(performance.now() - from).toBeLessThan(1500)
  })
})
