import { describe, expect, it } from 'vitest'
import { createGroundFrame } from './ground-frame'
import { latLonToNormalized, metresToNormalized, normalizedToLatLon } from './geo-math'
import { resolveFeatureStyle } from './osm-features'
import type { OsmFeature } from './osm-features'
import { buildSurfaceLayer, waterLevelM } from './osm-scene'
import { openWaterLevelAt, seaDatumM, waterLevelAt } from './water-bed'

const LAT = 60.17, LON = 24.95
const O = latLonToNormalized(LAT, LON), K = metresToNormalized(LAT)
const at = (x: number, y: number): [number, number] => [O.nx + x * K, O.ny + y * K]
const box = (x0: number, y0: number, x1: number, y1: number) =>
  [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => normalizedToLatLon(...at(x, y)))
const feature = (id: string, kind: 'water' | 'green', ring: OsmFeature['ring'], more: Partial<OsmFeature> = {}): OsmFeature => ({
  id, kind, ring, height: { heightM: 0, minHeightM: 0, estimated: true },
  style: resolveFeatureStyle(kind, kind === 'water' ? { natural: 'water' } : { landuse: 'grass' }), ...more,
})
/** Ground by metres east and north of the site. */
const frameOf = (groundM: (x: number, y: number) => number) => createGroundFrame({
  anchorLat: LAT, sampleGroundM: (nx, ny) => groundM((nx - O.nx) / K, (ny - O.ny) / K),
})
const levels = (fs: OsmFeature[], frame: ReturnType<typeof frameOf>) =>
  waterLevelAt(fs, frame, (ring, isSea) => waterLevelM(ring, frame, isSea))

describe('the ground drawn under the water', () => {
  // A river 200 m wide with a barge in its elevation: 5 m of steel mid-stream.
  const river = feature('r', 'water', box(-100, -400, 100, 400), { holes: [box(-20, 100, 20, 140)] })
  const barge = (x: number, y: number) => (Math.abs(x) < 15 && Math.abs(y) < 60 ? 5 : 0)

  it('has a level wherever there is water, and none on land or an island', () => {
    const at0 = levels([river], frameOf(barge))!
    expect(at0(...at(0, 0))).toBe(0)
    expect(at0(...at(0, 120))).toBeNull()
    expect(at0(...at(130, 0))).toBeNull()
    const open = openWaterLevelAt(at0, frameOf(barge), 10)
    expect(open(...at(95, 0))).toBeNull() // the last step before the bank
    expect(open(...at(80, 0))).toBe(0)
  })

  it('leaves a river that comes down a valley alone: its polygon is not one level', () => {
    const steep = (_x: number, y: number) => (y + 400) * 0.03
    expect(levels([river], frameOf(steep))).toBeNull()
  })

  it('keeps a park mapped over the water below it', () => {
    const frame = frameOf(barge)
    const park = feature('g', 'green', box(-60, -200, 60, 200))
    const mesh = buildSurfaceLayer([river, park], 'green', {
      anchorLat: LAT, quality: 'simple', sampleGroundM: (nx, ny) => barge((nx - O.nx) / K, (ny - O.ny) / K),
    })!.object
    const pos = mesh.geometry.getAttribute('position')
    let over = -Infinity
    for (let i = 0; i < pos.count; i++) if (Math.abs((pos.getY(i) - O.ny) / K) < 50) over = Math.max(over, pos.getZ(i))
    expect(over).toBeLessThan(frame.zAtElevationM(0))
  })
})

describe('the sea\'s level in the elevation\'s own datum', () => {
  const sea = feature('s', 'water', box(-600, -600, 600, 600), { isSea: true })
  it('is 0 where the elevation agrees, ships and all', () => {
    expect(seaDatumM([sea], frameOf(() => 0.3))).toBe(0)
    // Port Vell: a third of the basin reads as decks and terminal roofs.
    expect(seaDatumM([sea], frameOf((x) => (x > 200 ? 9 : 1)))).toBe(0)
  })
  it('is what the water reads where heights come from the ellipsoid', () => {
    expect(seaDatumM([sea], frameOf((x, y) => 17.2 + Math.sin(x + y) * 0.6))).toBeCloseTo(16.7, 0)
  })
  it('is 0 with no relief, and with no sea', () => {
    expect(seaDatumM([sea], createGroundFrame({ anchorLat: LAT }))).toBe(0)
    expect(seaDatumM([feature('r', 'water', box(-100, -400, 100, 400))], frameOf(() => 40))).toBe(0)
  })
})
