import { describe, expect, it } from 'vitest'
import { latLonToNormalized, metresToNormalized, normalizedToLatLon } from '../geo-math'
import { resolveFeatureStyle, type OsmFeature } from '../osm-features'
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
  const inRiver = (nx: number) => (Math.abs(nx - O.nx) < 200 * K ? 0 : null)
  const g = tileGround(inRiver, [river, park])

  it('finds the river in a tile that none of its corners is in', () => {
    expect(g.touches(...rect(0, 0, 100))).toBe(true)
    expect(g.touches(...rect(500, 0, 600))).toBe(true)
    expect(g.touches(...rect(2000, 0, 500))).toBe(false)
  })

  it('finds the park, its middle too, and nothing beside it', () => {
    expect(g.covered(...rect(4500, 0, 100))).toBe(true)
    expect(g.covered(...rect(-5000, 0, 600))).toBe(false)
  })

  it('has no water without a level', () => {
    expect(tileGround(null, [park]).touches(...rect(0, 0, 100))).toBe(false)
  })
})
