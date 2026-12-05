import { describe, expect, it } from 'vitest'
import {
  buildCorridors, isForest, localFrame, planVegetation, poissonDisk, sampleCover, slopeAspect, southness, speciesAt,
  toLocal, VEGETATION_CONFIG, WC, OSM_COVER, type LandcoverGrid, type TerrainProbe,
} from './ski-vegetation'
import { fillGaps, groundShade } from './ski-ground'

describe('fillGaps', () => {
  it('fills unknown cells from known neighbours and leaves known ones alone', () => {
    const h = new Float32Array([0, 5, 0, 0, 0, 0])
    fillGaps(h, new Uint8Array([0, 1, 0, 0, 0, 0]), 3, 2)
    expect(Array.from(h)).toEqual([5, 5, 5, 5, 5, 5])
    const h2 = new Float32Array([1, 0, 3])
    fillGaps(h2, new Uint8Array([1, 0, 1]), 3, 1)
    expect(h2[0]).toBe(1); expect(h2[2]).toBe(3); expect([1, 3]).toContain(h2[1])
  })
})

const BOUNDS = [1.6, 42.5, 1.62, 42.51] as const
/** Uniform OSM wood ∩ WorldCover tree raster, full tree share. */
function forestGrid(w = 40, h = 20): LandcoverGrid {
  const data = new Uint8Array(w * h * 3)
  for (let i = 0; i < w * h; i++) { data[i * 3] = WC.tree; data[i * 3 + 1] = OSM_COVER.wood; data[i * 3 + 2] = 255 }
  return { width: w, height: h, bounds: BOUNDS, data, stride: 3 }
}
const flat = (m: number): TerrainProbe => ({ elevationM: () => m })
const frame = localFrame((BOUNDS[0] + BOUNDS[2]) / 2, (BOUNDS[1] + BOUNDS[3]) / 2)
const noCorridors = { blocked: () => false }
const caps = { trees: 100000, scrub: 100, rocks: 100 }

describe('poissonDisk', () => {
  it('is deterministic per seed and keeps the minimum spacing', () => {
    const a = poissonDisk(100, 7, 42)
    const b = poissonDisk(100, 7, 42)
    expect(a).toEqual(b)
    expect(poissonDisk(100, 7, 43)).not.toEqual(a)
    expect(a.length).toBeGreaterThan(80)
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      expect(Math.hypot(a[i][0] - a[j][0], a[i][1] - a[j][1])).toBeGreaterThanOrEqual(7 - 1e-9)
    }
  })
})

describe('planVegetation', () => {
  it('gives the same plan for the same input', () => {
    const input = { grid: forestGrid(), corridors: noCorridors, frame, terrain: flat(1900), focus: { x: 0, y: 0 }, nearM: 400, caps }
    const a = planVegetation(input)
    const b = planVegetation(input)
    expect(a.trees.length).toBeGreaterThan(100)
    expect(b.trees).toEqual(a.trees)
  })

  it('keeps every tree out of the piste / lift corridor', () => {
    const run: Array<[number, number]> = [[BOUNDS[0], 42.505], [BOUNDS[2], 42.505]]
    const corridors = buildCorridors([run], frame, VEGETATION_CONFIG.corridorM)
    const plan = planVegetation({ grid: forestGrid(), corridors, frame, terrain: flat(1900), focus: { x: 0, y: 0 }, nearM: 400, caps })
    expect(plan.trees.length).toBeGreaterThan(100)
    const [, ry] = toLocal(frame, 1.61, 42.505)
    for (const t of plan.trees) {
      const [, y] = toLocal(frame, t.lon, t.lat)
      expect(Math.abs(y - ry)).toBeGreaterThanOrEqual(VEGETATION_CONFIG.corridorM - 0.01)
    }
    // And trees do grow just outside it.
    expect(plan.trees.some((t) => Math.abs(toLocal(frame, t.lon, t.lat)[1] - ry) < 60)).toBe(true)
  })

  it('respects the caps and plants nothing above the tree line', () => {
    const p = planVegetation({ grid: forestGrid(), corridors: noCorridors, frame, terrain: flat(1900), focus: { x: 0, y: 0 }, nearM: 400, caps: { trees: 50, scrub: 0, rocks: 0 } })
    expect(p.trees.length).toBe(50)
    const high = planVegetation({ grid: forestGrid(), corridors: noCorridors, frame, terrain: flat(2600), focus: { x: 0, y: 0 }, nearM: 400, caps })
    expect(high.trees.length).toBe(0)
  })

  it('chooses species by elevation', () => {
    const at = (m: number) => planVegetation({ grid: forestGrid(), corridors: noCorridors, frame, terrain: flat(m), focus: { x: 0, y: 0 }, nearM: 400, caps }).trees
    expect(at(1500).every((t) => t.species === 'sylvestris')).toBe(true)
    expect(at(2000).every((t) => t.species === 'uncinata')).toBe(true)
    const kr = at(2320)
    expect(kr.length).toBeGreaterThan(0)
    expect(kr.every((t) => t.species === 'krummholz')).toBe(true)
    // Krummholz is sparse compared with closed forest.
    expect(kr.length).toBeLessThan(at(2000).length * 0.4)
  })
})

