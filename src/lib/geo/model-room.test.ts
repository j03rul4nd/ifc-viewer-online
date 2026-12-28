import { describe, expect, it } from 'vitest'
import { roomForModels } from './model-room'

const M = 1 / 30_000_000
const rect = (x: number, y: number, w: number, d: number) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].map(([a, b]) => ({ x: a * M, y: b * M }))
const metres = (b: { minNx: number; maxNx: number; minNy: number; maxNy: number }) => [b.minNx, b.maxNx, b.minNy, b.maxNy].map((v) => +(v / M).toFixed(2))

describe('the room the quick city leaves for models', () => {
  it('is the plan of the model, a little less, so that a neighbour on its party wall stays', () => {
    const [box] = roomForModels([rect(100, 50, 12, 15)], M)
    const [x0, x1, y0, y1] = metres(box)
    expect(x0).toBeGreaterThan(100); expect(x1).toBeLessThan(112)
    expect(y0).toBeGreaterThan(50); expect(y1).toBeLessThan(65)
    expect(x1 - x0).toBeGreaterThan(9)
  })
  it('answers with the very same boxes until the model has moved half a metre', () => {
    const was = roomForModels([rect(100, 50, 12, 15)], M)
    expect(roomForModels([rect(100.3, 50.1, 12, 15)], M, was)).toBe(was)
    expect(roomForModels([rect(101, 50, 12, 15)], M, was)).not.toBe(was)
    expect(roomForModels([], M, was)).toEqual([])
  })
  it('leaves the houses along a road that crosses the town on the diagonal', () => {
    const road = [[0, 0], [600, 600], [600, 608], [0, 8]].map(([x, y]) => ({ x: x * M, y: y * M }))
    expect(roomForModels([road], M)).toEqual([])
  })
  it('keeps the box of a small slanted plan and skips what is no plan', () => {
    const turned = [[0, 0], [10, 10], [8, 12], [-2, 2]].map(([x, y]) => ({ x: x * M, y: y * M }))
    expect(roomForModels([turned, [{ x: 0, y: 0 }]], M)).toHaveLength(1)
  })
})
