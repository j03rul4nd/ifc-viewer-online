import { describe, expect, it } from 'vitest'
import { rampApproaches, type ApproachWay } from './ramp-approach'
import { createStreetGrading } from './terrain-grading'

// The ramp comes from the west and goes under at x = 0; the street runs 16 m to its north.
const ramp: ApproachWay = { points: [{ x: -300, y: 0 }, { x: 0, y: 0 }], halfWidthM: 3.5, driven: true }
const street: ApproachWay = { points: [{ x: -200, y: 16 }, { x: 60, y: 16 }], halfWidthM: 5, driven: true }
const mouth = [{ x: 0, y: 0 }]

describe('rampApproaches', () => {
  it('gives the ground between a street and a ramp to the street', () => {
    const { cut, held } = rampApproaches([ramp, street], mouth)
    expect(held).toHaveLength(1)
    expect(held[0].owner).toBe(1)
    const ys = held[0].ring.map((p) => p.y)
    expect(Math.min(...ys)).toBeCloseTo(-4.5, 6) // the far wall of the ramp
    expect(Math.max(...ys)).toBeCloseTo(16, 6)
    // The ramp keeps its say from a hundred metres out.
    expect(cut[0]![0].x).toBe(-300)
    expect(cut[0]![1].x).toBeLessThan(-90)
    expect(cut[1]).toBeNull()
  })

  it('works whichever way the ramp is drawn', () => {
    const { cut } = rampApproaches([{ ...ramp, points: [...ramp.points].reverse() }, street], mouth)
    expect(cut[0]![cut[0]!.length - 1].x).toBe(-300)
  })

  it('leaves a ramp alone in open country, and one a street only crosses', () => {
    expect(rampApproaches([ramp], mouth).held).toHaveLength(0)
    const across: ApproachWay = { points: [{ x: -50, y: -80 }, { x: -50, y: 80 }], halfWidthM: 5, driven: true }
    expect(rampApproaches([ramp, across], mouth)).toEqual({ cut: [null, null], held: [] })
  })

  it('needs a mouth, and does not take a footpath for a street', () => {
    expect(rampApproaches([ramp, street], []).held).toHaveLength(0)
    expect(rampApproaches([ramp, { ...street, driven: false }], mouth).held).toHaveLength(0)
  })

  it('drops a ramp that is all beside the street', () => {
    const short = { ...ramp, points: [{ x: -60, y: 0 }, { x: 0, y: 0 }] }
    expect(rampApproaches([short, street], mouth).cut[0]).toEqual([])
  })
})

describe('the pavement beside a ramp', () => {
  // What the elevation shows: a cutting, smeared over some twenty metres.
  const groundM = (x: number, y: number): number => 20 - 5 * Math.max(0, 1 + Math.min(0, x) / 100) * Math.exp(-(y * y) / 90)
  const plain = createStreetGrading([ramp, street], { groundM, spacingM: 3.5 })!
  const { cut, held } = rampApproaches([ramp, street], mouth)
  const own = createStreetGrading([{ ...ramp, points: cut[0]! }, street], { groundM, spacingM: 3.5, pads: held })!

  it('is level up to the wall', () => {
    const at = (g: typeof plain, y: number): number => g(-10, y, groundM(-10, y))
    expect(at(plain, 16) - at(plain, 5)).toBeGreaterThan(1) // the defect
    for (const y of [4, 5, 7, 9, 11]) expect(Math.abs(at(own, y) - at(own, 16))).toBeLessThan(0.1)
  })
})
