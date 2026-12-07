import { describe, expect, it } from 'vitest'
import { GRASS_RADIUS_M, MAX_GRASS_CLUMPS, MAX_NEAR_GRASS, MAX_SHRUBS, seedUndergrowth } from './undergrowth'

const square = (h: number) => [{ x: -h, y: -h }, { x: h, y: -h }, { x: h, y: h }, { x: -h, y: h }]

describe('seedUndergrowth', () => {
  it('is deterministic and respects the caps', () => {
    const trees = Array.from({ length: 6000 }, (_, i) => ({ id: `t${i}`, x: (i % 80) * 5 - 200, y: Math.floor(i / 80) * 5 - 200, radiusM: 3 }))
    const input = { trees, greens: [], openGround: true, blocked: () => false }
    const a = seedUndergrowth(input)
    const b = seedUndergrowth(input)
    expect(a).toEqual(b)
    expect(a.shrubs.length).toBeGreaterThan(0)
    expect(a.shrubs.length).toBeLessThanOrEqual(MAX_SHRUBS)
    expect(a.grass.length).toBeLessThanOrEqual(MAX_GRASS_CLUMPS + MAX_NEAR_GRASS)
    for (const g of a.grass) expect(Math.hypot(g.x, g.y)).toBeLessThanOrEqual(GRASS_RADIUS_M + 6)
  })

  it('grows nothing where blocked', () => {
    const blocked = (x: number) => x < 0
    const r = seedUndergrowth({ trees: [{ id: 'a', x: 10, y: 0, radiusM: 4 }], greens: [], openGround: true, blocked })
    expect([...r.shrubs, ...r.grass].every((p) => p.x >= 0)).toBe(true)
  })

  it('keeps grass inside green polygons on non-mountain sites', () => {
    const r = seedUndergrowth({ trees: [], greens: [square(30)], openGround: false, blocked: () => false })
    expect(r.grass.length).toBeGreaterThan(0)
    expect(r.grass.every((p) => Math.abs(p.x) <= 30 && Math.abs(p.y) <= 30)).toBe(true)
  })
})
