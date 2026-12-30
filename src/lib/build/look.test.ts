import { describe, expect, it } from 'vitest'
import { OPEN_END } from '../workspace/build/pieces'
import { AWAY, packed, STILL, stateOf, UNSAID } from '../workspace/build/state'
import { RULE } from './look'

// The rule of the GPU is run here as it is written there.
const body = RULE.replace(/^float stateOf\(vec4 d\) \{/, '').replace(/\}$/, '').replace(/\b(float|bool) (\w+) =/g, 'const $2 =').replace(/\bfloor\(/g, 'Math.floor(')
const gpu = new Function('d', 'uDay', body) as (d: { x: number; y: number; z: number; w: number }, day: number) => number

describe('the days in the 3D', () => {
  it('say the same of every piece as the page', () => {
    const base = 20_000, D = [base, base + 1, base + 3, base + 6], cases: Array<Parameters<typeof packed>[0][number]> = []
    for (const stood of [false, true]) for (const b0 of [-1, ...D]) for (const b1 of b0 < 0 ? [-1] : [...D.filter((x) => x >= b0), OPEN_END]) for (const d0 of [-1, ...D]) for (const d1 of d0 < 0 ? [-1] : [...D.filter((x) => x >= d0), OPEN_END]) if (b0 >= 0 || d0 >= 0) cases.push({ b0, b1, d0, d1, stood: stood || b0 < 0, t: cases.length, tasks: [], via: -1, half: false })
    const p = packed(cases, cases.map((_, i) => i), base); let n = 0
    for (const [i, c] of cases.entries()) for (let day = base - 2; day < base + 9; day++) { n++; expect(gpu({ x: p[i * 4], y: p[i * 4 + 1], z: p[i * 4 + 2], w: p[i * 4 + 3] }, day - base), JSON.stringify([c, day])).toBe(stateOf(c, day)) }
    expect(n).toBeGreaterThan(2000)
    expect(gpu({ x: UNSAID, y: UNSAID, z: UNSAID, w: UNSAID }, 5)).toBe(5)
    expect(gpu({ x: STILL, y: STILL, z: STILL, w: STILL }, 5)).toBe(6)
    expect(gpu({ x: AWAY, y: AWAY, z: AWAY, w: AWAY }, 5)).toBe(7)
  })
})
