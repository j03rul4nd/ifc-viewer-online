import { describe, it, expect, vi } from 'vitest'
import {
  resolveLayerView, cloudCarry, applyCloudCarry, splatCarry, applySplatCarry, newLayerId,
  fitToModel, placeBeside, composeSplat, framePose, robustBox,
} from './layer-inspector'
import { measureGroundGap, terrainLift, terrainFitLift, MAX_ANCHORED_FIT_M } from './terrain-fit'
import type { PointCloudEntry } from '../pointcloud/pc-types'
import type { SplatLayerEntry } from '../../stores/splatStore'

const cloud = (over: Partial<PointCloudEntry> = {}): PointCloudEntry => ({
  id: 'pc-1', fileName: 'glories.copc.laz', fileSize: 1, format: 'copc' as PointCloudEntry['format'], status: 'ready',
  errorKey: null, progress: 100, pointCount: 1_200_000, declaredCount: null, truncated: false, streamErrorKey: null,
  visible: true, frame: { epsgCode: 'EPSG:25831', upAxis: 'z' } as unknown as PointCloudEntry['frame'],
  attributes: { color: true, intensity: true, classification: false, confidence: false },
  alignment: { rung: 'map-conversion', offset: { x: 1, y: 2, z: 3, yawDeg: 10, pitchDeg: 0, rollDeg: 0, scaleMul: 1 } } as unknown as PointCloudEntry['alignment'],
  alignedToModelId: null, fileKey: 'k1', loadedAt: 0, ...over,
})
const splat = (over: Partial<SplatLayerEntry> = {}): SplatLayerEntry => ({
  id: 'splat-1', name: 'splat.sog', count: 500_000, anchored: false, visible: true, opacity: 0.6, reveal: 1,
  transform: { position: [5, 0, -2], rotation: [0, 0.5, 0], scale: 2 }, ...over,
})
const captures = [{ id: 'cap-uuid', name: 'hospital', cameras: 120, points: 0, visible: true }]

describe('selection → panel', () => {
  const src = { clouds: [cloud()], splats: [splat()], captures }
  it('maps a cloud to a LiDAR view with every scan control', () => {
    const v = resolveLayerView({ layerKind: 'cloud', id: 'pc-1' }, src)!
    expect(v).toMatchObject({ kind: 'cloud', type: 'lidar', count: 1_200_000, countUnit: 'points', georeferenced: true })
    expect(v.sections).toMatchObject({ pointSize: true, colorMode: true, crop: 'height', gizmo: true, replaceFile: true, officialLidar: true })
  })
  it('uses the per-scan opacity over the scene default and the custom name', () => {
    const v = resolveLayerView({ layerKind: 'cloud', id: 'pc-1' }, { ...src, clouds: [cloud({ name: 'Glòries', style: { opacity: 0.3 } })] }, 0.9)!
    expect(v.opacity).toBe(0.3)
    expect(v.name).toBe('Glòries')
  })
  it('maps a splat to radius crop + floaters, no point size', () => {
    const v = resolveLayerView({ layerKind: 'splat', id: 'splat-1' }, src)!
    expect(v).toMatchObject({ kind: 'splat', type: 'splat', countUnit: 'splats', opacity: 0.6 })
    expect(v.sections).toMatchObject({ crop: 'radius', removeFloaters: true, pointSize: false, replaceFile: true })
  })
  it('maps a capture to cameras with placement only', () => {
    const v = resolveLayerView({ layerKind: 'capture', id: 'cap-uuid' }, src)!
    expect(v).toMatchObject({ kind: 'capture', type: 'colmap', count: 120, countUnit: 'cameras', opacity: null })
    expect(v.sections.replaceFile).toBe(false)
  })
  it('returns null for a layer that is gone', () => {
    expect(resolveLayerView({ layerKind: 'cloud', id: 'nope' }, src)).toBeNull()
    expect(resolveLayerView({ layerKind: 'splat', id: 'nope' }, src)).toBeNull()
  })
  it('a temporal replay cannot have its file replaced; a PLY is a plain scan', () => {
    const v = resolveLayerView({ layerKind: 'cloud', id: 'pc-1' }, { ...src, clouds: [cloud({ sourceKind: 'temporal-replay', format: 'ply' as PointCloudEntry['format'] })] })!
    expect(v.sections.replaceFile).toBe(false)
    expect(v.type).toBe('scan')
  })
})

