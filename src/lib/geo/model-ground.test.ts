import { describe, expect, it } from 'vitest'
import { ModelGroundRaster, area, drawingAngle, insideRing, squared, type ModelGround } from './model-ground'

type T = number[]
const TURN = 0.62
/** World point of a drawing turned like the grid of a real city. */
const at = (x: number, y: number, z: number): T => [x * Math.cos(TURN) - z * Math.sin(TURN), y, x * Math.sin(TURN) + z * Math.cos(TURN)]
const quad = (a: T, b: T, c: T, d: T): T => [...at(a[0], a[1], a[2]), ...at(b[0], b[1], b[2]), ...at(c[0], c[1], c[2]), ...at(a[0], a[1], a[2]), ...at(c[0], c[1], c[2]), ...at(d[0], d[1], d[2])]
/** A closed box, faces outwards; heights of its top may fall along x. */
const box = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, y1b = y1, y0b = y0): T => [
  ...quad([x0, y1, z0], [x0, y1, z1], [x1, y1b, z1], [x1, y1b, z0]),
  ...quad([x0, y0, z0], [x1, y0b, z0], [x1, y0b, z1], [x0, y0, z1]),
  ...quad([x0, y0, z0], [x0, y1, z0], [x1, y1b, z0], [x1, y0b, z0]),
  ...quad([x0, y0, z1], [x1, y0b, z1], [x1, y1b, z1], [x0, y1, z1]),
  ...quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]),
  ...quad([x1, y0b, z0], [x1, y1b, z0], [x1, y1b, z1], [x1, y0b, z1]),
]
const stairs = (x0: number, x1: number, z0: number, z1: number, top: number, bottom: number): T => {
  const n = 20, out: T = []
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, y = top + ((bottom - top) * (i + 1)) / n
    out.push(...box(Math.min(a, b), z0, Math.max(a, b), z1, y - 0.4, y))
  }
  return out
}
function look(parts: Array<[string, T]>, ground = (_x: number, _z: number): number => 0): ModelGround {
  const all = parts.flatMap(([, t]) => t)
  const plan = []
  for (let i = 0; i < all.length; i += 3) plan.push({ x: all[i], z: all[i + 2] })
  const r = new ModelGroundRaster(drawingAngle(all), plan, ground, 0)
  for (const [c, t] of parts) r.add(c, t)
  return r.finish()
}
const has = (g: ModelGround, x: number, z: number): string | null => {
  const [X, , Z] = at(x, 0, z), p = { x: X, y: Z }
  const r = g.rings.find((q) => insideRing(p, q.outer) && !q.holes.some((h) => insideRing(p, h)))
  return r ? r.by : null
}
/** Roof slab from -1.6 to -0.8 with one hole, x 10..19, z 1..4. */
const roof = (y: number): Array<[string, T]> => [
  ['IFCSLAB', box(-20, -6, 20, 1, y - 0.8, y)], ['IFCSLAB', box(-20, 4, 20, 6, y - 0.8, y)],
  ['IFCSLAB', box(-20, 1, 10, 4, y - 0.8, y)], ['IFCSLAB', box(19, 1, 20, 4, y - 0.8, y)],
]

