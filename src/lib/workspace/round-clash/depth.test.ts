import { describe, expect, it } from 'vitest'
import { depthOf, shapeOf, sharedDepth, solidOf } from './depth'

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

describe('through a wall with a hole in it', () => {
  type P = [number, number]
  /** A wall of 20 cm across z, with a square hole, closed; and a round pipe that goes along z. */
  const quad = (a: number[], b: number[], c: number[], d: number[]): number[] => [...a, ...b, ...c, ...a, ...c, ...d]
  const wall = (h: { x0: number; x1: number; y0: number; y1: number }, deg = 0): Float32Array => {
    const O: P[] = [[-2, -1.5], [2, -1.5], [2, 1.5], [-2, 1.5]], I: P[] = [[h.x0, h.y0], [h.x1, h.y0], [h.x1, h.y1], [h.x0, h.y1]], out: number[] = [], z = (p: P, v: number): number[] => [p[0], p[1], v]
    for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; out.push(...quad(z(O[k], 0.1), z(O[n], 0.1), z(I[n], 0.1), z(I[k], 0.1)), ...quad(z(O[n], -0.1), z(O[k], -0.1), z(I[k], -0.1), z(I[n], -0.1)), ...quad(z(O[k], -0.1), z(O[n], -0.1), z(O[n], 0.1), z(O[k], 0.1)), ...quad(z(I[n], -0.1), z(I[k], -0.1), z(I[k], 0.1), z(I[n], 0.1))) }
    return turn(out, deg)
  }
  const pipe = (x: number, y: number, r: number, z0 = -1, z1 = 1, deg = 0): Float32Array => {
    const N = 16, at = (k: number, z: number): number[] => { const a = (2 * Math.PI * k) / N; return [x + r * Math.cos(a), y + r * Math.sin(a), z] }, out: number[] = []
    for (let k = 0; k < N; k++) out.push(...quad(at(k, z0), at(k + 1, z0), at(k + 1, z1), at(k, z1)), x, y, z1, ...at(k, z1), ...at(k + 1, z1), x, y, z0, ...at(k + 1, z0), ...at(k, z0))
    return turn(out, deg)
  }
  const turn = (p: number[], deg: number): Float32Array => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return Float32Array.from(p.flatMap((_, i) => (i % 3 ? [] : [p[i] * c - p[i + 2] * s, p[i + 1], p[i] * s + p[i + 2] * c]))) }
  const both = (a: Float32Array, b: Float32Array): number => { const p = solidOf(a)!, q = solidOf(b)!; return sharedDepth({ t: a, solid: p }, { t: b, solid: q }, depthOf(p, q)) }, hole = { x0: -0.1, x1: 0.1, y0: -0.1, y1: 0.1 }

  it('it is known that it has one, and that it is closed', () => {
    const w = wall(hole), p = pipe(0, 0, 0.06); expect([shapeOf(w, solidOf(w)!), shapeOf(p, solidOf(p)!), shapeOf(box([4, 3, 0.2]), solidOf(box([4, 3, 0.2]))!).hollow]).toEqual([{ hollow: true, closed: true }, { hollow: false, closed: true }, false])
    const open = w.slice(9); expect(shapeOf(open, solidOf(open)!).closed).toBe(false)
  })
  it('what leaves the hole is what counts, and not all the pipe', () => {
    for (const deg of [0, 30, 77]) for (const out of [0.02, 0.05, 0.08]) expect([deg, out, both(wall(hole, deg), pipe(0, 0.1 - 0.06 + out, 0.06, -1, 1, deg))]).toEqual([deg, out, expect.closeTo(out, 3)])
  })
  it('all of it outside: the pipe; inside with room: nothing that counts; ending in the wall: what goes in', () => {
    expect(both(wall(hole), pipe(1, 0.5, 0.06))).toBeCloseTo(0.12, 2)
    // Nothing shared: whoever asks already knows that they touch, so it keeps what it had.
    expect(both(wall(hole), pipe(1, 0.5, 0.06, 0.06, 1))).toBeCloseTo(0.04, 3)
  })
})