describe('replace file keeps placement and settings', () => {
  it('cloud: up axis, offset, style, name, colour and hidden state carry over in order', () => {
    const calls: string[] = []
    const ops = {
      setUpAxis: vi.fn(() => calls.push('up')), setOffset: vi.fn(() => calls.push('offset')),
      setStyle: vi.fn(() => calls.push('style')), rename: vi.fn(() => calls.push('name')),
      setColor: vi.fn(() => calls.push('color')), setVisible: vi.fn(() => calls.push('visible')),
    }
    const old = cloud({ name: 'Site', color: 0xff0000, visible: false, style: { opacity: 0.4, pointSize: 3 } })
    const carry = cloudCarry(old)
    old.alignment!.offset.x = 99 // the carry is a copy
    applyCloudCarry('pc-2', carry, ops)
    expect(calls).toEqual(['up', 'offset', 'style', 'name', 'color', 'visible'])
    expect(ops.setOffset).toHaveBeenCalledWith('pc-2', expect.objectContaining({ x: 1, y: 2, z: 3, yawDeg: 10 }))
    expect(ops.setStyle).toHaveBeenCalledWith('pc-2', { opacity: 0.4, pointSize: 3 })
    expect(ops.setVisible).toHaveBeenCalledWith('pc-2', false)
  })
  it('cloud with nothing customised only carries the up axis and offset', () => {
    const ops = { setUpAxis: vi.fn(), setOffset: vi.fn(), setStyle: vi.fn(), rename: vi.fn(), setColor: vi.fn(), setVisible: vi.fn() }
    applyCloudCarry('pc-2', cloudCarry(cloud()), ops)
    expect(ops.setStyle).not.toHaveBeenCalled()
    expect(ops.rename).not.toHaveBeenCalled()
    expect(ops.setVisible).not.toHaveBeenCalled()
  })
  it('splat: transform, opacity and visibility carry over', () => {
    const ops = { setTransform: vi.fn(), setOpacity: vi.fn(), setVisible: vi.fn() }
    applySplatCarry('splat-2', splatCarry(splat({ visible: false })), ops)
    expect(ops.setTransform).toHaveBeenCalledWith('splat-2', { position: [5, 0, -2], rotation: [0, 0.5, 0], scale: 2 })
    expect(ops.setOpacity).toHaveBeenCalledWith('splat-2', 0.6)
    expect(ops.setVisible).toHaveBeenCalledWith('splat-2', false)
  })
  it('finds the layer a load just added', () => {
    expect(newLayerId(['a', 'b'], ['a', 'b', 'c'])).toBe('c')
    expect(newLayerId(['a'], ['a'])).toBeNull()
  })
})

describe('placement arithmetic', () => {
  const model = { min: [0, 0, 0] as [number, number, number], max: [10, 6, 10] as [number, number, number] }
  it('fit: centred on the model, floor on floor, rescaled to its plan', () => {
    const m = fitToModel({ min: [100, 50, 100], max: [102, 51, 102] }, model, true)
    expect(m.k).toBe(5)
    const t = composeSplat({ position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 }, m)
    // The layer's min corner (100,50,100) lands at: k*(100-101)+101+dx
    const minX = m.k * (100 - m.pivot[0]) + m.pivot[0] + m.delta[0]
    const floor = m.k * (50 - m.pivot[1]) + m.pivot[1] + m.delta[1]
    expect(minX).toBeCloseTo(0)
    expect(floor).toBeCloseTo(0)
    expect(t.scale).toBe(5)
  })
  it('beside: clear of the model along +X, scans keep their size', () => {
    const m = placeBeside({ min: [0, -3, 0], max: [4, 1, 4] }, model, false)
    expect(m.k).toBe(1)
    expect(0 + m.delta[0]).toBeGreaterThan(10)
    expect(-3 + m.delta[1]).toBeCloseTo(0)
  })
  it('frames a box from above and outside it', () => {
    const p = framePose(model)!
    expect(p.target).toEqual([5, 3, 5])
    expect(p.position[1]).toBeGreaterThan(6)
  })
})

