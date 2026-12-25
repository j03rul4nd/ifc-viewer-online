import { describe, expect, it } from 'vitest'
import { streetSurfaceSteps, type P2, type StreetSurfaces } from './street-surface'
import { runToEnd } from './steps'

const area = (r: ReadonlyArray<P2>): number => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j].x * r[i].y - r[i].x * r[j].y; return Math.abs(a) / 2 }

/** A promenade along a lake whose shore is a zigzag, with this many points in it. */
function promenade(points: number): StreetSurfaces {
  const shore: P2[] = Array.from({ length: points }, (_, i) => ({ x: -400 + (800 * i) / (points - 1), y: 8 + (i % 2) * 0.4 }))
  const far = [{ x: 60_000, y: 90_000 }, { x: -60_000, y: 90_000 }]
  return runToEnd(streetSurfaceSteps({
    spans: [{ centre: [{ x: -300, y: 0 }, { x: 300, y: 0 }], halfWidths: [3, 3], ring: false, key: '' }], caps: [], walks: [],
    pavement: [{ ring: [{ x: -300, y: 3 }, { x: 300, y: 3 }, { x: 300, y: 12 }, { x: -300, y: 12 }], firm: false }],
    soft: [[...shore, ...far]],
  }))
}

describe('a street beside a lake with a very long shore', () => {
  it('is joined to the same pavement as beside a short one, and quickly', () => {
    const paved = (s: StreetSurfaces): number => s.pavement.reduce((a, p) => a + area(p.outer) - p.holes.reduce((h, r) => h + area(r), 0), 0)
    const short = paved(promenade(399)), t = performance.now(), long = paved(promenade(1201))
    expect(short).toBeGreaterThan(2500)
    expect(Math.abs(long - short) / short).toBeLessThan(0.01)
    expect(performance.now() - t).toBeLessThan(8000)
  })
})
