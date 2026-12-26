import { describe, expect, it } from 'vitest'
import { alpineHouse, alpineRoof, isAlpineVillage } from './alpine-houses'
import type { OsmFeature } from './osm-features'

const house = (style: object, heightM = 9): OsmFeature => ({ id: 'w1', kind: 'building', height: { heightM, minHeightM: 0, estimated: true }, style } as unknown as OsmFeature)

describe('alpine houses', () => {
  it('starts at mountain height, in Europe only', () => {
    expect(isAlpineVillage(42.58, 1.65, 1700)).toBe(true)
    expect(isAlpineVillage(41.39, 2.17, 30)).toBe(false)
    expect(isAlpineVillage(35.7, 139.7, 1700)).toBe(false)
  })
  it('leaves what somebody described alone', () => {
    expect(alpineHouse(house({})).style.alpine).toBe(true)
    expect(alpineHouse(house({ wallMaterial: 'glass' })).style.alpine).toBeUndefined()
    expect(alpineHouse(house({ use: 'industrial' })).style.alpine).toBeUndefined()
    expect(alpineHouse(house({ use: 'temple' })).style.alpine).toBe('church')
    expect(alpineHouse(house({}, 60)).style.alpine).toBeUndefined()
  })
  it('stands out past every wall, lower there, with slopes that face up and gables that do not', () => {
    const ring = [{ x: -8, y: -5 }, { x: 8, y: -5 }, { x: 8, y: 5 }, { x: -8, y: 5 }]
    const s = alpineRoof({ ring, axis: { x: 1, y: 0 }, eaveM: 6, ridgeM: 9, roof: [0.3, 0.3, 0.3], wall: [0.4, 0.3, 0.2] })
    let minY = 0, maxX = 0, low = 99, top = 0
    for (let i = 0; i < s.pos.length; i += 3) { minY = Math.min(minY, s.pos[i + 1]); maxX = Math.max(maxX, s.pos[i]); low = Math.min(low, s.pos[i + 2]); top = Math.max(top, s.pos[i + 2]) }
    expect(minY).toBeCloseTo(-5.85, 2)
    expect(maxX).toBeCloseTo(8.85, 2)
    expect(top).toBe(9)
    expect(low).toBeGreaterThan(5)
    // Slate looks up, on both sides of the ridge.
    const slate = [...Array(s.pos.length / 9).keys()].filter((t) => s.col[t * 9] === 0.3).map((t) => [s.nor[t * 9 + 1], s.nor[t * 9 + 2]])
    expect(slate).toHaveLength(4)
    expect(slate.every(([, z]) => z > 0.8)).toBe(true)
    expect(slate.some(([y]) => y < -0.3) && slate.some(([y]) => y > 0.3)).toBe(true)
  })
})
