import { describe, expect, it } from 'vitest'
import { gaze, isWhole, onWindow, turned, underWindow } from './sphere'

describe('looking around', () => {
  const g = { deg: 350, up: 10, field: 70 }
  it('what it looks at is in the middle', () => { const p = onWindow(g, 350, 10, 1.6)!; expect([p.x, p.y].map((x) => +x.toFixed(6))).toEqual([0.5, 0.5]) })
  it('to the right of the north goes on to the right', () => { expect(onWindow(g, 5, 10, 1.6)!.x).toBeGreaterThan(0.5); expect(onWindow(g, 340, 10, 1.6)!.x).toBeLessThan(0.5); expect(onWindow(g, 350, 20, 1.6)!.y).toBeLessThan(0.5) })
  it('behind is not seen', () => { expect(onWindow(g, 170, 0, 1.6)).toBeNull(); expect(onWindow(g, 80, 10, 1.6)).toBeNull() })
  it('from the window to the direction and back', () => { for (const [x, y] of [[0.1, 0.2], [0.9, 0.8], [0.5, 0.05]]) { const d = underWindow(g, x, y, 1.6), p = onWindow(g, d.deg, d.up, 1.6)!; expect(p.x).toBeCloseTo(x, 6); expect(p.y).toBeCloseTo(y, 6) } })
  it('never upside down, and never through a needle', () => { expect(gaze({ deg: -10, up: 120, field: 3 })).toEqual({ deg: 350, up: 89, field: 25 }); expect(turned(-720)).toBe(0) })
  it('a wide photo of a phone is not a whole turn', () => { const p = (acrossDeg: number | null) => ({ kind: 'panorama' as const, read: { pano: { projection: 'equirectangular', heading: null, pitch: null, roll: null, acrossDeg } } }) as Parameters<typeof isWhole>[0]; expect(isWhole(p(null))).toBe(true); expect(isWhole(p(360))).toBe(true); expect(isWhole(p(180))).toBe(false) })
})
