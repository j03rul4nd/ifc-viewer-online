import { expect, it } from 'vitest'
import { placed } from '../../evidence/fit'
import { before, turnOf, type Point } from './turn'

const pts: Point[] = Array.from({ length: 60 }, (_, i) => [(i % 10) * 4.1 + (i % 3) * 0.7, Math.floor(i / 10) * 5.3 + (i % 4) * 0.2, (i % 5) * 3])
const go = (deg: number, dx = 0, dy = 0, dz = 0, o: [number, number] = [0, 0]) => pts.map((a): [Point, Point] => { const p: Point = [a[0] + o[0], a[1] + o[1], a[2]], [x, y] = placed({ dx, dy, dz, turnDeg: deg, pivot: [7, -3] }, p[0], p[1]); return [p, [x, y, p[2] + dz]] })

it('how much it turned and where to, also across the half turn, far from zero and with a lift', () => {
  for (const [deg, o] of [[12, [0, 0]], [-90, [0, 0]], [180, [0, 0]], [179.7, [0, 0]], [0.05, [0, 0]], [12, [430000, 4580000]]] as Array<[number, [number, number]]>) {
    const l = go(deg, 3, -1, 0.4, o), t = turnOf(l)!; expect([deg, t.n]).toEqual([deg, 60]); expect(Math.abs((((t.p.turnDeg - deg) % 360) + 540) % 360 - 180)).toBeLessThan(1e-4)
    for (const [a, x] of l) before(t, x).forEach((v, k) => expect(Math.abs(v - a[k])).toBeLessThan(0.002))
  }
})
it('some that changed besides do not hide it', () => {
  const l = go(12).map(([a, x], i): [Point, Point] => [a, i % 9 ? x : [x[0] + 0.3, x[1], x[2]]]), t = turnOf(l)!; expect(t.n).toBe(53); expect(t.p.turnDeg).toBeCloseTo(12, 4)
})
it('one that only moved, that did not move, or where each one went its own way, did not turn', () => {
  expect(turnOf(go(0))).toBeNull(); expect(turnOf(go(0, 5, 2, 1))).toBeNull(); expect(turnOf(go(12).slice(0, 6))).toBeNull()
  expect(turnOf(go(0).map(([a, x], i): [Point, Point] => [a, [x[0] + Math.sin(i * 7) * 3, x[1] + Math.cos(i * 5) * 3, x[2]]]))).toBeNull()
  expect(turnOf(go(12).map(([a, x], i): [Point, Point] => [a, i % 2 ? x : a]))).toBeNull()
})
