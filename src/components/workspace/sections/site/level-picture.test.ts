import { describe, expect, it } from 'vitest'
import { areaOf, drawnArea, supportsOf } from './level-picture'

const platform = { x0: 0, y0: 0, x1: 76, y1: 19 }
describe('what the plan of a report shows', () => {
  it('photos all along a platform: all of it', () => { expect(areaOf([{ x: 5, y: 8 }, { x: 70, y: 9 }], platform)).toEqual({ x0: -1, y0: -1, x1: 77, y1: 20 }) })
  it('one photo in a big building: enough around to know where it is, and not the whole', () => { const a = areaOf([{ x: 300, y: 200 }], { x0: 0, y0: 0, x1: 900, y1: 500 }); expect(a).toEqual({ x0: 280, y0: 180, x1: 320, y1: 220 }) })
  it('a photo outside of what is drawn stays in the picture', () => { const a = areaOf([{ x: 90, y: 8 }], platform); expect(a.x1).toBeGreaterThan(91); expect(a.x0).toBeLessThan(90); expect(a.x1 - a.x0).toBeGreaterThan(3) })
  it('a level that only has a sheet, turned', () => {
    const a = drawnArea(null, [{ id: 's', url: null, ink: true, tall: 0.5, lines: new Float32Array(0), placement: { scale: 80, rotation: Math.PI / 2, x: 10, y: 20 }, opacity: 1 }])!
    expect([a.x0, a.y0, a.x1, a.y1].map((v) => Math.round(v))).toEqual([10, 20, 50, 100]); expect(drawnArea(null, [])).toBeNull()
  })
  it('of a bridge, its supports by their name, where they are; of a building, none', () => {
    const plan = { v: 1 as const, storey: { key: 'B', name: 'B', z: 0, n: 3 }, cut: 0, each: true as const, origin: [100, 0] as [number, number], lines: new Float32Array([0, 0, 2, 0, 0, 4, 2, 4, 10, 0, 90, 0]), of: new Uint16Array([0, 1, 2]), elements: [{ g: 'a', n: 'C1', c: 'IFCCOLUMN', part: 'P03', pk: 'PIER' }, { g: 'b', n: 'C2', c: 'IFCCOLUMN', part: 'P03', pk: 'PIER' }, { g: 'c', n: 'Deck', c: 'IFCSLAB', part: 'Span 1' }] }
    expect(supportsOf(plan)).toEqual([{ text: 'P03', x: 101, y: 2 }]); expect(supportsOf({ ...plan, each: undefined })).toEqual([]); expect(supportsOf(null)).toEqual([])
  })
})
