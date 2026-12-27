import { describe, expect, it } from 'vitest'
import { RAIL_UNDER_M, railCuttings, type CutWay } from './rail-cutting'

const rail = (x0: number, x1: number, structure: CutWay['structure'] = 'ground'): CutWay =>
  ({ kind: 'rail', structure, points: [{ x: x0, y: 0 }, { x: x1, y: 0 }], halfWidthM: 1.8 })
const street = (points: Array<[number, number]>, structure: CutWay['structure'] = 'ground'): CutWay =>
  ({ kind: 'street', structure, points: points.map(([x, y]) => ({ x, y })), halfWidthM: 3 })
/** A bridge of 24 m whose street meets another at both ends. */
const heldBridge = (x: number): CutWay[] => [
  street([[x, -12], [x, 12]], 'bridge'), street([[x, 12], [x, 20]]), street([[x, -12], [x, -20]]),
  street([[x - 60, 20], [x, 20], [x + 60, 20]]), street([[x - 60, -20], [x, -20], [x + 60, -20]]),
]
const flat = (): number => 100

describe('a railway under street bridges', () => {
  it('goes down where the street over it cannot climb', () => {
    const cut = railCuttings([rail(-400, 400), ...heldBridge(0)], flat)!
    expect(cut.at(0, 0, 100)).toBeCloseTo(100 - RAIL_UNDER_M, 1)
    // Two banks of earth, and the streets beside them as they were.
    expect(cut.at(40, 7, 100)).toBeGreaterThan(cut.at(40, 0, 100) + 1)
    expect(cut.at(40, 17, 100)).toBe(100)
    // The deck ends on the street.
    expect(cut.at(0, 12, 100)).toBeGreaterThan(99.5)
  })

  it('comes up at the slope of a railway, and stays down between two bridges', () => {
    const cut = railCuttings([rail(-600, 900), ...heldBridge(0), ...heldBridge(280)], flat)!
    expect(100 - cut.at(140, 0, 100)).toBeGreaterThan(3.5)
    expect(cut.at(-385, 0, 100)).toBeGreaterThan(99.8)
  })

  it('takes the tracks of a yard down together, whichever of them the bridge is known by', () => {
    const shift = (w: CutWay, y: number, x0 = -400, x1 = 400): CutWay => ({ ...w, points: [{ x: x0, y }, { x: x1, y }] })
    // The bridge is over the first; the others run beside it, one of them in two pieces.
    const yard = [rail(-400, 400), shift(rail(0, 0), 4.5), shift(rail(0, 0), 9, -400, 60), shift(rail(0, 0), 9, 60, 400)]
    const cut = railCuttings([...yard, street([[0, -3], [0, 3]], 'bridge'), street([[0, 3], [0, 14]]), street([[0, -3], [0, -14]]), street([[-60, 14], [0, 14], [60, 14]]), street([[-60, -14], [0, -14], [60, -14]])], flat)!
    for (const x of [40, 90, 200]) {
      const across = [-1.5, 0, 2.2, 4.5, 6.8, 9, 10.5].map((y) => cut.at(x, y, 100))
      expect(Math.max(...across) - Math.min(...across), `at ${x} m`).toBeLessThan(0.15)
      expect(across[0]).toBeLessThan(98)
    }
  })

  it('leaves the track alone where the street has room for its ramps', () => {
    expect(railCuttings([rail(-400, 400), street([[0, -12], [0, 12]], 'bridge'), street([[0, 12], [0, 300]]), street([[0, -12], [0, -300]])], flat)).toBeNull()
  })

  it('learns nothing from a footbridge, a motorway or a bridge that others join', () => {
    const walk = (points: Array<[number, number]>, structure: CutWay['structure'] = 'ground'): CutWay => ({ ...street(points, structure), kind: 'walk', halfWidthM: 1 })
    // A station's footbridge, with its stairs to one side.
    expect(railCuttings([rail(-400, 400), walk([[0, -12], [0, 12]], 'bridge'), walk([[0, 12], [15, 12]]), walk([[0, -12], [15, -12]])], flat)).toBeNull()
    // The same shapes as a held street, up on the banks of a motorway.
    expect(railCuttings([rail(-400, 400), ...heldBridge(0).map((w) => ({ ...w, banked: true }))], flat)).toBeNull()
    // A viaduct in pieces: what meets it is a bridge as well.
    expect(railCuttings([rail(-400, 400), street([[0, -12], [0, 12]], 'bridge'), street([[-60, 12], [0, 12], [60, 12]], 'bridge'), street([[-60, -12], [0, -12], [60, -12]], 'bridge')], flat)).toBeNull()
  })

  it('is up again at a level crossing, or not dug', () => {
    const crossing: CutWay = street([[100, -30], [100, 0], [100, 30]])
    const track: CutWay = { ...rail(-400, 400), points: [{ x: -400, y: 0 }, { x: 100, y: 0 }, { x: 400, y: 0 }] }
    const cut = railCuttings([track, crossing, ...heldBridge(0)], flat)!
    expect(cut.at(100, 0, 100)).toBeGreaterThan(99.9)
    expect(100 - cut.at(0, 0, 100)).toBeLessThan(4)
  })

  it('digs nothing where streets run along the track: there it has walls', () => {
    expect(railCuttings([rail(-400, 400), ...heldBridge(0), street([[-400, 8], [400, 8]]), street([[-400, -8], [400, -8]])], flat)).toBeNull()
  })

  it('does not dig a cutting the elevation already shows', () => {
    const valley = (_x: number, y: number): number => (Math.abs(y) < 6 ? 92.5 : 100)
    expect(railCuttings([rail(-400, 400), ...heldBridge(0)], valley)).toBeNull()
  })

  it('leaves a yard to the elevation: that is wide enough to show there', () => {
    const at = (y: number, x0 = -400, x1 = 400): CutWay => ({ ...rail(0, 0), points: [{ x: x0, y }, { x: x1, y }] })
    const over = [street([[0, -10], [0, 30]], 'bridge'), street([[0, 30], [0, 40]]), street([[0, -10], [0, -20]]), street([[-60, 40], [0, 40], [60, 40]]), street([[-60, -20], [0, -20], [60, -20]])]
    expect(railCuttings([at(0), at(4.5), ...over], flat)).not.toBeNull()
    expect(railCuttings([at(0), at(4.5), at(9), at(13.5), at(18), ...over], flat)).toBeNull()
    // Nor down into one from the line that leads to it.
    expect(railCuttings([at(0), at(4.5, 60), at(9, 60), at(13.5, 60), ...over], flat)).toBeNull()
  })

  it('stays up under a viaduct, whose shade is mapped as a tunnel', () => {
    const line = [rail(-400, -12), rail(-12, 12, 'tunnel'), rail(12, 400)]
    expect(railCuttings([...line, street([[0, -80], [0, 80]], 'bridge')], flat)).toBeNull()
    // A street on the ground over the same piece says the opposite.
    expect(railCuttings([...line, street([[0, -80], [0, 80]])], flat)).not.toBeNull()
  })

  it('leads level into a tunnel under a street, and leaves the street over it', () => {
    const cut = railCuttings([rail(-400, 0), rail(0, 170, 'tunnel'), street([[12, -80], [12, 80]])], flat)!
    expect(cut.at(-2, 0, 100)).toBeCloseTo(100 - RAIL_UNDER_M, 1)
    expect(cut.at(12, 0, 100)).toBe(100)
    expect(cut.at(3, 6, 100)).toBe(100)
  })
})