describe('how a model meets the street', () => {
  it('finds the direction it is drawn in', () => {
    expect(drawingAngle(box(0, 0, 30, 8, 0, 3))).toBeCloseTo(TURN, 3)
  })

  const station: Array<[string, T]> = [
    ['IFCSLAB', box(-20, -6, 20, 6, -7, -6)], ...roof(-0.8),
    ['IFCSTAIR', stairs(18.6, 10.4, 1.2, 3.8, 0, -6)],
  ]
  it('opens the street at the stairs of a station and nowhere over its roof', () => {
    const g = look(station)
    expect(has(g, 15, 2.5)).toBe('stairs')
    expect(has(g, 0, 0)).toBeNull()
    expect(has(g, 15, -3)).toBeNull()
    expect(g.rings).toHaveLength(1)
    expect(g.mouths).toHaveLength(1)
    expect(g.above).toHaveLength(0)
    expect(area(g.below[0])).toBeCloseTo(480, -1)
  })
  it('draws the opening with the corners the stairs have, not with cells', () => {
    const [r] = look(station).rings
    expect(r.outer).toHaveLength(4)
    expect(r.areaM2).toBeCloseTo(8.2 * 2.6, 0)
  })
  it('straightens the jogs of a cell and keeps the corners that are corners', () => {
    const jogged = [[0, 0], [20, 0], [20, 1], [40, 1], [40, 15], [39, 15], [39, 20], [0, 20]].map(([x, y]) => ({ x, y }))
    expect(squared(jogged)).toHaveLength(4)
    const ell = [[0, 0], [40, 0], [40, 10], [15, 10], [15, 20], [0, 20]].map(([x, y]) => ({ x, y }))
    expect(squared(ell)).toEqual(ell)
    // The outline of a garden with a slit a cell wide in its upper side: one side of it came out slanted, from the slit to the far corner.
    const slit = [[7, 3], [66, 3], [66, 4], [65, 4], [65, 8], [66, 8], [66, 10], [67, 10], [67, 3], [114, 3], [114, 149], [7, 149]].map(([x, y]) => ({ x, y })), sides = squared(slit)
    for (const [i, q] of sides.entries()) { const o = sides[(i + 1) % sides.length]; expect(o.x === q.x || o.y === q.y, JSON.stringify(sides)).toBe(true) }
    expect(Math.abs(area(sides))).toBeGreaterThan(107 * 146 * 0.99)
  })
  it('does not open a second flight that stays inside', () => {
    const g = look([...station, ['IFCSTAIR', stairs(-15, -8, -4, -2, -3, -6)]])
    expect(has(g, -12, -3)).toBeNull()
  })
  it('leaves the street alone over a box with no way up', () => {
    expect(look([['IFCSLAB', box(-20, -6, 20, 6, -7, -6)], ['IFCSLAB', box(-20, -6, 20, 6, -1.6, -0.8)]]).rings).toHaveLength(0)
  })
  it('leaves the street alone where its own slope comes down to the roof', () => {
    const g = look([['IFCSLAB', box(-20, -6, 20, 6, -7, -6)], ['IFCSLAB', box(-20, -6, 20, 6, -2.6, -2)]], (x) => x * 0.11)
    expect(g.rings).toHaveLength(0)
  })
  it('takes the ground under a house, and the yard of its basement', () => {
    const g = look([
      ['IFCSLAB', box(0, 0, 10, 8, -0.3, 0)], ['IFCSLAB', box(0, 0, 10, 8, 2.8, 3)],
      ['IFCWALL', box(0, 0, 0.3, 8, 0, 3)], ['IFCWALL', box(9.7, 0, 10, 8, 0, 3)],
      ['IFCSLAB', box(0, 0, 10, 12, -3.4, -3.1)],
      ['IFCWALL', box(0, 11.7, 10, 12, -3.1, 0.9)], ['IFCWALL', box(0, 8, 0.3, 12, -3.1, 0.9)], ['IFCWALL', box(9.7, 8, 10, 12, -3.1, 0.9)],
    ])
    expect(has(g, 5, 4)).not.toBeNull()
    expect(has(g, 5, 10)).toBe('well')
    expect(g.above.length).toBeGreaterThan(0)
  })
  it('leaves no pillar of ground where a table stands, and keeps a yard', () => {
    const terrace = (...more: Array<[string, T]>): ModelGround => look([['IFCSLAB', box(0, 0, 14, 10, -0.3, 0)], ['IFCWALL', box(0, 0, 0.3, 10, 0, 1)], ...more])
    const g = terrace(['IFCFURNITURE', box(4, 3, 6, 4, 0, 0.7)])
    expect(g.rings.flatMap((r) => r.holes)).toHaveLength(0)
    expect(has(g, 5, 3.5)).toBe('floor')
    const yard = look([['IFCSLAB', box(0, 0, 14, 3, -0.3, 0)], ['IFCSLAB', box(0, 7, 14, 10, -0.3, 0)], ['IFCSLAB', box(0, 3, 4, 7, -0.3, 0)], ['IFCSLAB', box(9, 3, 14, 7, -0.3, 0)]])
    expect(has(yard, 6.5, 5)).toBeNull()
    expect(has(yard, 2, 5)).toBe('floor')
  })
  it('leaves the paving over the roof of a hall just under it: the stairs say where the street is', () => {
    const g = look([...station.slice(0, 1), ...roof(-0.3), ['IFCSTAIR', stairs(18.6, 10.4, 1.2, 3.8, 0.35, -6)]])
    expect(has(g, 15, 2.5)).toBe('stairs')
    expect(has(g, 0, 0)).toBeNull()
  })
  it('opens a flight a sloping street has buried by a metre, where its parapets still show', () => {
    const walls: Array<[string, T]> = [['IFCWALL', box(10, 0.8, 19, 1.1, -1, 1)], ['IFCWALL', box(10, 3.9, 19, 4.2, -1, 1)]]
    const flight: Array<[string, T]> = [...station.slice(0, 1), ...roof(-0.8), ['IFCSTAIR', stairs(18.6, 10.4, 1.2, 3.8, 0, -6)]]
    expect(has(look([...flight, ...walls], () => 0.95), 17, 2.5)).toBe('stairs')
    expect(has(look(flight, () => 0.95), 17, 2.5)).toBeNull()
  })
  it('does not take the cellar stair of a house for a way in from the street', () => {
    const g = look([
      ['IFCSLAB', box(0, 0, 14, 10, -3.4, -3.1)], ['IFCSLAB', box(0, 0, 14, 3, -0.3, 0)], ['IFCSLAB', box(0, 5, 14, 10, -0.3, 0)], ['IFCSLAB', box(10, 3, 14, 5, -0.3, 0)],
      ['IFCSTAIR', stairs(9.8, 2, 3.2, 4.8, 0, -3.1)], ['IFCSLAB', box(0, 0, 14, 10, 2.8, 3)],
    ])
    expect(g.mouths).toHaveLength(0)
    expect(has(g, 12, 8)).not.toBeNull()
  })
  it('keeps the street under a building on columns', () => {
    const g = look([['IFCSLAB', box(0, 0, 20, 10, 5, 5.4)], ['IFCCOLUMN', box(1, 1, 1.6, 1.6, 0, 5)], ['IFCCOLUMN', box(18, 8, 18.6, 8.6, 0, 5)]])
    expect(has(g, 10, 5)).toBeNull()
    expect(insideRing((([x, , z]) => ({ x, y: z }))(at(10, 0, 5)), g.above[0])).toBe(true)
  })
  it('has the outline of a garden in terraces, though little of it is level with the street', () => {
    // The street falls three metres along the plot; the garden does it in two steps.
    const g = look([['IFCSLAB', box(0, 0, 30, 20, -1.3, -0.5)], ['IFCSLAB', box(30, 0, 60, 20, -2.8, -2)]], (x, z) => -3 * ((x * Math.cos(TURN) + z * Math.sin(TURN)) / 60))
    const inOwn = (x: number, z: number): boolean => { const [X, , Z] = at(x, 0, z); return g.own!.some((r) => insideRing({ x: X, y: Z }, r)) }
    for (const x of [18, 28, 45, 58]) expect(inOwn(x, 10), `${x}`).toBe(true)
    expect(inOwn(70, 10)).toBe(false)
  })
  it('opens for a ramp and says so', () => {
    const g = look([['IFCSLAB', box(-20, -6, 20, 6, -4, -3.4)], ...roof(-0.6), ['IFCRAMP', box(10.2, 1.2, 18.8, 3.8, -3.7, -3.4, 0, -0.3)]])
    expect(has(g, 15, 2.5)).toBe('ramp')
  })
})

