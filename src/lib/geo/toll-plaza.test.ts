import { describe, expect, it } from 'vitest'
import { buildFeaturesQuery, parseOsmFeatures, type OsmFeature } from './osm-features'
import { layPlaza, type TollPlan } from './toll-plaza'

const LAT = 42.5, LON = 1.7, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
const ll = (x: number, y: number): { lat: number; lon: number } => ({ lat: LAT + y / KY, lon: LON + x / KX })
const way = (id: number, pts: Array<[number, number]>, tags: Record<string, string>): unknown => ({ type: 'way', id, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const node = (id: number, x: number, y: number, tags: Record<string, string> = { barrier: 'toll_booth' }): unknown => ({ type: 'node', id, tags, ...ll(x, y) })
const box = (id: number, x0: number, y0: number, x1: number, y1: number, tags: Record<string, string>): unknown => way(id, [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], tags)
const parse = (...els: unknown[]): OsmFeature[] => parseOsmFeatures({ elements: els })
const tolls = (fs: OsmFeature[]): TollPlan[] => fs.flatMap((f) => f.style.infra?.toll ?? [])
/** Six lanes, three each way, a booth on each: as the west mouth of the Envalira tunnel is mapped. */
const six = [0, 5, 10, 16, 21, 26].flatMap((y, i) => [way(10 + i, i < 3 ? [[-60, y], [60, y]] : [[60, y], [-60, y]], { highway: 'trunk_link', oneway: 'yes', lanes: '1' }), node(100 + i, 0, y)])

describe('a toll mapped lane by lane', () => {
  const [t, ...more] = tolls(parse(...six, box(1, -8, -4, 8, 30, { building: 'yes', barrier: 'toll_booth' })))
  it('is one plaza with a lane, a booth and a barrier for each', () => {
    expect(more).toHaveLength(0)
    expect(t.lanes).toHaveLength(6); expect(t.booths).toHaveLength(6); expect(t.barriers).toHaveLength(6)
    expect(t.lanes.filter((l) => l.dir === 1)).toHaveLength(3)
  })
  it('has an island between two lanes and one at each edge, and leaves every lane its width', () => {
    expect(t.islands).toHaveLength(7)
    for (const l of t.lanes) for (const i of t.islands) expect(Math.abs(i.y - l.y) - i.w / 2).toBeGreaterThan(1.2)
  })
  it('puts each booth on the side the driver sits, looking at his lane', () => {
    for (const b of t.booths) {
      const lane = t.lanes.find((l) => l.dir === b.dir && Math.sign(l.y - b.y) === b.side && Math.abs(l.y - b.y) < 3.5)!
      // On the driver's left: over a lane that goes with the axis, under one that comes against it.
      expect(Math.sign(b.y - lane.y)).toBe(b.dir)
    }
  })
  it('takes the mapped outline for the roof, and no house is left there', () => {
    const fs = parse(...six, box(1, -8, -4, 8, 30, { building: 'yes', barrier: 'toll_booth' }))
    expect(fs.some((f) => f.kind === 'building')).toBe(false)
    expect(t.roof!.mapped).toBe(true); expect(t.roof!.ring).toHaveLength(4)
    expect(t.roof!.clearM).toBeGreaterThanOrEqual(5); expect(t.roof!.columns.length).toBeGreaterThanOrEqual(8)
  })
  it('is all in the furniture layer, said to be estimated', () => {
    const f = parse(...six).find((q) => q.style.infra?.toll)!
    expect(f.kind).toBe('furniture'); expect(f.height.estimated).toBe(true); expect(f.style.infra!.toll!.estimated).toBe(true)
    expect(f.prov?.cls).toBe('procedural')
  })
})

describe('a toll mapped as one node', () => {
  const road = way(5, [[-200, 0], [200, 0]], { highway: 'trunk', lanes: '4', oneway: 'no' })
  it('spreads the lanes of its way under the roof, on ground paved for them', () => {
    const fs = parse(road, node(9, 0, 0), box(2, -9, -16, 9, 16, { building: 'roof', layer: '1' })), [t] = tolls(fs)
    expect(t.lanes.map((l) => l.dir).sort()).toEqual([-1, -1, 1, 1])
    // They keep to the right in Andorra.
    for (const l of t.lanes) expect(Math.sign(l.y)).toBe(-l.dir)
    expect(t.lanes[1].y - t.lanes[0].y).toBeGreaterThan(4.3)
    expect(fs.some((f) => f.id.endsWith('#toll-floor') && f.kind === 'road')).toBe(true)
  })
  it('is no tunnel under its own roof', () => {
    const under = way(6, [[-9, 0], [9, 0]], { highway: 'trunk', lanes: '4', tunnel: 'yes' })
    const fs = parse(way(5, [[-200, 0], [-9, 0]], { highway: 'trunk', lanes: '4' }), under, way(7, [[9, 0], [200, 0]], { highway: 'trunk', lanes: '4' }), node(9, 0, 0), box(2, -9, -16, 9, 16, { building: 'roof', layer: '1' }))
    expect(fs.find((f) => f.id === 'w6')!.vertical!.structure).toBe('covered')
  })
})

describe('what is no toll plaza', () => {
  it('leaves alone a house beside the road, a node far from any road and a booth in a tunnel', () => {
    expect(parse(...six, box(3, 20, 40, 40, 60, { building: 'yes' })).some((f) => f.id === 'w3')).toBe(true)
    expect(tolls(parse(node(9, 0, 0)))).toHaveLength(0)
    expect(tolls(parse(way(5, [[-90, 0], [90, 0]], { highway: 'primary', tunnel: 'yes', layer: '-1' }), node(9, 0, 0)))).toHaveLength(0)
  })
  it('gives a booth by itself no roof, and a gantry only its frame', () => {
    const road = way(5, [[-90, 0], [90, 0]], { highway: 'tertiary', oneway: 'yes' })
    const [one] = tolls(parse(road, node(9, 0, 0)))
    expect(one.roof).toBeNull(); expect(one.booths).toHaveLength(1)
    const [g] = tolls(parse(road, node(9, 0, 0, { highway: 'toll_gantry' })))
    expect(g.gantry!.y1 - g.gantry!.y0).toBeGreaterThan(6); expect(g.booths).toHaveLength(0)
  })
  it('puts the booth on the right where they drive on the left', () => {
    expect(layPlaza([{ x: 0, y: 0, dir: 1, booth: true }], true).booths[0].y).toBeLessThan(0)
    expect(layPlaza([{ x: 0, y: 0, dir: 1, booth: true }], false).booths[0].y).toBeGreaterThan(0)
  })
  it('is asked for in a group of its own', () => {
    const groups = buildFeaturesQuery({ south: 42.5, west: 1.6, north: 42.52, east: 1.62 }).split(/out geom \d+;/).filter((g) => g.includes('toll_booth'))
    expect(groups).toHaveLength(1); expect(groups[0]).not.toMatch(/power|bench|building/)
  })
})
