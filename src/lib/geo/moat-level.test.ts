import { describe, expect, it } from 'vitest'
import { MOAT_STEP_M, isMoat, moatBanks, moatBridges, moatLevelM } from './moat-level'
import { parseOsmFeatures } from './osm-features'
import { riverSurfacesFor } from './osm-scene'
import { createGroundFrame } from './ground-frame'
import { latLonToNormalized, metresToNormalized } from './geo-math'

const ring = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 18 }, { x: 0, y: 18 }]

describe('the water of a moat', () => {
  it('lies a step under the streets along it, level from end to end', () => {
    expect(moatLevelM(ring, () => 310)).toBeCloseTo(310 - MOAT_STEP_M)
    // A bank that falls half a metre: under its lower end.
    expect(moatLevelM(ring, (x) => 310 - x / 400)!).toBeLessThan(309.5 - MOAT_STEP_M + 0.15)
  })
  it('keeps the ditch the relief already has, and does not believe a bad pixel', () => {
    expect(moatLevelM(ring, (_x, y) => (y > -2 && y < 20 ? 306 : 310))).toBeCloseTo(306)
    expect(moatLevelM(ring, (x, y) => (Math.abs(x - 6) < 1 && y < -2 ? 250 : 310))!).toBeGreaterThan(308)
    expect(moatLevelM([], () => 0)).toBeNull()
  })
  it('has its banks at the level of the street, the raster\'s dent mended and the bed left alone', () => {
    const at = (x: number, y: number) => ({ lat: 18.79 + y / 111_132, lon: 98.99 + x / 105_390 })
    const f = parseOsmFeatures({ elements: [{ type: 'way', id: 1, tags: { natural: 'water', water: 'moat' }, geometry: [...ring, ring[0]].map((p) => at(p.x, p.y)) }] })
    const o = latLonToNormalized(18.79, 98.99), k = metresToNormalized(18.79), n = (x: number, y: number): [number, number] => [o.nx + x * k, o.ny + y * k]
    // Half the south bank has slumped into the water.
    const measured = (nx: number, ny: number) => { const x = (nx - o.nx) / k, y = (ny - o.ny) / k; return x > 100 && x < 130 && y > -8 ? 308.9 : 310 }
    const fix = moatBanks(f, measured, k)!
    expect(fix(...n(115, -4), 308.9)).toBeCloseTo(310)
    expect(fix(...n(115, 9), 308.9)).toBe(308.9)
    expect(fix(...n(115, -4), 311)).toBe(311)
    expect(fix(...n(115, -60), 305)).toBe(305)
    expect(moatBanks([], measured, k)).toBeNull()
  })
  it('knows the bridges over it', () => {
    const at = (x: number, y: number) => ({ lat: 18.79 + y / 111_132, lon: 98.99 + x / 105_390 }), b = { highway: 'footway', bridge: 'yes' }
    const got = moatBridges([{ type: 'way', id: 1, tags: { natural: 'water', water: 'moat' }, geometry: [...ring, ring[0]].map((p) => at(p.x, p.y)) },
      { type: 'way', id: 2, tags: b, geometry: [at(50, -3), at(50, 21)] }, { type: 'way', id: 3, tags: b, geometry: [at(300, -3), at(300, 21)] }, { type: 'way', id: 4, tags: { highway: 'footway' }, geometry: [at(60, -3), at(60, 21)] }])
    expect([...got]).toEqual([2])
  })
  it('reaches the map from the tag, and no other water', () => {
    expect([isMoat({ natural: 'water', water: 'moat' }), isMoat({ natural: 'water' })]).toEqual([true, false])
    const at = (x: number, y: number) => ({ lat: 18.79 + y / 111_132, lon: 98.99 + x / 105_390 }), geometry = [...ring, ring[0]].map((p) => at(p.x, p.y))
    const f = parseOsmFeatures({ elements: [{ type: 'way', id: 1, tags: { natural: 'water', water: 'moat' }, geometry }, { type: 'way', id: 2, tags: { natural: 'water', water: 'pond' }, geometry }] })
    const frame = createGroundFrame({ anchorLat: 18.79, sampleGroundM: () => 310, anchorElevationM: 310 })
    const m = riverSurfacesFor(f, frame)
    expect([...m.keys()]).toEqual(['w1'])
    expect(m.get('w1')!(0, 0)).toBeCloseTo(310 - MOAT_STEP_M, 1)
  })
})
