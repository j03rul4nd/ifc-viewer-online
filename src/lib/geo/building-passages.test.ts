import { describe, expect, it } from 'vitest'
import { passageOpenings } from './building-passages'

const LAT = 41.4, LON = 2.17, KX = 111_320 * Math.cos((LAT * Math.PI) / 180), KY = 111_132
const way = (id: number, r: ReadonlyArray<readonly [number, number]>, tags: Record<string, string>): object => ({ type: 'way', id, tags, geometry: r.map(([x, y]) => ({ lat: LAT + y / KY, lon: LON + x / KX })) })
const block = way(1, [[0, 0], [30, 0], [30, 12], [0, 12], [0, 0]], { building: 'yes' })
const through = { highway: 'footway', tunnel: 'building_passage' }

describe('passageOpenings', () => {
  it('opens both facades a path goes through, each looking out', () => {
    const got = passageOpenings([block, way(2, [[10, 0], [10, 12]], through)]).map((f) => f.style.garageDoor!)
    expect(got.map((d) => Math.round(d.outDeg))).toEqual([180, 0])
    expect(got[0].passageM).toBeCloseTo(12, 1)
  })
  it('opens nothing in the middle of one mapped in pieces', () => {
    expect(passageOpenings([block, way(2, [[10, 0], [10, 6]], through), way(3, [[10, 6], [10, 12]], through)])).toHaveLength(2)
  })
  it('stays inside a wall narrower than the way, and needs one', () => {
    expect(passageOpenings([way(2, [[10, 0], [10, 12]], through)])).toHaveLength(0)
    const slim = way(1, [[9, 0], [11, 0], [11, 12], [9, 12], [9, 0]], { building: 'yes' })
    expect(passageOpenings([slim, way(2, [[10, 0], [10, 12]], through)])[0].style.garageDoor!.widthM).toBeLessThan(2)
  })
})
