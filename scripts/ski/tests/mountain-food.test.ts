import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error untyped local .mjs helper
import { isMountainFood, landuseAreas, MOUNTAIN_MIN_ELE_M, VILLAGE_CLEARANCE_M } from '../osm-geom.mjs'

// A 2 km square ski area and a 300 m village square at its south-west corner (lon/lat).
const sq = (x0: number, y0: number, d: number) => [[x0, y0], [x0 + d, y0], [x0 + d, y0 + d], [x0, y0 + d], [x0, y0]]
const way = (landuse: string, ring: number[][]) => ({ type: 'way', tags: { landuse }, geometry: ring.map(([lon, lat]) => ({ lon, lat })) })
const areas = landuseAreas([way('winter_sports', sq(1.6, 42.5, 0.025)), way('residential', sq(1.58, 42.49, 0.004))])

describe('mountain restaurants and cafés', () => {
  it('reads the ski-area and village rings', () => {
    expect(areas.ski).toHaveLength(1)
    expect(areas.village).toHaveLength(1)
  })

  it('keeps food inside the ski area, away from the village', () => {
    expect(isMountainFood([1.612, 42.512], null, areas)).toBe(true)
  })

  it('drops village bars outside the ski area and below the threshold', () => {
    expect(isMountainFood([1.59, 42.495], null, areas)).toBe(false)
    expect(isMountainFood([1.59, 42.495], MOUNTAIN_MIN_ELE_M - 100, areas)).toBe(false)
  })

  it('keeps high huts outside the polygon by elevation', () => {
    expect(isMountainFood([1.65, 42.56], MOUNTAIN_MIN_ELE_M + 50, areas)).toBe(true)
  })

  it(`needs ${VILLAGE_CLEARANCE_M} m from built-up land even inside the ski area`, () => {
    const near = landuseAreas([way('winter_sports', sq(1.6, 42.5, 0.025)), way('residential', sq(1.61, 42.51, 0.001))])
    // ~80 m east of the village square's east edge.
    expect(isMountainFood([1.612, 42.5105], null, near)).toBe(false)
    expect(isMountainFood([1.62, 42.52], null, near)).toBe(true)
  })

  it('the shipped snapshot has no more than 30 restaurants and cafés', () => {
    const fc = JSON.parse(readFileSync(join(__dirname, '../../../public/models/ski/grandvalira-pois.geojson'), 'utf8')) as { features: Array<{ properties: { kind: string } }> }
    const n = fc.features.filter((f) => f.properties.kind === 'restaurant' || f.properties.kind === 'cafe').length
    expect(n).toBeGreaterThan(10)
    expect(n).toBeLessThanOrEqual(30)
  })
})