describe('speciesAt', () => {
  it('lifts the tree line ~100 m on south-facing slopes', () => {
    const c = VEGETATION_CONFIG
    expect(speciesAt(c.forestLineM + 50, 0, 0.99)).toBeNull()
    expect(speciesAt(c.forestLineM + 50, 1, 0.99)).toBe('uncinata')
    expect(speciesAt(c.treeLineM + 50, 1, 0)).toBe('krummholz')
    expect(speciesAt(c.treeLineM + 50, -1, 0)).toBeNull()
  })

  it('southness / slopeAspect agree on a slope falling to the south', () => {
    // Elevation rises to the north → downslope bearing ~180°.
    const probe: TerrainProbe = { elevationM: (_lon, lat) => 2000 + (lat - 42.505) * 110574 * 0.5 }
    const sa = slopeAspect(probe, frame, 1.61, 42.505, 2000)
    expect(sa.slope).toBeCloseTo(26.6, 0)
    expect(Math.abs(sa.aspect - 180)).toBeLessThan(1)
    expect(southness(sa.aspect, sa.slope)).toBeCloseTo(1, 3)
  })
})

describe('land cover', () => {
  it('forest needs WorldCover trees and OSM wood (or a high tree share)', () => {
    expect(isForest({ wc: WC.tree, osm: OSM_COVER.wood, tree: 0.2 })).toBe(true)
    expect(isForest({ wc: WC.tree, osm: 0, tree: 0.2 })).toBe(false)
    expect(isForest({ wc: WC.tree, osm: 0, tree: 0.9 })).toBe(true)
    expect(isForest({ wc: WC.grass, osm: OSM_COVER.wood, tree: 0.9 })).toBe(false)
    expect(sampleCover(forestGrid(), 0, 0)).toEqual({ wc: 0, osm: 0, tree: 0 })
  })
})

describe('groundShade', () => {
  const north = { northX: 0, northZ: -1 }
  it('darkens and greys steep faces, leaves flat snow bright', () => {
    const flatS = groundShade({ nx: 0, ny: 1, nz: 0, ...north })
    const s = Math.sin((50 * Math.PI) / 180); const c = Math.cos((50 * Math.PI) / 180)
    const steep = groundShade({ nx: 0, ny: c, nz: s, ...north }) // 50° facing south (+z)
    expect(flatS[0]).toBeGreaterThan(0.7)
    expect(steep[0]).toBeLessThan(flatS[0] * 0.75)
  })
  it('north faces are darker than south faces', () => {
    const s = Math.sin((25 * Math.PI) / 180); const c = Math.cos((25 * Math.PI) / 180)
    const southFace = groundShade({ nx: 0, ny: c, nz: s, ...north })
    const northFace = groundShade({ nx: 0, ny: c, nz: -s, ...north })
    expect(northFace[0]).toBeLessThan(southFace[0])
  })
})
