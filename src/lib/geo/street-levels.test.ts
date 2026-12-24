import { describe, expect, it } from 'vitest'
import { designStreetLevels, fairProfile, type LevelledLine, type StreetLine } from './street-levels'

const line = (half: number, ...pts: Array<[number, number]>): StreetLine => ({ points: pts.map(([x, y]) => ({ x, y })), halfWidthM: half })
const length = (l: LevelledLine): number => l.stationM[l.stationM.length - 1]

describe('fairProfile', () => {
  it('leaves a steady climb exactly as it is', () => {
    const ramp = Array.from({ length: 40 }, (_, i) => 3 + i * 0.4)
    fairProfile(ramp, ramp.map(() => 1), 2000).forEach((z, i) => expect(z).toBeCloseTo(ramp[i], 4))
  })
  it('goes through a level that is held, without a corner', () => {
    const weight = Array.from({ length: 41 }, (_, i) => (i === 20 ? 1e6 : 1))
    const z = fairProfile(weight.map((w) => (w > 1 ? 2 : 0)), weight, 500)
    expect(z[20]).toBeCloseTo(2, 2)
    for (let i = 1; i < 40; i++) expect(Math.abs(z[i - 1] - 2 * z[i] + z[i + 1])).toBeLessThan(0.2)
  })
})

describe('designStreetLevels', () => {
  it('takes the bumps of the data out of a street and keeps its hill', () => {
    const hill = (x: number): number => 0.08 * x
    const bumpy = (x: number): number => hill(x) + Math.sin(x / 3) * 0.6
    const [l] = designStreetLevels([line(4, [0, 0], [300, 0])], (x) => bumpy(x))
    for (let s = 30; s < 270; s += 3) {
      expect(Math.abs(l.at(s) - hill(s))).toBeLessThan(0.12)
      expect(Math.abs(l.at(s - 4) - 2 * l.at(s) + l.at(s + 4))).toBeLessThan(0.03)
    }
  })

  it('treats a street drawn in several ways as one', () => {
    const whole = designStreetLevels([line(4, [0, 0], [200, 0])], (x) => Math.sin(x / 9))
    const parts = designStreetLevels([line(4, [120, 0], [70, 0]), line(4, [0, 0], [70, 0]), line(4, [120, 0], [200, 0])], (x) => Math.sin(x / 9))
    expect(parts).toHaveLength(1)
    for (const s of [5, 69, 71, 119, 121, 190]) {
      const [a, b] = [parts[0].at(s), parts[0].at(200 - s)]
      expect(Math.min(Math.abs(a - whole[0].at(s)), Math.abs(b - whole[0].at(s)))).toBeLessThan(0.05)
    }
  })

  it('brings a side street to the level of the one it runs into, and off it without a corner', () => {
    // A hillside of 20 %: the main street along it, the side street straight up.
    const ground = (_x: number, y: number): number => 50 + 0.2 * y
    const lines = designStreetLevels([line(3, [0, 0], [0, 80]), line(4, [-100, 0], [100, 0])], ground)
    const side = lines.find((l) => l.halfWidthM === 3)!
    // Level across the whole carriageway it joins.
    for (const s of [0, 2, 4]) expect(Math.abs(side.at(s) - 50)).toBeLessThan(0.08)
    for (let s = 1; s < 70; s++) expect(Math.abs(side.at(s - 1) - 2 * side.at(s) + side.at(s + 1))).toBeLessThan(0.07)
    // And up on the hill it is the hill's.
    expect(Math.abs(side.at(70) - 64)).toBeLessThan(0.3)
  })

  it('lays a pavement mapped as a way of its own level with its street', () => {
    const ground = (_x: number, y: number): number => 0.3 * y
    const lines = designStreetLevels([line(4, [-100, 0], [100, 0]), line(1, [-100, 6], [100, 6])], ground)
    const walk = lines.find((l) => l.halfWidthM === 1)!
    for (let s = 5; s < length(walk) - 5; s += 5) expect(Math.abs(walk.at(s))).toBeLessThan(0.05)
  })

  it('keeps the next street up a terraced hill on its own level', () => {
    const ground = (_x: number, y: number): number => 0.35 * y
    const lines = designStreetLevels([line(4, [-100, 0], [100, 0]), line(3.5, [-100, 12], [100, 12])], ground)
    expect(lines.find((l) => l.halfWidthM === 3.5)!.at(100)).toBeCloseTo(4.2, 1)
  })

  it('closes a roundabout on itself', () => {
    const ring = Array.from({ length: 25 }, (_, i): [number, number] => [20 * Math.cos((i / 12) * Math.PI), 20 * Math.sin((i / 12) * Math.PI)])
    const [l] = designStreetLevels([line(4, ...ring)], (x, y) => 0.1 * x + 0.05 * y)
    const end = length(l)
    expect(Math.abs(l.at(0) - l.at(end))).toBeLessThan(0.02)
    expect(Math.abs(l.at(end - 3) - 2 * l.at(0) + l.at(3))).toBeLessThan(0.06)
  })
})
