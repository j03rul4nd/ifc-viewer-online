import { describe, expect, it } from 'vitest'
import { curveAt, isSplit, nearHeightM, nearMesh, nearSplit, refineGround, type NearGround } from './ground-near'
import { conformToGround, drawnGroundM } from './ground-conform'
import type { PatchSamples } from './ground-samples'

const GRID = 12, V = GRID + 1
/** A slope with a bench cut across it: a street the grid is too coarse for. */
const slope = Float32Array.from({ length: V * V }, (_, k) => Math.floor(k / V) * 2)
const bench = (_gx: number, gy: number, m: number): number => (Math.abs(gy - 6.2) < 0.4 ? 12.4 : m)
const made = (extra: Partial<Parameters<typeof refineGround>[0]> = {}): NearGround => refineGround({
  grid: GRID, n: 4, col: 1, row: 1, cols: 10, rows: 10, measured: (k) => slope[k], correct: bench,
  drawn: slope.map((h, k) => bench(k % V, Math.floor(k / V), h)), ...extra,
})!
const patch = (near: NearGround | null): PatchSamples => ({
  centre: { nx: 0, ny: 0 }, sizeN: GRID, grid: GRID, coarse: null, near,
  heights: slope.map((h, k) => bench(k % V, Math.floor(k / V), h)),
})

describe('ground-near', () => {
  it('splits only what the grid cannot show, and never its own edge', () => {
    const near = made()
    expect(isSplit(near, 5, 6)).toBe(true)
    expect(isSplit(near, 5, 2)).toBe(false)
    for (let i = 0; i < 10; i++) for (const [x, y] of [[i, 0], [i, 9], [0, i], [9, i]]) expect(near.split[y * 10 + x]).toBe(0)
    expect(nearHeightM(near, 5.5, 6.25)).toBeCloseTo(12.4, 5)
  })

  it('answers with the grid itself wherever it is not split, and on every seam', () => {
    const near = made(), a = patch(near), b = patch(null)
    for (let x = 1.05; x < 11; x += 0.31) for (const y of [1.3, 2.7, 4.1, 5, 8, 9.4]) {
      expect(drawnGroundM(a, x - 6, 6 - y)).toBeCloseTo(drawnGroundM(b, x - 6, 6 - y), 4)
    }
  })

  it('covers its cells exactly once and shares every corner along the seam', () => {
    const near = made(), mesh = nearMesh(near), W = 41
    const at = (i: number): [number, number] => { const k = mesh.vertex[mesh.index[i]]; return [k % W, Math.floor(k / W)] }
    let area = 0
    const edges = new Map<string, number>()
    for (let t = 0; t < mesh.index.length; t += 3) {
      const [a, b, c] = [at(t), at(t + 1), at(t + 2)]
      const s = ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2
      expect(s).toBeLessThan(0) // rows run south: this way round faces up
      area -= s
      for (const [p, q] of [[a, b], [b, c], [c, a]]) edges.set(`${p}>${q}`, (edges.get(`${p}>${q}`) ?? 0) + 1)
    }
    expect(area).toBe(mesh.own.reduce((n, o) => n + o, 0) * 16)
    // An edge walked one way only is on the outside: there every one is a whole cell long.
    for (const e of edges.keys()) {
      const [p, q] = e.split('>')
      if (edges.has(`${q}>${p}`)) continue
      const [a, b] = [p, q].map((v) => v.split(',').map(Number))
      expect(Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))).toBe(4)
    }
  })

  it('cuts a lawn along the finer triangles, so it lies on them', () => {
    const p = patch(made())
    const laid = conformToGround([{ x: -3, y: -3 }, { x: 3, y: -3 }, { x: 3, y: 3 }, { x: -3, y: 3 }], [[0, 1, 2], [0, 2, 3]], p, { x: 0, y: 0 }, 1, 5000)!
    let area = 0
    for (const [i, j, k] of laid.faces) {
      const [a, b, c] = [laid.points[i], laid.points[j], laid.points[k]]
      area += Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2
      const h = [a, b, c].map((q) => drawnGroundM(p, q.x, q.y))
      expect(drawnGroundM(p, (a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3)).toBeCloseTo((h[0] + h[1] + h[2]) / 3, 4)
    }
    expect(area).toBeCloseTo(36, 6)
  })

  it('keeps the ground under what it is told to', () => {
    const near = made({ under: function* (visit) { for (let x = 2; x < 10; x += 0.1) visit(x, 6.75, 12.4) } })
    for (let x = 3; x < 9; x += 0.17) expect(nearHeightM(near, x, 6.75)!).toBeLessThan(12.4 + 0.1)
  })

  it('goes through the samples on smooth curves', () => {
    const at = (k: number): number => ((k % V) - 6) ** 2
    expect(curveAt(at, GRID, 4, 3)).toBe(4)
    expect(curveAt(at, GRID, 4.5, 3)).toBeCloseTo(2.25, 6)
  })

  it('splits a wide grid more than a fine one', () => {
    expect([nearSplit(14.3), nearSplit(6.5), nearSplit(3.4), nearSplit(14.3, 7)]).toEqual([4, 2, 1, 2])
  })
})
