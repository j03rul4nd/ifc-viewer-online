import { describe, it, expect } from 'vitest'
import { nearestScreenPoint } from './point-pick'

const pts = [
  { x: 100, y: 100, depth: 10 },
  { x: 104, y: 100, depth: 50 },
  { x: 300, y: 300, depth: 5 },
]

describe('nearestScreenPoint (T-354i)', () => {
  it('picks the nearest within the radius', () => {
    expect(nearestScreenPoint(pts, (p) => p, 103, 100, 12)).toBe(1)
  })
  it('returns -1 outside the radius', () => {
    expect(nearestScreenPoint(pts, (p) => p, 200, 200, 12)).toBe(-1)
  })
  it('skips candidates behind a nearer hit or behind the camera', () => {
    expect(nearestScreenPoint(pts, (p) => p, 103, 100, 12, 20)).toBe(0)
    expect(nearestScreenPoint(pts, (p) => (p.depth === 10 ? null : p), 101, 100, 12, 20)).toBe(-1)
  })
})
