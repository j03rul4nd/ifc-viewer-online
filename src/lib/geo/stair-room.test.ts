import { describe, expect, it } from 'vitest'
import { fitRun, roomBoxes, type P2, type RoomRun } from './stair-room'

const fit = (runs: RoomRun[], walls: P2[][] = []) => runs.map((_, i) => fitRun(i, runs, roomBoxes(runs.map((r) => r.line)), walls, roomBoxes(walls)))
const line = (y0: number, y1: number, halfM: number): RoomRun => ({ line: [{ x: 0, y: y0 }, { x: 30, y: y1 }], halfM })

describe('room for a stair', () => {
  it('keeps its width in the open', () => {
    const [f] = fit([line(0, 0, 1.6)])
    expect(f.left.every((p) => Math.abs(p.y - 1.6) < 1e-9)).toBe(true)
    expect(f.right.every((p) => Math.abs(p.y + 1.6) < 1e-9)).toBe(true)
    expect(f.centre[0]).toEqual({ x: 0, y: 0 })
  })

  it('stops short of a wall', () => {
    const wall = [{ x: 8, y: 1.1 }, { x: 22, y: 1.1 }, { x: 22, y: 6 }, { x: 8, y: 6 }, { x: 8, y: 1.1 }]
    const [f] = fit([line(0, 0, 1.6)], [wall])
    for (const p of f.left) if (p.x > 8 && p.x < 22) expect(p.y).toBeCloseTo(0.8, 6)
    expect(f.right.every((p) => p.y === -1.6)).toBe(true)
  })

  it('shares the street between a stair and an escalator that meet at the foot', () => {
    const [stair, escalator] = fit([line(0, 0, 1.6), line(-0.5, -2.5, 0.55)])
    stair.right.forEach((p, i) => expect(p.y).toBeGreaterThan(escalator.left[i].y + 0.2))
    for (const f of [stair, escalator]) f.left.forEach((p, i) => {
      expect(Math.hypot(p.x - f.right[i].x, p.y - f.right[i].y)).toBeGreaterThan(0.89)
    })
  })
})
