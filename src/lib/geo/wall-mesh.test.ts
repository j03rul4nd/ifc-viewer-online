import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildWallLayer, heldWalls } from './wall-mesh'
import { heldGround, readHeld, wallLine, wallSpec } from './wall-plan'
import { resolveFeatureStyle, type LatLonPoint, type OsmFeature } from './osm-features'

const LAT = 41.39, LON = 2.17, kLon = 111_320 * Math.cos((LAT * Math.PI) / 180)
const at = (x: number, y: number): LatLonPoint => ({ lat: LAT + y / 111_320, lon: LON + x / kLon })
const H = { heightM: 1, minHeightM: 0, estimated: true }
const barrier = (id: string, tags: Record<string, string>, pts: LatLonPoint[]): OsmFeature => ({ id, kind: 'barrier', ring: pts, widthM: 0.3, height: H, style: resolveFeatureStyle('barrier', tags) })
const OPTS = { anchorLat: LAT, anchorLon: LON }

function extent(features: OsmFeature[], name = 'osm-barriers'): { low: number; top: number; wide: number } {
  const e = { low: Infinity, top: -Infinity, wide: 0 }
  buildWallLayer(features, OPTS)!.object.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || m.name !== name) return
    const p = m.geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++) { e.low = Math.min(e.low, p.getZ(i)); e.top = Math.max(e.top, p.getZ(i)); e.wide = Math.max(e.wide, Math.abs(p.getY(i))) }
  })
  return e
}

describe('walls and fences', () => {
  it('draws an untagged fence inside a park at knee height, and its boundary railing tall', () => {
    const park: OsmFeature = { id: 'r1', kind: 'green', ring: [at(-100, -100), at(100, -100), at(100, 100), at(-100, 100)], height: H, style: resolveFeatureStyle('green', { leisure: 'park' }) }
    const top = (y: number): number => extent([park, barrier('w1', { barrier: 'fence' }, [at(-20, y), at(20, y)])]).top
    expect(top(0)).toBeCloseTo(0.75, 1)
    expect(top(99)).toBeCloseTo(2.0, 1)
  })
  it('gives a wall a body and a coping, and says whose its height is', () => {
    const e = extent([barrier('w2', { barrier: 'wall', height: '2.5' }, [at(0, 0), at(30, 0)])])
    expect(e.top).toBeCloseTo(2.59, 1)
    expect(e.wide).toBeCloseTo(0.19, 1)
    const info = (tags: Record<string, string>): unknown => buildWallLayer([barrier('w', tags, [at(0, 0), at(30, 0)])], OPTS)!.object.userData.walls[0]
    expect(info({ barrier: 'wall', height: '2.5' })).toMatchObject({ heightM: 2.5, estimated: false })
    expect(info({ barrier: 'wall' })).toMatchObject({ heightM: 2, estimated: true })
  })
  it('is made of what the map says', () => {
    const p = (tags: Record<string, string>): string => wallSpec(resolveFeatureStyle('barrier', tags), 'w1').pattern
    expect(p({ barrier: 'wall', wall: 'noise_barrier' })).toBe('acoustic')
    expect(p({ barrier: 'wall', wall: 'noise_barrier', material: 'brick' })).toBe('brick')
    expect(p({ barrier: 'wall', wall: 'gabion' })).toBe('gabion')
    expect(p({ barrier: 'fence', fence_type: 'chain_link' })).toBe('chain')
    expect(p({ barrier: 'fence', fence_type: 'wood' })).toBe('boards')
  })
  it('fences a substation nobody drew a fence round, once', () => {
    const yard = (fenced?: boolean): OsmFeature => ({ id: 'w9', kind: 'furniture', ring: [at(0, 0), at(40, 0), at(40, 30), at(0, 30)], height: H, style: { roofShape: 'flat', roofHeightM: 0, infra: { kind: 'substation', fenced } } })
    expect(buildWallLayer([yard()], OPTS)!.count).toBe(1)
    expect(buildWallLayer([yard(true)], OPTS)).toBeNull()
  })
})

describe('a retaining wall', () => {
  // Ground that climbs 3 m over 12 m, as a raster has it: the wall is in the middle.
  const slope = (_x: number, y: number): number => 50 + Math.max(0, Math.min(3, (y + 6) / 4))
  const line = wallLine([{ x: -30, y: 0 }, { x: 30, y: 0 }], 4)

  it('knows its high side and how much it holds', () => {
    const h = readHeld(line, slope, 5.5)!
    expect(h.side).toBe(1)
    expect(h.dropM).toBeGreaterThan(2)
    expect(readHeld(wallLine([{ x: 30, y: 0 }, { x: -30, y: 0 }], 4), slope, 5.5)!.side).toBe(-1)
  })
  it('gives the step back to the ground, and only there', () => {
    const g = heldGround([readHeld(line, slope, 5.5)!], 2)!
    expect(g(0, 1.5, slope(0, 1.5)) - g(0, -1.5, slope(0, -1.5))).toBeGreaterThan(2)
    expect(g(0, 8, slope(0, 8))).toBe(slope(0, 8))
    expect(g(40, 0, slope(40, 0))).toBe(slope(40, 0))
    expect(heldGround([readHeld(line, () => 50, 5.5)!], 2)).toBeNull()
  })
  it('is read in the frame of the scene', () => {
    expect(heldWalls([barrier('w1', { barrier: 'retaining_wall' }, [at(-30, 0), at(30, 0)])], () => 10, LAT, LON)).toHaveLength(1)
  })
})
