import { describe, expect, it } from 'vitest'
import { parseOsmFeatures, type OsmFeature } from './osm-features'

const LAT = 41.4, LON = 2.17, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
const ll = (x: number, y: number): { lat: number; lon: number } => ({ lat: LAT + y / KY, lon: LON + x / KX })
const way = (id: number, pts: Array<[number, number]>, tags: Record<string, string>): unknown => ({ type: 'way', id, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const node = (id: number, x: number, y: number, tags: Record<string, string>): unknown => ({ type: 'node', id, tags, ...ll(x, y) })
const shop = (w: number, d: number): unknown => way(1, [[0, 0], [w, 0], [w, d], [0, d], [0, 0]], { building: 'retail' })
const drive = (tags: Record<string, string> = {}): unknown => way(2, [[30, -40], [30, -2]], { highway: 'service', ...tags })
const docks = (els: unknown[]): OsmFeature[] => parseOsmFeatures({ elements: els }).filter((f) => f.style.garageDoor?.form === 'dock')

describe('loadingDocks', () => {
  it('puts a bay where a service drive ends at the wall of a big shop', () => {
    const [d] = docks([shop(60, 40), drive()])
    expect((d.point!.lat - LAT) * KY).toBeCloseTo(0, 1)
    expect(d.style.garageDoor!.outDeg).toBeCloseTo(180, 0)
    expect(d.style.garageDoor!.bays).toBe(3)
  })
  it('puts none at a small shop, at an aisle of a car park, or at an entrance', () => {
    expect(docks([shop(20, 20), way(2, [[10, -40], [10, -2]], { highway: 'service' })])).toHaveLength(0)
    expect(docks([shop(60, 40), drive({ service: 'parking_aisle' })])).toHaveLength(0)
    expect(docks([shop(60, 40), drive(), node(5, 31, 0, { entrance: 'main' })])).toHaveLength(0)
  })
  it('puts none where the drive goes on', () => {
    expect(docks([shop(60, 40), drive(), way(3, [[30, -2], [80, -2]], { highway: 'service' })])).toHaveLength(0)
  })
  it('puts one where it was mapped', () => {
    expect(docks([shop(60, 40), node(5, 20, 0.5, { amenity: 'loading_dock' })])).toHaveLength(1)
  })
})
