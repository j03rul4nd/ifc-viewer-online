import { describe, expect, it } from 'vitest'
import { circleOf, roundRings } from './ring-round'
import { parseOsmFeatures } from './osm-features'

const LAT = 40.65, LON = -4.7, kx = 111_320 * Math.cos((LAT * Math.PI) / 180), ky = 111_132
const at = (x: number, y: number) => ({ lat: LAT + y / ky, lon: LON + x / kx })
const on = (r: number, deg: number) => at(Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r)
const far = (p: { lat: number; lon: number }) => Math.hypot((p.lon - LON) * kx, (p.lat - LAT) * ky)

describe('a roundabout is round', () => {
  it('finds the circle and says no to a line', () => {
    expect(circleOf([{ x: 13, y: 5 }, { x: 3, y: 15 }, { x: -7, y: 5 }, { x: 3, y: -5 }])!.r).toBeCloseTo(10)
    expect(circleOf([0, 1, 2, 3].map((x) => ({ x, y: 0 })))).toBeNull()
  })
  it('bends the stretches of a ring that is cut at every arm, and moves no mapped point', () => {
    const cut = [0, 60, 120, 180, 240, 300, 360].map((d) => on(15, d % 360)), ways = cut.slice(1).map((p, i) => [cut[i], p])
    const got = roundRings(ways)
    expect(got.size).toBe(6)
    for (const [i, line] of got) {
      expect(line[0]).toBe(ways[i][0]); expect(line[line.length - 1]).toBe(ways[i][1])
      for (const p of line) expect(far(p)).toBeCloseTo(15, 1)
    }
  })
  it('leaves an oval, a square and a lone bend as mapped', () => {
    expect(roundRings([[at(40, 0), at(0, 12), at(-40, 0), at(0, -12), at(40, 0)]]).size).toBe(0)
    expect(roundRings([[at(30, 30), at(0, 30), at(-30, 30), at(-30, 0), at(-30, -30), at(0, -30), at(30, -30), at(30, 0), at(30, 30)]]).size).toBe(0)
    expect(roundRings([[on(20, 0), on(20, 20), on(20, 40), on(20, 60)]]).size).toBe(0)
  })
  it('reaches the streets, and only roundabouts', () => {
    const geometry = [0, 72, 144, 216, 288, 0].map((d) => on(12, d))
    const f = parseOsmFeatures({ elements: [{ type: 'way', id: 1, tags: { highway: 'residential', junction: 'roundabout' }, geometry }, { type: 'way', id: 2, tags: { highway: 'residential' }, geometry }] })
    expect(f.find((x) => x.id === 'w1')!.ring!.length).toBeGreaterThan(20)
    expect(f.find((x) => x.id === 'w2')!.ring!.length).toBe(6)
  })
})
