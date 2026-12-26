import { describe, expect, it } from 'vitest'
import { boxOf, findDoor, type V } from './entrance-doors'

const rect = (x0: number, y0: number, x1: number, y1: number): V[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const block = rect(0, 0, 20, 12)

describe('the door of a station in a building', () => {
  it('is where the mapped path leaves the building, not the nearest wall', () => {
    // 2 m from the south wall, but the path goes out to the east.
    const d = findDoor({ from: { x: 10, y: 2 }, approaches: [[{ x: 10, y: 2 }, { x: 14, y: 6 }, { x: 30, y: 6 }]], buildings: [block], reach: 14 })!
    expect(d.evidence).toBe('path')
    expect(d.at.x).toBeCloseTo(20, 6); expect(d.at.y).toBeCloseTo(6, 6)
    expect(Math.cos(d.out)).toBeCloseTo(1, 6)
    expect([d.left, d.right]).toEqual([6, 6])
  })

  it('never opens a party wall', () => {
    const next = rect(20, 0, 40, 12)
    const d = findDoor({ from: { x: 18, y: 6 }, approaches: [], buildings: [block, next], reach: 14 })!
    expect(d.evidence).toBe('wall')
    expect(Math.abs(Math.sin(d.out))).toBeCloseTo(1, 6)
    // A path through the wall between them goes on to the far side.
    const through = findDoor({ from: { x: 18, y: 6 }, approaches: [[{ x: 18, y: 6 }, { x: 50, y: 6 }]], buildings: [block, next], reach: 14 })!
    expect(through.at.x).toBeCloseTo(40, 6)
  })

  it('on a corner, looks away from its stairs', () => {
    const d = findDoor({ from: { x: 0, y: 0 }, approaches: [], down: { x: 0, y: 5 }, buildings: [block], reach: 14 })!
    expect(d.evidence).toBe('stairs')
    expect(Math.sin(d.out)).toBeCloseTo(-1, 6)
  })

  it('has none deep inside a hall', () => {
    expect(findDoor({ from: { x: 50, y: 50 }, approaches: [], buildings: [rect(0, 0, 100, 100)], reach: 14 })).toBeNull()
  })

  it('knows a small box from an odd shape', () => {
    const turned = rect(0, 0, 6, 3).map((p) => ({ x: p.x * 0.8 - p.y * 0.6, y: p.x * 0.6 + p.y * 0.8 }))
    const b = boxOf(turned)!
    expect(b.l).toBeCloseTo(6, 6); expect(b.w).toBeCloseTo(3, 6)
    expect(Math.abs(Math.tan(b.yaw))).toBeCloseTo(0.75, 6)
    expect(boxOf([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 10 }, { x: 0, y: 10 }])).toBeNull()
  })
})
