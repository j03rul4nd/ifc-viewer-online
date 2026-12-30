// @vitest-environment node
import { expect, it } from 'vitest'
import { scanSays } from './scan-says'

// Five walls of 4 m, one each 5 m, 20 cm thick. Written before the code, by hand:
// w0 stands and is seen; w1 should stand and its place is only floor; w2 should
// stand and nobody scanned there; w3 is not its turn and it stands; w4 has no day.
const lines: number[] = [], of: number[] = [], elements = [0, 1, 2, 3, 4].map((i) => ({ g: `w${i}`, n: '', c: 'IFCWALL' }))
for (let i = 0; i < 5; i++) for (const y of [i * 5, i * 5 + 0.2]) { lines.push(0, y, 4, y); of.push(i) }
const plan = { lines: Float32Array.from(lines), of: Uint16Array.from(of), elements }
const wall = (i: number): number[] => { const l: number[] = []; for (let x = 0; x <= 4; x += 0.02) l.push(x, i * 5, x, i * 5 + 0.2); return l }
const floor = (y0: number, y1: number): number[] => { const l: number[] = []; for (let x = -1; x <= 5; x += 0.2) for (let y = y0; y <= y1; y += 0.2) l.push(x, y); return l }

it('what should stand on the day of the scan: seen, not there, or nobody knows', () => {
  const says = scanSays(plan, { walls: Float32Array.from([...wall(0), ...wall(3)]), ground: Float32Array.from([...floor(0.4, 7), ...floor(15.4, 22)]) }, (g) => (g === 'w4' ? null : g !== 'w3'))
  expect(says).toEqual({ shown: ['w0'], absent: ['w1'], unknown: ['w2'], early: ['w3'], undated: 1 })
})
it('an empty scan says nothing', () => { expect(scanSays(plan, { walls: new Float32Array(0), ground: new Float32Array(0) }, () => true)).toMatchObject({ shown: [], absent: [], early: [], unknown: ['w0', 'w1', 'w2', 'w3', 'w4'] }) })
it('a thin column is seen too, and half of one is not said', () => {
  const c = (x: number): number[] => [x, 0, x + 0.3, 0, x + 0.3, 0, x + 0.3, 0.3, x + 0.3, 0.3, x, 0.3, x, 0.3, x, 0], side = (x: number): number[] => { const l: number[] = []; for (let k = 0; k <= 0.3; k += 0.02) l.push(x + k, 0, x, k); return l }
  const p = { lines: Float32Array.from([...c(0), ...c(2), ...c(4)]), of: Uint16Array.from([0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2]), elements: ['a', 'b', 'c'].map((g) => ({ g, n: '', c: 'IFCCOLUMN' })) }
  // `a` from two sides, `b` not there, `c` only a corner of it.
  expect(scanSays(p, { walls: Float32Array.from([...side(0), 4, 0, 4.05, 0]), ground: Float32Array.from(floor(-1, 1)) }, () => true)).toMatchObject({ shown: ['a'], absent: ['b'], unknown: ['c'] })
})
