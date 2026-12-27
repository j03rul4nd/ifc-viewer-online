import { describe, expect, it } from 'vitest'
import { crownBase, crownRadiusFor, nearestTrees, nearTreeGeometry, shadeCrown, trunkRadiusM } from './tree-crowns'
import { canopyGeometry } from './tree-geometry'
import type { TreeShape } from './feature-variation'

const SHAPES: TreeShape[] = ['broadleaf', 'needleleaf', 'columnar', 'palm', 'pine']

describe('near trees', () => {
  it.each(SHAPES)('builds %s inside the tree it stands for, for about 200 triangles', (shape) => {
    const g = nearTreeGeometry(shape)
    const p = g.getAttribute('position'), part = g.getAttribute('aPart')
    expect(p.count / 3).toBeLessThan(260)
    let leaves = 0
    for (let i = 0; i < p.count; i++) {
      expect(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))).toBe(true)
      expect(Math.hypot(p.getX(i), p.getY(i))).toBeLessThan(1.05)
      expect(p.getZ(i)).toBeLessThan(1.12)
      if (part.getX(i) > 0) leaves++
    }
    expect(leaves).toBeGreaterThan(p.count / 3)
  })

  it('leaves a street tree a clear trunk to walk under', () => {
    expect(crownBase('broadleaf') * 8).toBeGreaterThan(2)
    expect(crownBase('broadleaf') * 8).toBeLessThan(3)
    const r = trunkRadiusM(3, 8, 'broadleaf')
    expect(r).toBeGreaterThan(0.12)
    expect(r).toBeLessThan(0.22)
  })

  it('does not let a crown nobody measured become a parasol', () => {
    expect(crownRadiusFor(5, 6, 'broadleaf', false)).toBeLessThan(2.4)
    expect(crownRadiusFor(3, 8, 'broadleaf', true)).toBe(3)
    expect(crownRadiusFor(4, 8, 'palm', false)).toBe(4)
  })

  it('takes the nearest and never more than the cap', () => {
    const xyz = new Float64Array(3 * 400)
    for (let i = 0; i < 400; i++) xyz[i * 3] = i * 0.25
    const few = nearestTrees(xyz, [0, 0, 0], 100, 90)
    expect(few.picked.length).toBeLessThanOrEqual(100)
    expect(Math.max(...few.picked)).toBeLessThan(100)
    expect(few.radiusM).toBeLessThan(25)
    const all = nearestTrees(xyz, [0, 0, 0], 1000, 60)
    expect(all.radiusM).toBeCloseTo(60, 0)
    expect(all.picked.length).toBeLessThanOrEqual(400)
  })

  it('hands them over nearest first', () => {
    const xyz = new Float64Array([30, 0, 0, 5, 0, 0, 18, 0, 0])
    expect(nearestTrees(xyz, [0, 0, 0], 50, 60).picked).toEqual([1, 2, 0])
  })

  it('has every tree it will show ready before it shows', () => {
    const xyz = new Float64Array([10, 0, 0, 40, 0, 0, 200, 0, 0])
    const { radiusM, picked } = nearestTrees(xyz, [0, 0, 0], 50, 60)
    expect(picked).toEqual([0, 1])
    expect(radiusM).toBeGreaterThan(40)
  })

  it('shades the unlit crown from below', () => {
    const g = shadeCrown(canopyGeometry('broadleaf'))
    const p = g.getAttribute('position'), c = g.getAttribute('color')
    const at = (test: (z: number) => boolean) => {
      let sum = 0, n = 0
      for (let i = 0; i < p.count; i++) if (test(p.getZ(i))) { sum += c.getY(i); n++ }
      return sum / n
    }
    expect(at((z) => z > 0.8)).toBeGreaterThan(at((z) => z < 0.2) * 1.3)
  })
})
