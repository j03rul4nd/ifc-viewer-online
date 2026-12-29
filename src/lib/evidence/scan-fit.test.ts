import { describe, expect, it, vi } from 'vitest'
import { fitScan } from './scan-fit'
import { laidWalls, pairsOf } from './scan'
import { layPairs } from './place'
import { toModel } from '../drawing/types'

// It searches thousands of places: a slow computer needs more than five seconds.
vi.setConfig({ testTimeout: 60_000 })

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
  it('does not put one face of the walls on the other: 25 cm to the side was good enough', () => {
    const wall = (x0: number, y0: number, x1: number, y1: number): number[][] => [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]
    const house = [...wall(0, 0, 14, 0.25), ...wall(0, 9.75, 14, 10), ...wall(0, 0.25, 0.25, 9.75), ...wall(13.75, 0.25, 14, 9.75), ...wall(2.2, 4, 6.2, 4.2), ...wall(6.6, 4, 10.2, 4.2), ...wall(3, 1, 3.2, 3), ...wall(6.2, 1, 6.4, 3), ...wall(9, 1.6, 9.2, 3), ...wall(1, 5.6, 3, 5.8)]
    for (const turn of [0, 0.44, 1.1, 2.9, -2]) { const f = fitScan(points(house, turn, 30, -8), { lines: lines(house), origin: [0, 0] })!, x = 30, y = -8; expect(f.share).toBeGreaterThan(0.95); expect(Math.hypot(x * Math.cos(f.turn) - y * Math.sin(f.turn) + f.x, x * Math.sin(f.turn) + y * Math.cos(f.turn) + f.y)).toBeLessThan(0.05) }
  })
  it('goes where the walls of another scan of the same place are', () => {
    const first = points(L, 0.4, 5, 3), facts = { wide: 20, x0: -6, y1: 16 }, o = { turn: 0.7, x: 430000, y: 4580000 }, was = laidWalls({ ...facts, walls: first }, pairsOf(o, facts, 1))!
    const fit = fitScan(points([...L, [1, 7, 3, 7]], 2, 100, -40), was)!; expect(fit.share).toBeGreaterThan(0.75)
    // The corner of the L, by one scan and by the other.
    const by = (t: { turn: number; x: number; y: number }, x: number, y: number): [number, number] => [x * Math.cos(t.turn) - y * Math.sin(t.turn) + t.x, x * Math.sin(t.turn) + y * Math.cos(t.turn) + t.y]
    const a = by(o, 5, 3), b = by(fit, 100, -40); expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.08)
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
