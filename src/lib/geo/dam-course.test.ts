import { describe, expect, it } from 'vitest'
import { clearOfDams, openAtDams } from './dam-course'
import type { OsmFeature } from './osm-features'

const river = [{ x: 0, y: 300 }, { x: 0, y: -300 }]

describe('a river at a dam', () => {
  it('stops at the wall and begins again under it, with points of its own there', () => {
    const runs = openAtDams(river, [{ pts: [{ x: -60, y: 5 }, { x: 60, y: 5 }, { x: 60, y: -15 }, { x: -60, y: -15 }], area: true }])!
    expect(runs).toHaveLength(2)
    expect(Math.min(...runs[0].map((p) => p.y))).toBeGreaterThan(5); expect(Math.max(...runs[1].map((p) => p.y))).toBeLessThan(-15)
    expect(runs[1].length).toBeGreaterThan(15); expect(runs[1][runs[1].length - 1]).toEqual(river[1])
  })
  it('does the same at a dam that is only a line, and leaves alone a river that passes by', () => {
    expect(openAtDams(river, [{ pts: [{ x: -60, y: 0 }, { x: 60, y: 0 }], area: false }])).toHaveLength(2)
    expect(openAtDams(river, [{ pts: [{ x: 40, y: 0 }, { x: 160, y: 0 }], area: false }])).toBeNull()
  })
  it('has no promenade guessed onto its dam', () => {
    const dam = { id: 'w1', kind: 'furniture', ring: [{ lat: 42, lon: 2 }, { lat: 42, lon: 2.003 }], style: { infra: { kind: 'dam' } } } as unknown as OsmFeature, clear = clearOfDams([dam])
    expect(clear([{ lat: 42.0001, lon: 2.0015 }])).toBe(false); expect(clear([{ lat: 42.001, lon: 2.0015 }])).toBe(true)
  })
})