describe('a road that goes into a hill', () => {
  /** Flat, then a slope of one in two from x 20: at x 60 it is 20 m up. */
  const slope = (wx: number, wz: number): number => Math.max(0, (wx * Math.cos(TURN) + wz * Math.sin(TURN) - 20) * 0.5)
  /** Carriageway at 0.2 from x 0 to 90, walls beside its cutting up to `mouth`, a tube of 7 m from there on. */
  const tunnel = (mouth: number, paving = 'IFCPAVEMENT'): Array<[string, T]> => [
    [paving, box(0, -5, 90, 5, -0.4, 0.2)],
    ['IFCWALL', box(0, -6, mouth, -5, -0.6, 1, Math.max(1, (mouth - 20) / 2 + 1))], ['IFCWALL', box(0, 5, mouth, 6, -0.6, 1, Math.max(1, (mouth - 20) / 2 + 1))],
    ['IFCWALL', box(mouth, -6, 90, -5, -0.6, 7)], ['IFCWALL', box(mouth, 5, 90, 6, -0.6, 7)], ['IFCWALL', box(mouth, -6, 90, 6, 6.5, 7)],
  ]
  it('opens the hill over its cutting, however deep, and not over its tube', () => {
    const g = look(tunnel(38), slope)
    for (const x of [24, 30, 37]) expect(has(g, x, 0)).not.toBeNull()
    for (const x of [40, 60, 80]) expect(has(g, x, 0)).toBeNull()
  })
  it('takes no notice of what stands on the road', () => {
    const g = look([...tunnel(38), ['IFCSIGN', box(30, 3, 30.4, 3.4, 0.2, 3)]], slope)
    expect(has(g, 30.2, 3.2)).not.toBeNull()
  })
  it('takes the hillside of a file for the ground when it lies a little under the slope of the map, and a layer under a level street not', () => {
    const layer = (y0: number, y1: number): Array<[string, T]> => [['IFCGEOTECHNICALSTRATUM', box(-10, -6, 10, 6, -12, y0, y1)]]
    const [ux, , uz] = at(1, 0, 0), slope = (x: number, z: number): number => (x * ux + z * uz) * 0.4
    // 0.8 m under the relief all over, which falls 8 m across the plot.
    expect(look(layer(-4.8, 3.2), slope).earth).toBe(true)
    expect(has(look(layer(-4.8, 3.2), slope), 0, 0)).toBe('floor')
    expect(look(layer(-0.8, -0.8)).earth).toBeUndefined()
    // Far under the slope it is a layer there too.
    expect(look(layer(-7, 1), slope).earth).toBeUndefined()
  })
  it('says how high the earth is over a tube that stands out of the slope, from behind its front', () => {
    const g = look(tunnel(24), slope), hill = (x: number, z: number): number | null => { const [X, , Z] = at(x, 0, z); return g.hillAt!(X, Z) }
    // The crown is at 7: a metre of earth on it, falling at both sides.
    expect(hill(30, 0)).toBeCloseTo(8, 0)
    expect(hill(30, 12)!).toBeLessThan(5.5); expect(hill(30, 12)!).toBeGreaterThan(2)
    expect(hill(22, 0)).toBeNull(); expect(hill(24.8, 0)).toBeNull()
    expect(has(g, 26, 0)).toBeNull()
  })
  it('puts no earth on the roof of a toll, nor on a bridge', () => {
    expect(look(tunnel(20), () => 0).hillAt).toBeUndefined()
  })
})
