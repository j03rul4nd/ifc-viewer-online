import { describe, expect, it } from 'vitest'
import { latLonToNormalized, metresToNormalized, normalizedToLatLon } from '../geo-math'
import { resolveFeatureStyle, type OsmFeature } from '../osm-features'
import { createGroundFrame } from '../ground-frame'
import { waterLevelAt } from '../water-bed'
import { tileGround } from './tile-ground'

const LAT = 31.22, LON = 121.5
const O = latLonToNormalized(LAT, LON), K = metresToNormalized(LAT)
const box = (id: string, kind: 'water' | 'green', x0: number, y0: number, x1: number, y1: number): OsmFeature => ({
  id, kind, height: { heightM: 0, minHeightM: 0, estimated: true }, style: resolveFeatureStyle(kind, {}),
  ring: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => normalizedToLatLon(O.nx + x * K, O.ny + y * K)),
})
const rect = (x: number, y: number, half: number) =>
  [O.nx + (x - half) * K, O.ny + (y - half) * K, O.nx + (x + half) * K, O.ny + (y + half) * K] as const

describe('what lies on a map tile', () => {
  const river = box('r', 'water', -200, -20_000, 200, 20_000), park = box('p', 'green', 3000, -1500, 6000, 1500)
  const frame = createGroundFrame({ anchorLat: LAT })
  const g = tileGround(waterLevelAt([river, park], frame, () => 0), [river, park])
  const wet = (r: ReturnType<typeof rect>) => { const n = g.near(...r); return !!n && g.touches(...r, n) }

  it('finds the river in a tile that none of its corners is in', () => {
    expect(wet(rect(0, 0, 100))).toBe(true)
    expect(wet(rect(500, 0, 600))).toBe(true)
    expect(wet(rect(2000, 0, 500))).toBe(false)
  })

  it('names the same water the same way whatever else was loaded, and another level otherwise', () => {
    const pond = box('q', 'water', 9000, 0, 9100, 100)
    const again = (level: number) => tileGround(waterLevelAt([pond, river], frame, () => level), [pond, river]).near(...rect(0, 0, 100))!.key
    expect(again(0)).toBe(g.near(...rect(0, 0, 100))!.key)
    expect(again(1)).not.toBe(again(0))
  })

  it('finds the park, its middle too, and nothing beside it', () => {
    expect(g.covered(...rect(4500, 0, 100))).toBe(true)
    expect(g.covered(...rect(-5000, 0, 600))).toBe(false)
  })

  it('has no water without a level', () => {
    expect(tileGround(null, [park]).near(...rect(0, 0, 100))).toBeNull()
  })
})
