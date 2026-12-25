import { describe, expect, it } from 'vitest'
import { depthOf, solidOf } from './depth'

/** A box of these sizes, turned `deg` seen from above, with its middle at `at`. */
function box(size: [number, number, number], at: [number, number, number] = [0, 0, 0], deg = 0): Float32Array {
  const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), out: number[] = []
  const p = (i: number): number[] => { const [x, y, z] = size.map((v, k) => ((i >> k) & 1 ? v / 2 : -v / 2)); return [x * c - z * s + at[0], y + at[1], x * s + z * c + at[2]] }
  for (const [a, b, d, e] of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) out.push(...p(a), ...p(b), ...p(d), ...p(a), ...p(d), ...p(e))
  return Float32Array.from(out)
}
const depth = (a: Float32Array, b: Float32Array): number => depthOf(solidOf(a)!, solidOf(b)!)
const round = (at: [number, number], deg: number): [number, number, number] => { const t = deg * Math.PI / 180; return [at[0] * Math.cos(t) - at[1] * Math.sin(t), 0, at[0] * Math.sin(t) + at[1] * Math.cos(t)] }

describe('how deep two elements cross', () => {
  it('is the same however the building is turned', () => {
    for (const deg of [0, 7, 30, 45, 90, 143]) expect(depth(box([0.4, 3, 0.4], round([0, 0], deg), deg), box([6, 0.3, 0.3], round([3.14, 0], deg), deg))).toBeCloseTo(0.06, 4)
  })
  it('a graze is a graze', () => {
    for (const deg of [0, 30]) expect(depth(box([0.4, 3, 0.4], round([0, 0], deg), deg), box([6, 0.1, 0.1], round([0, 0.245], deg), deg))).toBeCloseTo(0.005, 4)
  })
  it('two that do not touch have none, and something without area has no measure', () => {
    expect(depth(box([1, 1, 1]), box([1, 1, 1], [3, 0, 0]))).toBe(0)
    expect(solidOf(new Float32Array(9))).toBeNull(); expect(solidOf(new Float32Array(0))).toBeNull()
  })
  it('through a wall it is the thickness of the wall or of the pipe, the smaller', () => {
    expect(depth(box([4, 3, 0.2], [0, 0, 0], 30), box([0.1, 0.1, 2], [0, 0, 0], 30))).toBeCloseTo(0.1, 4)
    expect(depth(box([4, 3, 0.08], [0, 0, 0], 30), box([0.1, 0.1, 2], [0, 0, 0], 30))).toBeCloseTo(0.08, 4)
  })
})