describe('terrain fit', () => {
  // A flat site at terrain y = 100 with a building on it, sampled on a grid.
  const scan = (groundY: number): Float32Array => {
    const out: number[] = []
    for (let x = 0; x < 40; x++) for (let z = 0; z < 40; z++) {
      out.push(x, groundY, z)
      if (x > 10 && x < 20 && z > 10 && z < 20) out.push(x, groundY + 12, z) // roof
    }
    return new Float32Array(out)
  }
  const terrain = (): number => 100
  it.each([
    ['ellipsoidal heights, 49.6 m too low', 50.4, 49.6],
    ['local datum, 3.2 m too low', 96.8, 3.2],
  ])('%s → lifted by the gap', (_label, y, lift) => {
    const gap = measureGroundGap(scan(y), terrain)!
    expect(gap.median).toBeCloseTo(-lift, 1)
    expect(terrainLift(gap)).toBeCloseTo(lift, 1)
    expect(measureGroundGap(scan(y + terrainLift(gap)), terrain)!.median).toBeCloseTo(0, 1)
  })
  it('a scan on the ground or above it is left alone', () => {
    expect(terrainLift(measureGroundGap(scan(100.2), terrain))).toBe(0)
    expect(terrainLift(measureGroundGap(scan(108), terrain))).toBe(0)
  })
  it('one stray point under the ground does not drag the measurement', () => {
    const s = Array.from(scan(100))
    s.push(5, 20, 5)
    expect(measureGroundGap(new Float32Array(s), terrain)!.median).toBeCloseTo(0, 1)
  })
  it('a scan placed by the IFC/scene anchor slightly under the terrain is set on it (Glòries −1.55, Pont du Gard −0.67)', () => {
    for (const rung of ['scene-anchor', 'local', 'manual', 'shared-crs']) {
      expect(terrainFitLift(rung, measureGroundGap(scan(98.45), terrain))).toBeCloseTo(1.55, 1)
      expect(terrainFitLift(rung, measureGroundGap(scan(99.33), terrain))).toBeCloseTo(0.67, 1)
    }
  })
  it('an anchored scan far below the terrain is misplaced, not fitted; a georeferenced one is', () => {
    const deep = measureGroundGap(scan(100 - MAX_ANCHORED_FIT_M - 10), terrain)
    expect(terrainFitLift('scene-anchor', deep)).toBe(0)
    expect(terrainFitLift('map-conversion', deep)).toBeCloseTo(MAX_ANCHORED_FIT_M + 10, 1)
  })
  it('an anchored scan floating above the terrain (noisy header floor) is set down; a georeferenced one keeps its height', () => {
    const floating = measureGroundGap(scan(109.47), terrain)
    expect(terrainFitLift('scene-anchor', floating)).toBeCloseTo(-9.47, 1)
    expect(terrainFitLift('map-conversion', floating)).toBe(0)
    expect(terrainFitLift('scene-anchor', measureGroundGap(scan(100.3), terrain))).toBe(0)
  })
  it('a scan mostly outside the loaded terrain tile is never lifted', () => {
    const partial = (x: number): number | null => (x < 12 ? 100 : null)
    const gap = measureGroundGap(scan(98), (x) => partial(x))
    expect(gap).not.toBeNull()
    expect(terrainFitLift('scene-anchor', gap)).toBe(0)
    expect(terrainFitLift('map-conversion', gap)).toBe(0)
    expect(terrainFitLift('scene-anchor', null)).toBe(0)
  })
  it('no terrain under the scan → no verdict', () => {
    expect(measureGroundGap(scan(0), () => null)).toBeNull()
  })
})

describe('robust box', () => {
  it('ignores noise points far above and below the scan', () => {
    const pts: number[] = []
    for (let i = 0; i < 1000; i++) pts.push(i % 100, 10 + (i % 7), Math.floor(i / 100))
    pts.push(50, -190, 5, 50, 320, 5) // multipath + a bird
    const b = robustBox(pts)!
    expect(b.min[1]).toBeGreaterThanOrEqual(10)
    expect(b.max[1]).toBeLessThanOrEqual(16)
    // Beside the model, the floor now lands on the model floor, not 186 m up.
    const m = placeBeside(b, { min: [0, 0, 0], max: [10, 6, 10] }, false)
    expect(b.min[1] + m.delta[1]).toBeCloseTo(0)
    expect(Math.abs(m.delta[1])).toBeLessThan(20)
  })
})

describe('floor re-seat (header floor polluted by noise)', () => {
  it('a Barcelona tile seated 186 m above the model by its noisy header comes down', async () => {
    const { floorReseat } = await import('./terrain-fit')
    expect(floorReseat('manual', 0, 184.5, -1.3)).toBeCloseTo(-185.8)
    expect(floorReseat('geographic', 0, -40, 0)).toBe(40)
  })
  it('leaves surveyed rungs, small gaps and user placements alone', async () => {
    const { floorReseat } = await import('./terrain-fit')
    expect(floorReseat('map-conversion', 0, 184, 0)).toBe(0)
    expect(floorReseat('manual', 0, 1.5, 0)).toBe(0)
    expect(floorReseat('manual', 3, 184, 0)).toBe(0)
  })
})

describe('terrain fit waits for real relief', async () => {
  const { isFittableGround, PLACEHOLDER_SPREAD_M } = await import('./terrain-fit')
  const grid = (): number[] => {
    const out: number[] = []
    for (let x = 0; x < 40; x++) for (let z = 0; z < 40; z++) out.push(x, 10, z)
    return out
  }
  it('reports the spread of the terrain read under the scan', () => {
    const flat = measureGroundGap(grid(), () => 0)!
    expect(flat.terrainSpread).toBe(0)
    const sloped = measureGroundGap(grid(), (x) => x * 0.1)!
    expect(sloped.terrainSpread!).toBeGreaterThan(1)
  })
  it('does not fit to the flat placeholder while the relief is on', () => {
    const flat = measureGroundGap(grid(), () => 0)
    expect(isFittableGround(flat, true)).toBe(false)
    expect(isFittableGround(flat, false)).toBe(true)
    expect(isFittableGround(measureGroundGap(grid(), (x) => x * PLACEHOLDER_SPREAD_M), true)).toBe(true)
    expect(isFittableGround(null, false)).toBe(false)
  })
})
