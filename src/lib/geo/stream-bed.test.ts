import { describe, expect, it } from 'vitest'
import { GULLY_M, bedDressing, bedHalves, bedOutline, dense, isDryCourse, streamGullies } from './stream-bed'

const flat = () => 100
const line = [{ x: 0, y: -100 }, { x: 0, y: 100 }]

describe('a stream that is dry most days', () => {
  it('is what the map says is intermittent, and small', () => {
    expect(isDryCourse({ waterway: 'stream', intermittent: 'yes' })).toBe(true)
    expect(isDryCourse({ waterway: 'ditch', seasonal: 'winter' })).toBe(true)
    expect(isDryCourse({ waterway: 'stream' })).toBe(false)
    expect(isDryCourse({ waterway: 'stream', intermittent: 'no' })).toBe(false)
    expect(isDryCourse({ waterway: 'river', intermittent: 'yes' })).toBe(false)
  })

  it('has a bed that swells and narrows round its width, the same each time', () => {
    const half = bedHalves(dense(line), 3, 'a')
    expect(Math.min(...half)).toBeGreaterThan(0.7)
    expect(Math.max(...half)).toBeLessThan(2.3)
    expect(Math.max(...half) - Math.min(...half)).toBeGreaterThan(0.4)
    expect(bedHalves(dense(line), 3, 'a')).toEqual(half)
    const ring = bedOutline([{ lat: 41, lon: 1 }, { lat: 41.001, lon: 1 }], 3, 'a')!
    expect(ring[0]).toEqual(ring[ring.length - 1])
    expect(ring.length).toBeGreaterThan(40)
  })

  it('lies a little below the land beside it, with banks', () => {
    const at = streamGullies([{ line, widthM: 3 }], flat)!
    expect(at(0, 0, 100)).toBeCloseTo(100 - GULLY_M)
    expect(at(1.8, 0, 100)).toBeCloseTo(100 - GULLY_M)
    expect(at(3, 0, 100)).toBeGreaterThan(at(1.8, 0, 100))
    expect(at(6, 0, 100)).toBe(100)
  })

  it('is not dug where the elevation has the gully already', () => {
    expect(streamGullies([{ line, widthM: 3 }], (x) => 100 + Math.abs(x) * 0.4)).toBeNull()
  })

  it('leaves the street over it and the wall beside it where they are', () => {
    const at = streamGullies([{ line, widthM: 3 }], flat, [{ line: [{ x: -50, y: 0 }, { x: 50, y: 0 }], halfM: 4 }])!
    expect(at(0, 0, 100)).toBe(100)
    expect(at(0, 4.5, 100)).toBe(100)
    expect(at(0, 20, 100)).toBeCloseTo(100 - GULLY_M)
  })

  it('has its stones in the bed and its cane beside it', () => {
    const { stones, cane } = bedDressing(line, 3, 'a')
    expect(stones.length).toBeGreaterThan(60)
    expect(cane.length).toBeGreaterThan(10)
    for (const s of stones) expect(Math.abs(s.x)).toBeLessThan(2.4)
    for (const c of cane) expect(Math.abs(c.x)).toBeGreaterThan(0.7)
  })
})
