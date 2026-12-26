import { describe, expect, it } from 'vitest'
import { bareBays, openingFinder, ringOpenings, wallPieces, type Hole, type WallOpening } from './wall-openings'

const S = { x: 0, y: -1 }
const garage = (x: number, over: Partial<WallOpening> = {}): WallOpening => ({ id: `g${x}`, at: { x, y: 0 }, n: S, halfM: 1.5, z0: 0.3, z1: 2.7, ...over })
const bays = { bayM: 4, u0: 0, footM: 0, floorM: 4 }
const area = (p: ReturnType<typeof wallPieces>): number => p.reduce((s, r) => s + (r[1] - r[0]) * (r[3] - r[2]), 0)

describe('openingFinder', () => {
  it('finds a garage in the wall it lies in, and in no wall that looks another way', () => {
    const find = openingFinder([garage(10)])
    expect(find({ x: 20, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 }, 12)).toHaveLength(0)
    const [h] = find({ x: 0, y: 0 }, { x: 20, y: 0 }, S, 12)
    expect([h.u0, h.u1]).toEqual([8.5, 11.5])
  })
  it('gives each opening to one wall only', () => {
    const find = openingFinder([garage(10)])
    expect(find({ x: 0, y: 0 }, { x: 20, y: 0 }, S, 12)).toHaveLength(1)
    expect(find({ x: 0, y: 0 }, { x: 20, y: 0 }, S, 12)).toHaveLength(0)
  })
  it('never cuts a corner of the house', () => {
    expect(openingFinder([garage(1)])({ x: 0, y: 0 }, { x: 20, y: 0 }, S, 12)).toHaveLength(0)
  })
  it('fits two shops at one point into two bays, side by side', () => {
    const shop = (id: string, x: number): WallOpening => garage(x, { id, fits: true })
    const got = openingFinder([shop('a', 10), shop('b', 10.4)])({ x: 0, y: 0 }, { x: 20, y: 0 }, S, 12, bays)
    expect(got).toHaveLength(2)
    expect(got[0].u1).toBeLessThan(got[1].u0)
    for (const h of got) expect(((h.u0 + h.u1) / 2 - 2) % 4).toBeCloseTo(0, 6)
  })
  it('asks nothing of a wall a shop is not before', () => {
    expect(openingFinder([garage(26, { fits: true })])({ x: 0, y: 0 }, { x: 20, y: 0 }, S, 12, bays)).toHaveLength(0)
  })
})

describe('wallPieces', () => {
  const hole = { id: 'h', u0: 8.5, u1: 11.5, z0: 0.3, z1: 2.7, of: garage(10) } as Hole
  it('covers all of the wall but the hole, once', () => {
    const bare = bareBays([hole], bays), got = wallPieces(20, -0.5, 12, [hole], bare, 4)
    expect(area(got)).toBeCloseTo(20 * 12.5 - 3 * 2.4, 6)
    for (const [a, b, lo, hi] of got) expect(b <= hole.u0 + 1e-9 || a >= hole.u1 - 1e-9 || hi <= hole.z0 + 1e-9 || lo >= hole.z1 - 1e-9).toBe(true)
  })
  it('paints no bay the hole goes through', () => {
    expect(bareBays([hole], bays)).toEqual([[8, 12]])
    expect(bareBays([{ ...hole, u0: 10.5, u1: 13.5 }], bays)).toEqual([[8, 16]])
    const got = wallPieces(20, 0, 12, [hole], [[8, 12]], 4)
    expect(got.filter((p) => p[4]).every((p) => p[0] >= 8 && p[1] <= 12 && p[3] <= 4)).toBe(true)
  })
  it('takes the half of a bay that is in the next wall of the same face', () => {
    const w = (x: number, y: number, u0: number): Parameters<typeof ringOpenings>[0][number] => ({ at: { x, y }, blind: false, u0, topM: 12, bays: { ...bays, u0 } })
    // A face of 20 m in two walls, the node at 9 m: the bay from 8 to 12 is in both.
    const got = ringOpenings([w(0, 0, 0), w(9, 0, 9), w(20, 0, 0), w(20, 9, 0), w(0, 9, 0)], openingFinder([garage(11)]))
    expect(got[1].holes).toHaveLength(1)
    expect(got[0].bare).toEqual([[8, 9]])
    expect(got[1].bare[0][0]).toBe(0)
  })
  it('leaves a wall with no holes whole', () => expect(wallPieces(20, 0, 12, [])).toEqual([[0, 20, 0, 12, 0]]))
})
