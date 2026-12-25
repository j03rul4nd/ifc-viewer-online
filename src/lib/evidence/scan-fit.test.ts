import { describe, expect, it } from 'vitest'
import { fitScan } from './scan-fit'
import { pairsOf } from './scan'
import { layPairs } from './place'
import { toModel } from '../drawing/types'

/** Walls of an L with a partition: nothing in it is the same turned. */
const L = [[0, 0, 12, 0], [12, 0, 12, 5], [12, 5, 7, 5], [7, 5, 7, 9], [7, 9, 0, 9], [0, 9, 0, 0], [4, 0, 4, 6.5], [4, 3, 7, 3]]
const lines = (l: number[][], o = [0, 0]): Float32Array => Float32Array.from(l.flatMap(([a, b, c, d]) => [a - o[0], b - o[1], c - o[0], d - o[1]]))
const points = (l: number[][], turn: number, dx: number, dy: number): Float32Array => { const out: number[] = []; for (const [a, b, c, d] of l) { const n = Math.round(Math.hypot(c - a, d - b) / 0.05); for (let i = 0; i <= n; i++) { const x = a + ((c - a) * i) / n + Math.sin(i * 7) * 0.01, y = b + ((d - b) * i) / n + Math.cos(i * 5) * 0.01; out.push(x * Math.cos(turn) - y * Math.sin(turn) + dx, x * Math.sin(turn) + y * Math.cos(turn) + dy) } } return Float32Array.from(out) }

describe('where a scan goes', () => {
  it('finds it turned, moved, and with furniture that is not on the plan', () => {
    const stuff = [[1, 1, 3, 1], [1, 2, 3, 2], [8, 1, 8, 3]], o: [number, number] = [430000, 4580000], far = L.map(([a, b, c, d]) => [a + o[0], b + o[1], c + o[0], d + o[1]]), fit = fitScan(points([...L, ...stuff], 1.1, 30, -8), { lines: lines(far, o), origin: o })!
    expect(fit.turn).toBeCloseTo(-1.1, 1); expect(fit.share).toBeGreaterThan(0.75)
    const p = layPairs(pairsOf(fit, { wide: 20, x0: 20, y1: 5 }, 0.8))!.placement; expect(p.scale).toBeCloseTo(20, 6)
    // The corner of the L, from the scan to the sheet and from there to the project.
    const at = toModel(p, { x: (30 - 20) / 20, y: (-8 - 5) / 20 }); expect(Math.hypot(at.x - o[0], at.y - o[1])).toBeLessThan(0.05)
  })
  it('says nothing when it can be the other way round, or one bay to the side', () => {
    const box = [[0, 0, 8, 0], [8, 0, 8, 5], [8, 5, 0, 5], [0, 5, 0, 0]]; expect(fitScan(points(box, 0.3, 2, 2), { lines: lines(box), origin: [0, 0] })).toBeNull()
    const bays = Array.from({ length: 25 }, (_, i) => { const x = (i % 5) * 6, y = Math.floor(i / 5) * 6; return [[x, y, x + 0.4, y], [x + 0.4, y, x + 0.4, y + 0.4], [x, y + 0.4, x + 0.4, y + 0.4], [x, y, x, y + 0.4]] }).flat()
    expect(fitScan(points(bays.slice(0, 36), 0, 0, 0), { lines: lines(bays), origin: [0, 0] })).toBeNull()
  })
  it('says nothing of another building, nor of too little', () => {
    expect(fitScan(points([[0, 0, 3, 7], [3, 7, 9, 8], [9, 8, 14, 1], [2, 2, 8, 4]], 0, 0, 0), { lines: lines(L), origin: [0, 0] })).toBeNull(); expect(fitScan(new Float32Array(10), { lines: lines(L), origin: [0, 0] })).toBeNull()
  })
})
