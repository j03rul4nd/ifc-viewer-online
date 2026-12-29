import { describe, expect, it } from 'vitest'
import { keptClear, snowBankSteps, type Street } from './snow-banks'
import { lodgeStoreys, snowLodge } from './snow-lodges'
import { treeCushions } from './snow-trees'
import { maskAt } from './alpine-woods'
import type { OsmFeature } from './osm-features'

const run = <T,>(s: Generator<unknown, T>): T => { for (;;) { const r = s.next(); if (r.done) return r.value } }

describe('walls of ploughed snow', () => {
  const streets: Street[] = [
    { line: [{ x: -60, z: 0 }, { x: 60, z: 0 }], halfM: 3, major: true },
    { line: [{ x: 0, z: 0 }, { x: 0, z: 50 }], halfM: 2.5, major: false },
  ]
  const clear = keptClear(streets, [], [[{ x: 20, z: -12 }, { x: 30, z: -12 }, { x: 30, z: -4.5 }, { x: 20, z: -4.5 }]], 100)
  const walls = run(snowBankSteps(streets, clear, () => false, () => 10, 1, 1e6))

  it('never stands on a carriageway, across a side street or against a house', () => {
    expect(walls.position.length).toBeGreaterThan(900)
    for (let i = 0; i < walls.position.length; i += 3) {
      const [x, y, z] = [walls.position[i], walls.position[i + 1], walls.position[i + 2]]
      if (y < 10.2) continue
      expect(Math.abs(z)).toBeGreaterThan(2.9)
      if (z > 3) expect(Math.abs(x)).toBeGreaterThan(2.4)
      expect(x > 20.5 && x < 29.5 && z < -4.4).toBe(false)
    }
    expect(maskAt(clear, 0, 0)).toBe(true)
  })
  it('faces up, not down', () => {
    let up = 0
    const p = walls.position
    for (let i = 0; i < p.length; i += 9) up += Math.sign((p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) - (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]))
    expect(up).toBeGreaterThan((p.length / 9) * 0.8)
  })
})

describe('lodges of deep-snow country', () => {
  const house = (o: Partial<OsmFeature>): OsmFeature => ({
    id: 'w7', kind: 'building', ring: [{ lat: 42.86, lon: 140.7 }, { lat: 42.8602, lon: 140.7 }, { lat: 42.8602, lon: 140.7003 }, { lat: 42.86, lon: 140.7003 }],
    height: { heightM: 3, minHeightM: 0, estimated: true }, style: { roofShape: 'flat' }, ...o,
  } as OsmFeature)
  it('guesses more floors for more ground, and always the same ones', () => {
    expect(lodgeStoreys(30, 'a')).toBe(1); expect(lodgeStoreys(1500, 'a')).toBeGreaterThan(3)
    expect(snowLodge(house({}), 600, true)).toEqual(snowLodge(house({}), 600, true))
    expect(snowLodge(house({}), 600, true).height.heightM).toBeGreaterThan(9)
  })
  it('leaves what was measured or tagged', () => {
    const tall = house({ height: { heightM: 21, minHeightM: 0, estimated: false } as OsmFeature['height'] })
    expect(snowLodge(tall, 600, true).height.heightM).toBe(21)
    const own = house({ style: { roofShape: 'hipped', roofTagged: true, wallColor: '#aa0000' } as OsmFeature['style'] })
    expect(snowLodge(own, 150, true).style.roofShape).toBe('hipped')
    expect(snowLodge(own, 150, true).style.alpine).toBeUndefined()
  })
})

it('a laden fir stands on the ground, one tall, and stays cheap', () => {
  const g = treeCushions(); g.computeBoundingBox()
  expect(g.boundingBox!.min.y).toBeGreaterThan(-0.12); expect(g.boundingBox!.max.y).toBeLessThanOrEqual(1.02)
  expect(g.attributes.position.count / 3).toBeLessThan(650)
})
