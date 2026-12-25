import { describe, expect, it } from 'vitest'
import { basementDepths, buildBasementFloors } from './basement-floors'
import { parseOsmFeatures } from './osm-features'
import { createGroundFrame } from './ground-frame'

const LAT = 41.4, LON = 2.17, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
const geo = (r: ReadonlyArray<readonly [number, number]>): object[] => r.map(([x, y]) => ({ lat: LAT + y / KY, lon: LON + x / KX }))
const store = { type: 'way', id: 1, tags: { building: 'retail', shop: 'mall', 'building:levels': '3', 'building:levels:underground': '4' }, geometry: geo([[0, 0], [60, 0], [60, 40], [0, 40], [0, 0]]) }
const frame = createGroundFrame({ anchorLat: LAT, anchorElevationM: 0, sampleGroundM: null })

describe('basement floors', () => {
  it('counts the floors the map counts, each under the last', () => {
    const d = basementDepths(4, true)
    expect(d).toHaveLength(4)
    d.reduce((a, b) => { expect(b).toBeGreaterThan(a); return b })
    expect(d[3]).toBeLessThan(18)
  })
  it('draws them as an estimate, and not where a model stands', () => {
    const features = parseOsmFeatures({ elements: [store] }), made = buildBasementFloors(features, { frame })!
    expect(made.userData).toMatchObject({ approximate: true, confidence: 'estimated' })
    const p = (made.getObjectByName('osm-basement-slabs') as unknown as { geometry: { getAttribute(n: string): { array: ArrayLike<number> } } }).geometry.getAttribute('position').array
    expect(new Set(Array.from(p).filter((_, i) => i % 3 === 2).map((z) => z.toPrecision(5))).size).toBe(4)
    expect(buildBasementFloors(features, { frame, skip: () => true })).toBeNull()
  })
  it('has nothing to say of a district with none', () => { expect(buildBasementFloors([], { frame })).toBeNull() })
})
