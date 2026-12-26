import { describe, expect, it } from 'vitest'
import { parseOsmFeatures, type OsmFeature } from './osm-features'
import { seatRamps, standSigns } from './parking-seat'

const LAT = 41.4, LON = 2.17, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
const ll = (x: number, y: number): { lat: number; lon: number } => ({ lat: LAT + y / KY, lon: LON + x / KX })
const way = (id: number, pts: Array<[number, number]>, tags: Record<string, string>): unknown => ({ type: 'way', id, tags, geometry: pts.map(([x, y]) => ll(x, y)) })
const entrance = (id: number, x: number, y: number, tags: Record<string, string> = {}): unknown => ({ type: 'node', id, tags: { amenity: 'parking_entrance', parking: 'underground', ...tags }, ...ll(x, y) })
const aisle = { highway: 'service', service: 'parking_aisle' }
const street = way(90, [[-60, 0], [60, 0]], { highway: 'residential', width: '8' })
const bore = (fs: OsmFeature[]): OsmFeature | undefined => fs.find((f) => f.id.endsWith('#ramp'))
const x = (f: OsmFeature, i: number): number => (f.ring![i].lon - LON) * KX, y = (f: OsmFeature, i: number): number => (f.ring![i].lat - LAT) * KY

describe('seatRamps', () => {
  it('leaves a ramp with room for it where it was mapped', () => {
    const fs = parseOsmFeatures({ elements: [street, way(1, [[0, 0], [0, 40]], aisle), entrance(5, 0, 40)] }), b = bore(fs)!
    expect(y(b, 0)).toBeCloseTo(40, 0)
    expect(b.vertical!.carPark!.runM![0]).toBeGreaterThan(16)
  })
  it('moves the mouth on when the drive is too short to go down in', () => {
    const fs = parseOsmFeatures({ elements: [street, way(1, [[0, 0], [0, 10]], aisle), entrance(5, 0, 10)] }), b = bore(fs)!
    expect(y(b, 0)).toBeGreaterThan(14)
    expect(x(b, 0)).toBeCloseTo(0, 0)
    const run = b.vertical!.carPark!.runM![0]!
    expect(run).toBeGreaterThan(8.4)
    // What is open never reaches back into the street.
    expect(y(b, 0) - run).toBeGreaterThan(3.9)
  })
  it('digs no pit where a house stands behind the mouth', () => {
    const fs = parseOsmFeatures({ elements: [street, way(1, [[0, 0], [0, 7.5]], aisle), entrance(5, 0, 7.5), way(7, [[-10, 11], [10, 11], [10, 30], [-10, 30], [-10, 11]], { building: 'yes' })] })
    const b = bore(fs)
    expect(!b || b.vertical!.carPark!.door?.[0]).toBeTruthy()
    expect(fs.some((f) => f.style.garageDoor)).toBe(true)
  })
  it('does nothing without a car park', () => {
    expect(seatRamps([]).ramps).toBe(0)
  })
})

describe('standSigns', () => {
  const sign = (px: number, py: number): OsmFeature => ({ id: 's', kind: 'furniture', point: ll(px, py), height: { heightM: 0, minHeightM: 0, estimated: true },
    style: { roofShape: 'flat', roofHeightM: 0, furniture: 'garage_door', garageDoor: { outDeg: 0, widthM: 3, heightM: 2, open: true, form: 'sign' } } }) as OsmFeature
  const road = (): OsmFeature[] => parseOsmFeatures({ elements: [street] })
  it('takes a sign off the carriageway', () => {
    const fs = [...road(), sign(0, 1)]
    standSigns(fs)
    const s = fs.find((f) => f.id === 's')!
    expect(Math.abs((s.point!.lat - LAT) * KY)).toBeGreaterThan(4.7)
  })
  it('leaves one on the pavement alone, and drops one with no room', () => {
    const fs = [...road(), sign(0, 7)]
    standSigns(fs)
    expect((fs.find((f) => f.id === 's')!.point!.lat - LAT) * KY).toBeCloseTo(7, 3)
    const wide = [...parseOsmFeatures({ elements: [way(91, [[-60, 0], [60, 0]], { highway: 'primary', width: '60' })] }), sign(0, 0)]
    standSigns(wide)
    expect(wide.some((f) => f.id === 's')).toBe(false)
  })
})
