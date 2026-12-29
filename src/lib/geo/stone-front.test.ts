import { describe, expect, it } from 'vitest'
import { parseOsmFeatures } from './osm-features'
import { archOutline, stoneFront, stoneStyle, type StoneShape } from './stone-front'

const D = 1 / 111_320, K = 1 / (111_320 * Math.cos((41.384 * Math.PI) / 180))
const way = (id: number, r: number[][], tags: Record<string, string>) => ({ type: 'way', id, tags, geometry: [...r, r[0]].map(([x, y]) => ({ lat: 41.384 + y * D, lon: 2.176 + x * K })) })
const sq = (x0: number, y0: number, x1: number, y1: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
const shape = (more: Partial<StoneShape> = {}): StoneShape => ({ ring: sq(-20, -10, 20, 10).map(([x, y]) => ({ x, y })), footM: 0, topM: 20, tone: [0.6, 0.5, 0.4], hiddenTo: () => 0, doors: [], fine: true, ...more })
/** Heights of the triangles darker than any stone: glass, doors and belfry openings. */
const dark = (m: StoneShape, side = -10.04): number[] => {
  const s = stoneFront(m, { form: 'church' }), z: number[] = []
  for (let i = 0; i < s.pos.length; i += 9) if (s.col[i] < 0.13 && Math.abs(s.pos[i + 1] - side) < 0.02) z.push(s.pos[i + 2], s.pos[i + 5], s.pos[i + 8])
  return z
}

describe('what is built of stone', () => {
  it.each([
    [{ building: 'cathedral', religion: 'christian' }, 'church'], [{ building: 'yes', amenity: 'place_of_worship', religion: 'christian' }, 'church'],
    [{ building: 'palace' }, 'palace'], [{ 'building:part': 'palace' }, 'palace'],
    [{ building: 'apartments', amenity: 'place_of_worship', religion: 'christian' }, undefined], [{ building: 'temple', religion: 'buddhist' }, undefined],
    [{ building: 'yes' }, undefined], [{ amenity: 'place_of_worship', religion: 'christian' }, undefined],
  ] as const)('%j', (tags, form) => { expect(stoneStyle(tags as Record<string, string>)?.form).toBe(form) })
  it('has round arches where the map says so', () => {
    expect(stoneStyle({ building: 'church', 'building:architecture': 'romanesque' })?.round).toBe(true)
  })
})

describe('the parts of a cathedral', () => {
  const door = { type: 'node', id: 9, lat: 41.384, lon: 2.176, tags: { entrance: 'main' } }
  const outline = way(1, [[0, 0], [20, 0], [20, 40], [0, 40]], { building: 'cathedral', religion: 'christian' })
  const parse = (extra: object[]) => parseOsmFeatures({ elements: [outline, ...extra] } as never, {} as never) as unknown as Array<{ id: string; style: { stone?: { form: string; doors?: unknown[] } } }>
  it('are stone like the whole, and know its door', () => {
    const got = parse([door, way(2, sq(0, 0, 20, 30), { 'building:part': 'yes', height: '30' }), way(3, sq(0, 30, 20, 40), { 'building:part': 'yes', height: '53' })]).filter((f) => /^w[23]$/.test(f.id))
    expect(got.map((f) => [f.style.stone?.form, f.style.stone?.doors?.length])).toEqual([['church', 1], ['church', 1]])
  })
  it('do not make stone of the house next door', () => {
    const house = parse([way(4, sq(20, 0, 30, 10), { building: 'apartments' })]).find((f) => f.id === 'w4')
    expect(house!.style.stone).toBeUndefined()
  })
})

describe('a church wall', () => {
  it('has its windows under the eaves', () => {
    const z = dark(shape())
    expect(z.length).toBeGreaterThan(20)
    expect(Math.max(...z)).toBeLessThan(18.6)
  })
  it('begins them over the aisle that stands against it', () => {
    expect(Math.min(...dark(shape({ hiddenTo: () => 11 })))).toBeGreaterThan(11.5)
  })
  it('has none where something as high hides it', () => {
    expect(dark(shape({ hiddenTo: () => 20 }))).toEqual([])
  })
  it('has a doorway only where a door is', () => {
    expect(Math.min(...dark(shape()))).toBeGreaterThan(1)
    expect(Math.min(...dark(shape({ doors: [{ x: 0, y: -10 }] })))).toBe(0)
  })
  it('has it where the door is a corner of the drawing', () => {
    const ring = [[-20, -10], [0, -10], [20, -10], [20, 10], [-20, 10]].map(([x, y]) => ({ x, y }))
    expect(Math.min(...dark(shape({ ring, doors: [{ x: 0, y: -10 }] })))).toBe(0)
  })
  it('opens a tower at the top', () => {
    const z = dark(shape({ ring: sq(-4, -4, 4, 4).map(([x, y]) => ({ x, y })), topM: 53 }), -4.04)
    expect(Math.max(...z)).toBeGreaterThan(50)
  })
  it('of a palace has a row of windows to a floor, and none behind a neighbour', () => {
    const rows = (hidden: number) => {
      const s = stoneFront(shape({ topM: 15, hiddenTo: () => hidden }), { form: 'palace' }), z = new Set<number>()
      for (let i = 0; i < s.pos.length; i += 9) if (s.col[i] < 0.05 && Math.abs(s.pos[i + 1] + 10.04) < 0.001) z.add(Math.round(Math.min(s.pos[i + 2], s.pos[i + 5], s.pos[i + 8]) * 10))
      return z.size
    }
    expect([rows(0), rows(6), rows(15)]).toEqual([3, 1, 0])
  })
  it('costs little from afar', () => {
    const near = stoneFront(shape(), { form: 'church' }).pos.length / 9, far = stoneFront(shape({ fine: false }), { form: 'church' }).pos.length / 9
    expect(near).toBeLessThan(5000)
    expect(far).toBeLessThan(near / 2.5)
  })
})

it('an arch comes to a point, or not', () => {
  const top = (r: Array<[number, number]>) => Math.max(...r.map((p) => p[1]))
  expect(top(archOutline(2, 8))).toBeCloseTo(8)
  expect(top(archOutline(2, 8, true))).toBeCloseTo(8)
  const area = archOutline(2, 8).reduce((a, p, i, r) => a + p[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * p[1], 0) / 2
  expect(area).toBeGreaterThan(12)
})
