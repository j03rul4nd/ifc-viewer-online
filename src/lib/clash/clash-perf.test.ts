import { describe, it, expect } from 'vitest'
import { runClashTests, elementBoxes, broadPhase } from './engine'

/**
 * Engine timing on a synthetic federation the size of two ~100 MB IFCs
 * (CLASH_BENCH=1 for the large one; the default run is a quick guard).
 * Discipline A: a grid of slabs and columns; discipline M: ducts and pipes
 * running through it, as boxes with 12 triangles each.
 */
function scene(floors: number, bays: number, runs: number) {
  const items: number[][] = []
  const model: number[] = []
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: number) => {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]
    const f = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6], [1, 2, 6], [1, 6, 5], [0, 4, 7], [0, 7, 3]]
    items.push(f.flatMap((t) => t.flatMap((i) => v[i])))
    model.push(m)
  }
  for (let f = 0; f < floors; f++) {
    const y = f * 3.5
    for (let i = 0; i < bays; i++) for (let j = 0; j < bays; j++) {
      box(i * 6, y, j * 6, i * 6 + 6, y + 0.25, j * 6 + 6, 0)
      box(i * 6, y + 0.25, j * 6, i * 6 + 0.4, y + 3.5, j * 6 + 0.4, 0)
    }
    for (let r = 0; r < runs; r++) {
      const z = (r / runs) * bays * 6 + 0.2
      box(0, y + 2.9, z, bays * 6, y + 3.3, z + 0.3, 1) // runs along x, under the next slab
      box(z, y + 2.2, 0, z + 0.15, y + 2.35, bays * 6, 1) // pipes along z, may hit columns
    }
  }
  const offsets = [0]
  let n = 0
  for (const it of items) { n += it.length; offsets.push(n) }
  const positions = new Float32Array(n)
  let o = 0
  for (const it of items) { positions.set(it, o); o += it.length }
  const a: number[] = [], b: number[] = []
  model.forEach((m, i) => (m ? b : a).push(i))
  return { positions, offsets: Uint32Array.from(offsets), modelIndex: model, a, b }
}

describe('engine timing', () => {
  const big = process.env.CLASH_BENCH === '1'
  it(`${big ? 'large' : 'small'} synthetic federation finishes in time`, () => {
    const s = big ? scene(40, 30, 120) : scene(6, 10, 20)
    const t0 = performance.now()
    const boxes = elementBoxes(s.positions, s.offsets)
    const pairs = broadPhase(boxes, s.a, s.b, 0.05)
    const t1 = performance.now()
    const out = runClashTests({ positions: s.positions, offsets: s.offsets, modelIndex: s.modelIndex, tests: [
      { id: 'h', kind: 'hard', tolerance: 0.01, a: s.a, b: s.b },
      { id: 'c', kind: 'clearance', tolerance: 0.05, a: s.a, b: s.b },
    ] })
    const t2 = performance.now()
    console.info(`[clash bench] elements=${s.modelIndex.length} triangles=${s.positions.length / 9} pairs=${pairs.length} broad=${(t1 - t0).toFixed(0)}ms total=${(t2 - t1).toFixed(0)}ms clashes=${out.length}`)
    expect(out.length).toBeGreaterThan(0)
    expect(t2 - t1).toBeLessThan(big ? 120_000 : 10_000)
  }, 180_000)
})
