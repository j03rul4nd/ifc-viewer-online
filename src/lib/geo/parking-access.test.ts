import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CAR_HEADROOM_M, CAR_ROOF_M, resolveParkingAccess, straightenMouths, type RawElement } from './parking-access'
import { buildFeaturesQuery, parseOsmFeatures } from './osm-features'
import { solveSunkWays, type SunkWay } from './sunk-ways'

const city = JSON.parse(readFileSync(join(process.cwd(), 'src/lib/geo/__fixtures__/city/parking.json'), 'utf8')) as Record<string, RawElement[]>

const LAT = 41.4, LON = 2.17, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
const ll = (x: number, y: number): { lat: number; lon: number } => ({ lat: LAT + y / KY, lon: LON + x / KX })
const way = (id: number, pts: Array<[number, number]>, tags: Record<string, string>): RawElement => ({ type: 'way', id, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const node = (id: number, x: number, y: number, tags: Record<string, string> = {}): RawElement => ({ type: 'node', id, tags: { amenity: 'parking_entrance', ...tags }, ...ll(x, y) })
const service = { highway: 'service', service: 'parking_aisle' }

describe('entrances of real car parks', () => {
  it('ends an unmapped ramp in the Eixample in a bore of its own', () => {
    const got = resolveParkingAccess(city.ramp)
    expect(got.bores.length + [...got.ways.values()].filter((w) => w.ramp).length).toBeGreaterThan(0)
    for (const w of got.ways.values()) expect(w.headroomM).toBeLessThan(3)
  })
  it('finds the two ramps side by side under a shopping centre', () => {
    const got = resolveParkingAccess(city.pair)
    const tunnels = city.pair.filter((e) => e.tags?.tunnel === 'yes')
    expect(tunnels.length).toBeGreaterThan(1)
    for (const t of tunnels) expect(got.ways.has(t.id)).toBe(true)
  })
  it('gives a block of flats a garage door in its facade, not a pit before it', () => {
    const got = resolveParkingAccess(city.door)
    expect(got.doors.length).toBeGreaterThan(0)
    for (const d of got.doors) { expect(d.widthM).toBeGreaterThan(2); expect(d.heightM).toBeLessThanOrEqual(2.7) }
  })
})

describe('resolveParkingAccess', () => {
  it('leaves a road tunnel alone', () => {
    const got = resolveParkingAccess([way(1, [[0, 0], [60, 0]], { highway: 'service', tunnel: 'yes' }), way(2, [[-40, 0], [0, 0]], { highway: 'service' })])
    expect(got.ways.size + got.bores.length + got.doors.length).toBe(0)
  })
  it('carries the claim along pieces that only say service', () => {
    const got = resolveParkingAccess([
      way(1, [[0, 0], [20, 0]], { ...service, tunnel: 'yes' }), way(2, [[20, 0], [60, 0]], { highway: 'service', tunnel: 'yes' }), way(3, [[-30, 0], [0, 0]], service)])
    expect([...got.ways.keys()].sort()).toEqual([1, 2, 3])
    expect(got.ways.get(3)?.ramp).toBe(true)
  })
  it('looks out of the wall it is in', () => {
    const got = resolveParkingAccess([
      way(9, [[0, 0], [20, 0], [20, 15], [0, 15], [0, 0]], { building: 'apartments' }), way(1, [[8, -9], [8, 0]], service), node(5, 8, 0, { parking: 'underground' })])
    expect(got.doors).toHaveLength(1)
    expect(got.doors[0].outDeg).toBeCloseTo(180, 0)
    expect(got.bores).toHaveLength(0)
  })
  it('puts up only a sign at an entrance with neither a way nor a wall', () => {
    const got = resolveParkingAccess([node(5, 0, 0, { parking: 'underground' })])
    expect(got.bores).toHaveLength(0)
    expect(got.doors.map((d) => d.sign)).toEqual([true])
    expect(resolveParkingAccess([node(5, 0, 0, {})]).doors).toHaveLength(0)
  })
  it('takes two lanes that leave one mouth as one entrance', () => {
    const got = resolveParkingAccess([
      way(1, [[-20, 6], [0, 0]], { ...service, oneway: 'yes' }), way(2, [[0, 0], [-20, -6]], { ...service, oneway: 'yes' }), node(5, 0, 0, { parking: 'underground' })])
    expect(got.bores).toHaveLength(1)
  })
  it('does not make a way for cars of an entrance on foot', () => {
    const got = resolveParkingAccess([way(1, [[0, 0], [20, 0]], service), node(5, 0, 0, { access: 'foot', parking: 'underground' })])
    expect(got.bores.length + got.doors.length).toBe(0)
  })
  it('asks for the entrances, and hands on what it makes', () => {
    expect(buildFeaturesQuery({ south: 41.3, west: 2.1, north: 41.4, east: 2.2 })).toContain('node["amenity"="parking_entrance"]')
    const f = parseOsmFeatures({ elements: [way(1, [[-30, 0], [0, 0]], service), node(5, 0, 0, { parking: 'underground', maxheight: '2.1' })] })
    const bore = f.find((x) => x.id === 'n5#ramp')
    expect(bore?.vertical).toMatchObject({ structure: 'tunnel', carPark: { headroomM: 2.2 } })
    expect(f.find((x) => x.id === 'w1')?.vertical?.carPark?.ramp).toBe(true)
  })
})

describe('the way down', () => {
  const line = (x0: number, x1: number, id0: number, more: Partial<SunkWay>): SunkWay => {
    const n = Math.round((x1 - x0) / 2) + 1, s = Array.from({ length: n }, (_, i) => i * 2)
    return { functional: 'road', structure: 'ground', points: s.map((d) => ({ x: x0 + d, y: 0 })), stationM: s, groundM: s.map(() => 0), node: s.map((_, i) => id0 + i), underGroundWayAt: [], ...more }
  }
  const pair = (carPark: SunkWay['carPark']): SunkWay[] => [line(0, 40, 0, {}), line(40, 80, 20, { structure: 'tunnel', layer: -1, carPark })]
  it('goes down by what a car needs, in the length a car park has', () => {
    const { elevationM } = solveSunkWays(pair({ headroomM: CAR_HEADROOM_M }), () => 0)
    expect(elevationM[1][0]).toBeCloseTo(-(CAR_HEADROOM_M + CAR_ROOF_M), 1)
    expect(Math.min(...elevationM[1])).toBeGreaterThan(-4)
    // The street 25 m before the mouth is where it was.
    expect(Number.isNaN(elevationM[0][7]) || elevationM[0][7] > -0.1).toBe(true)
  })
  it('leaves the street whole before a door', () => {
    const { elevationM } = solveSunkWays(pair({ headroomM: CAR_HEADROOM_M, door: [true, false] }), () => 0)
    expect([...elevationM[0]].every((z) => Number.isNaN(z) || z > -0.05)).toBe(true)
  })
  it('keeps the depth of a road tunnel as it was', () => {
    const { elevationM } = solveSunkWays(pair(undefined), () => 0)
    expect(elevationM[1][0]).toBeLessThan(-5)
  })
})

describe('straightenMouths', () => {
  const LAT = 41.4, LON = 2.17, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
  const way = (id: number, r: ReadonlyArray<readonly [number, number]>, tags: Record<string, string>): object => ({ type: 'way', id, tags: { highway: 'service', service: 'parking_aisle', ...tags }, geometry: r.map(([x, y]) => ({ lat: LAT + y / KY, lon: LON + x / KX })) })
  const at = (f: { ring?: ReadonlyArray<{ lat: number; lon: number }> }): Array<[number, number]> => f.ring!.map((p) => [Math.round((p.lon - LON) * KX), Math.round((p.lat - LAT) * KY)])
  const under = { tunnel: 'yes', layer: '-1' }
  it('carries a bore straight on before it turns off the foot of its ramp', () => {
    // INVENTED: a ramp north, its bore west from the same node (as at a real square).
    const got = parseOsmFeatures({ elements: [way(1, [[0, -20], [0, 0]], {}), way(2, [[0, 0], [-40, 0]], under)] })
    expect(at(got.find((f) => f.id === 'w2')!)).toEqual([[0, 0], [0, 7], [-40, 0]])
  })
  it('leaves one that already goes straight in as it was mapped', () => {
    const got = parseOsmFeatures({ elements: [way(1, [[0, -20], [0, 0]], {}), way(2, [[-5, 30], [0, 0]], under)] })
    expect(at(got.find((f) => f.id === 'w2')!)).toHaveLength(2)
    expect(straightenMouths(got)).toBe(0)
  })
})
