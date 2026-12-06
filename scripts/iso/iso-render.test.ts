import { describe, expect, it } from 'vitest'
import { clipPrism, project, renderPrisms, type Prism } from './iso-render'
import { overlap } from './geometry'
import { buildScene, type SceneId } from './scenes'
import { explainerFigure, explainerSvgFile } from './figure'

const box = (x: number, y: number, w: number, d: number, z0: number, z1: number, mat = 'w'): Prism => ({
  pts: [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], z0, z1, mat,
})

describe('projection', () => {
  it('puts higher points higher on screen and nearer the camera', () => {
    const v = { az: -78, el: 33 }
    const a = project([0, 0, 0], v), b = project([0, 0, 3], v)
    expect(b.y).toBeLessThan(a.y)
    expect(b.d).toBeLessThan(a.d)
  })
})

describe('renderPrisms', () => {
  it('is deterministic, draws top + two sides of a box and no NaN', () => {
    const r1 = renderPrisms([box(0, 0, 2, 1, 0, 1)], { az: 30, el: 30 }, 10)
    const r2 = renderPrisms([box(0, 0, 2, 1, 0, 1)], { az: 30, el: 30 }, 10)
    expect(r1.svg).toBe(r2.svg)
    expect(r1.faces).toBe(3)
    expect(r1.svg).not.toMatch(/NaN|Infinity/)
    expect(r1.svg).toMatch(/class="w0"/)
  })
  it('handles either winding the same way', () => {
    const p = box(0, 0, 1, 1, 0, 1)
    const rev = { ...p, pts: [...p.pts].reverse() }
    expect(renderPrisms([rev], { az: 20, el: 30 }).faces).toBe(3)
  })
})

describe('clipPrism', () => {
  it('cuts a box in half and marks the cut face', () => {
    const c = clipPrism(box(0, 0, 2, 2, 0, 1), 1, 0, 1)!
    expect(Math.max(...c.pts.map((p) => p[0]))).toBeCloseTo(1)
    expect(c.cutEdges!.length).toBe(1)
    expect(clipPrism(box(0, 0, 2, 2, 0, 1), 1, 0, -1)).toBeNull()
  })
  it('measures overlap depth', () => {
    expect(overlap(box(0, 0, 2, 2, 0, 1), box(1.5, 0, 2, 2, 0, 1))).toBeCloseTo(0.5)
    expect(overlap(box(0, 0, 1, 1, 0, 1), box(2, 0, 1, 1, 0, 1))).toBe(0)
  })
})

describe('scenes', () => {
  for (const id of ['clash', 'ids', 'bcf', 'flow'] as SceneId[]) {
    it(`${id}: valid viewBox, no NaN, small enough`, () => {
      const s = buildScene(id)
      const vb = s.drawing.viewBox
      expect(vb.every(Number.isFinite)).toBe(true)
      expect(vb[2]).toBeGreaterThan(100)
      expect(vb[3]).toBeGreaterThan(100)
      const fig = explainerFigure(id)
      const file = explainerSvgFile(id)
      expect(fig + file).not.toMatch(/NaN|undefined|Infinity/)
      expect(file).toMatch(/<title id=/)
      expect(fig.length).toBeLessThan(60_000)
      expect(file.length).toBeLessThan(80_000)
    })
  }
  it('clash scene finds real duct × beam overlaps', () => {
    const s = buildScene('clash')
    expect(s.legend.find((l) => l.mat === 'F')!.count).toBeGreaterThan(0)
  })
})
