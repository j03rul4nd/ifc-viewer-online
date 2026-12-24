import { describe, expect, it } from 'vitest'
import { reliefFillSteps } from './relief-cut'
import { runToEnd } from './steps'

const line = [{ points: [{ x: 0, y: 0 }, { x: 200, y: 0 }], halfWidthM: 6 }]
const slope = (x: number): number => 20 + x * 0.03
const trench = (_x: number, y: number): number => Math.min(0, (Math.abs(y) - 22) / 3) < 0 ? Math.max(-5, (Math.abs(y) - 22) * 0.4) : 0

describe('relief-cut', () => {
  it('puts back the ground a blurred trench was cut in, to its banks', () => {
    const fill = runToEnd(reliefFillSteps(line, (x, y) => slope(x) + trench(x, y)))!
    for (const x of [40, 100, 160]) for (const y of [0, 5, 10, 15]) expect(slope(x) + trench(x, y) + fill(x, y)).toBeCloseTo(slope(x), 0)
    expect(fill(100, 60)).toBe(0)
  })
  it('never lowers, and leaves level ground as it is', () => {
    expect(runToEnd(reliefFillSteps(line, slope))).toBeNull()
    const fill = runToEnd(reliefFillSteps(line, (x, y) => slope(x) + trench(x, y)))!
    for (let x = -30; x < 230; x += 7) for (let y = -60; y < 60; y += 7) expect(fill(x, y)).toBeGreaterThanOrEqual(0)
  })
})
