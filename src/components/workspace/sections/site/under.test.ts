import { expect, it } from 'vitest'
import type { Plan } from '../../../../lib/evidence/plan'
import { allUnder, elementUnder } from './under'

const box = (x0: number, y0: number, x1: number, y1: number): number[] => [x0, y0, x1, y0, x1, y0, x1, y1, x1, y1, x0, y1, x0, y1, x0, y0]
const plan = (l: Array<[string, string, number[]]>, cut: number | null = 1): Plan => ({ v: 1, storey: { key: 'a', name: 'A', z: 0 }, cut, origin: [100, 50], lines: Float32Array.from(l.flatMap((x) => x[2])), of: Uint16Array.from(l.flatMap((x, k) => new Array(x[2].length / 4).fill(k))), elements: l.map(([g, c]) => ({ g, c, n: g })) }) as unknown as Plan
const outer = ['outer', 'IFCWALL', box(0, 0, 5, 0.1)] as [string, string, number[]], inner = ['inner', 'IFCWALL', box(0, 0.1, 5, 0.2)] as [string, string, number[]]

it('of two layers that share a line, the one the finger is on, whichever is first in the file', () => {
  for (const p of [plan([outer, inner]), plan([inner, outer])]) {
    expect(elementUnder(p, 102, 50.11, 0.5)).toBe('inner'); expect(elementUnder(p, 102, 50.15, 0.5)).toBe('inner')
    expect(elementUnder(p, 102, 50.09, 0.5)).toBe('outer'); expect(elementUnder(p, 102, 50.05, 0.5)).toBe('outer')
  }
})
it('near is enough, far is nothing, and a wall goes before what hangs on it', () => {
  const p = plan([outer, ['socket', 'IFCOUTLET', box(2, -0.05, 2.1, 0)]])
  expect(elementUnder(p, 102.05, 49.92, 0.5)).toBe('socket'); expect(elementUnder(p, 101, 49.8, 0.5)).toBe('outer'); expect(elementUnder(p, 101, 48, 0.5)).toBeNull(); expect(elementUnder(p, 102.05, 50.001, 0.5)).toBe('outer')
})
it('of a work seen from above: the pier before the deck and the paving that cover it, and the others are there to choose', () => {
  const p = { ...plan([['deck', 'IFCSLAB', box(0, 0, 40, 10)], ['paving', 'IFCCOVERING', box(0, 1, 40, 9)], ['pier', 'IFCCOLUMN', box(20, 4, 22, 6)], ['far', 'IFCCOLUMN', box(30, 4, 32, 6)]], null), each: true } as unknown as Plan
  expect(elementUnder(p, 121, 55, 0.5)).toBe('pier'); expect(allUnder(p, 121, 55, 0.5)).toEqual(['pier', 'paving', 'deck'])
  // On the edge of the paving there is the paving, and not a pier that is far.
  expect(elementUnder(p, 110, 51.02, 0.5)).toBe('paving'); expect(elementUnder(p, 110, 58.5, 0.5)).toBe('paving'); expect(elementUnder(p, 110, 70, 0.5)).toBeNull()
})
