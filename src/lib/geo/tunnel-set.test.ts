import { describe, expect, it } from 'vitest'
import { ModelParts, modelGroundSteps, type ModelGround } from './model-ground'
import { outOfSight, tunnelSets, viewFor, type SetMember } from './tunnel-set'

type P3 = [number, number, number]
const quad = (a: P3, b: P3, c: P3, d: P3): number[] => [...a, ...b, ...c, ...a, ...c, ...d]
/** A tube of 8 by 7 m along x, its walls and vault, z across. */
const tube = (x0: number, x1: number, z = 0): number[] => [
  ...quad([x0, 0, z - 4], [x1, 0, z - 4], [x1, 7, z - 4], [x0, 7, z - 4]), ...quad([x0, 0, z + 4], [x1, 0, z + 4], [x1, 7, z + 4], [x0, 7, z + 4]),
  ...quad([x0, 7, z - 4], [x1, 7, z - 4], [x1, 7, z + 4], [x0, 7, z + 4]), ...quad([x0, 7.5, z + 4], [x1, 7.5, z + 4], [x1, 7.5, z - 4], [x0, 7.5, z - 4]),
]
const flat = (x0: number, x1: number, y: number, z = 0, half = 3.5): number[] => quad([x0, y, z + half], [x1, y, z + half], [x1, y, z - half], [x0, y, z - half])
const model = (id: string, kind: SetMember['kind'], parts: Array<[string, number[]]>, at = 0): SetMember => {
  const p = new ModelParts()
  for (const [c, t] of parts) p.add(c, t, null, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, at, 0, 0, 1])
  return { id, kind, parts: p }
}
const STRUCTURE = model('structure', 'tunnel', [['IFCWALL', tube(20, 200)]])
const ROAD = model('road', 'tunnel', [['IFCPAVEMENT', flat(0, 200, 0)]])
const fans = (z = 0): Array<[string, number[]]> => [40, 90, 140].map((x) => ['IFCFAN', [...flat(x, x + 3, 5, z, 0.6), ...flat(x, x + 3, 6, z, 0.6)]])
const FANS = model('fans', 'tunnel', fans())
/** Level to x = 20, then a hillside. */
const hill = (x: number): number => Math.max(0, (x - 20) * 0.6 + (x > 20 ? 6 : 0))
const ground = (m: SetMember['parts'], road = true): ModelGround => { for (const it = modelGroundSteps(m, hill, 0, road); ;) { const r = it.next(); if (r.done) return r.value! } }

describe('a tunnel in several files', () => {
  it('is one thing in the ground, whoever comes first', () => {
    for (const list of [[STRUCTURE, ROAD, FANS], [FANS, ROAD, STRUCTURE]]) {
      const sets = tunnelSets(list)
      expect(sets).toHaveLength(1)
      expect([...sets[0].ids].sort()).toEqual(['fans', 'road', 'structure'])
    }
  })
  it('has one tube, one hill over it and one line to drive', () => {
    const g = ground(tunnelSets([ROAD, FANS, STRUCTURE])[0].parts)
    expect(g.boreLines).toHaveLength(1)
    expect(g.hillAt!(60, 0)).toBeGreaterThan(7)
    expect(g.boreRoadAt!(60, 0)).toBeCloseTo(0, 1)
    expect(outOfSight([g])).toBe(false)
  })
  it('leaves the second tube, the toll before it and the house over it to themselves', () => {
    const twin = model('twin', 'tunnel', [['IFCWALL', tube(20, 200, 24)]]), toll = model('toll', 'road', [['IFCPAVEMENT', flat(-90, 0, 0, 0, 12)]])
    const house = model('house', 'building', [['IFCSLAB', flat(60, 70, 1)]])
    expect(tunnelSets([STRUCTURE, twin, toll, house, FANS]).map((s) => s.ids)).toEqual([['structure', 'fans'], ['twin'], ['toll'], ['house']])
  })
  it('reads each file where it lies, whatever its own origin', () => {
    const far = model('road', 'tunnel', [['IFCPAVEMENT', flat(-5000, -4800, 0)]], 5000), s = tunnelSets([STRUCTURE, far])
    expect(s).toHaveLength(1)
    expect(ground(s[0].parts).boreRoadAt!(100, 0)).toBeCloseTo(0, 1)
  })
  it('digs nothing for a file of fans alone, and says that nobody can see it', () => {
    const g = ground(FANS.parts)
    expect(g.rings.filter((r) => r.areaM2 > 1)).toHaveLength(0)
    expect(g.above).toHaveLength(0)
    expect(g.hillAt).toBeUndefined()
    expect(outOfSight([g])).toBe(true)
  })
  it('finds the line through a lining that came without its road', () => {
    const g = ground(STRUCTURE.parts)
    expect(g.boreLines).toHaveLength(1)
    expect(Math.abs(g.boreLines![0][3].z)).toBeLessThan(1); expect(g.boreLines![0][3].y).toBeCloseTo(0, 1)
  })
})

describe('a file nobody can see', () => {
  it('opens the hill, and closes it when the rest of the tunnel comes', () => {
    expect(viewFor(true, { mode: 'surface', chosen: false, ours: false })).toBe('cut')
    expect(viewFor(true, { mode: 'cut', chosen: false, ours: true })).toBeNull()
    expect(viewFor(false, { mode: 'cut', chosen: false, ours: true })).toBe('surface')
    expect(viewFor(false, { mode: 'surface', chosen: false, ours: false })).toBeNull()
  })
  it('leaves what somebody chose', () => {
    expect(viewFor(true, { mode: 'surface', chosen: true, ours: false })).toBeNull()
    expect(viewFor(false, { mode: 'cut', chosen: true, ours: false })).toBeNull()
  })
})
