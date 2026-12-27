import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildLakeBanks, MAX_REEDS, shoreReeds } from './lake-banks'
import { latLonToNormalized } from './geo-math'
import type { OsmFeature } from './osm-features'

describe('reeds along a natural bank', () => {
  const a = { x: 0, y: 0 }, b = { x: 60, y: 0 }
  it('stand at the line and in the water, not back in the meadow', () => {
    const all = shoreReeds(a, b, 0.95, 'k')
    expect(all.length).toBeGreaterThan(40)
    for (const r of all) { expect(r.y).toBeGreaterThan(-0.5); expect(r.y).toBeLessThan(2.2) }
  })
  it('come in patches, fewer along a lawn, none where there is none', () => {
    const lawn = shoreReeds(a, b, 0.18, 'k')
    expect(lawn.length).toBeLessThan(shoreReeds(a, b, 0.6, 'k').length / 2)
    expect(shoreReeds(a, b, 0, 'k')).toHaveLength(0)
    expect(shoreReeds(a, b, 0.6, 'k')).toEqual(shoreReeds(a, b, 0.6, 'k'))
  })
})

describe('the banks of a lake', () => {
  const LAT = 45.9, LON = 6.13, c = latLonToNormalized(LAT, LON)
  const ll = (x: number, y: number) => ({ lat: LAT + y / 111_320, lon: LON + x / (111_320 * Math.cos((LAT * Math.PI) / 180)) })
  const area = (id: string, kind: OsmFeature['kind'], pts: number[][], style = {}, widthM?: number): OsmFeature =>
    ({ id, kind, ring: pts.map(([x, y]) => ll(x, y)), height: { heightM: 0, minHeightM: 0, estimated: true }, style: { roofShape: 'flat', roofHeightM: 0, ...style }, widthM })
  // Water north of y = 0, a wood behind the shore, a path down to it at x = 100.
  const shoreLine = { edges: [{ a: { x: 0, y: 0 }, b: { x: 200, y: 0 } }], ox: c.nx, oy: c.ny } as never
  const opts = { anchorLat: LAT, anchorLon: LON, quality: 'detailed' as const, waterLevelM: (_x: number, ny: number) => (ny > c.ny ? 0 : null), shoreLine }
  const wood = area('g', 'green', [[-50, -80], [250, -80], [250, 1], [-50, 1]], { cover: 'forest' })
  const count = (g: THREE.Group | null) => (g?.children[0] as THREE.InstancedMesh | undefined)?.count ?? 0

  it('leaves the way to the water open', () => {
    const all = buildLakeBanks([wood], opts), path = buildLakeBanks([wood, area('r', 'road', [[100, -40], [100, 5]], {}, 6)], opts)
    expect(count(all)).toBeGreaterThan(50)
    expect(count(path)).toBeLessThan(count(all))
    expect(count(all)).toBeLessThanOrEqual(MAX_REEDS)
    expect(all!.userData.illustrative).toBe(true)
  })
  it('is not brought down by a way with a corner on the other side of the world', () => {
    const lost = area('r', 'road', [[100, -40], [100, 5]], {}, 6)
    lost.ring = [...lost.ring!, { lat: 0, lon: 0 }, { lat: -40, lon: 170 }, { lat: 60, lon: -120 }]
    const t = performance.now(), all = buildLakeBanks([wood, lost], opts)
    expect(count(all)).toBeGreaterThan(50)
    expect(count(all)).toBeLessThan(count(buildLakeBanks([wood], opts)))
    expect(performance.now() - t).toBeLessThan(1500)
  })
  it('grows none by the sea nor at a built edge', () => {
    const sea = { edges: [{ a: { x: 0, y: 0 }, b: { x: 200, y: 0 }, sea: true }], ox: c.nx, oy: c.ny } as never
    expect(buildLakeBanks([wood], { ...opts, shoreLine: sea })).toBeNull()
    expect(buildLakeBanks([area('b', 'building', [[0, -30], [200, -30], [200, 0], [0, 0]])], opts)).toBeNull()
  })
})
