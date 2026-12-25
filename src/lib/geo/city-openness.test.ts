import { describe, expect, it } from 'vitest'
import { opennessAt, opennessSteps, opennessWanted, setOpenness, OPEN_UNIFORMS } from './city-openness'
import { runToEnd } from './steps'
import type { BuildingLike } from './building-mesh'

const AT = { lat: 41.38, lon: 2.17 }
const M_LAT = 1 / 111_320, M_LON = M_LAT / Math.cos((AT.lat * Math.PI) / 180)
const box = (x0: number, y0: number, x1: number, y1: number, h: number, hole?: [number, number, number, number]): BuildingLike => {
  const ring = (a: number, b: number, c: number, d: number) => [[a, b], [c, b], [c, d], [a, d]].map(([x, y]) => ({ lat: AT.lat + y * M_LAT, lon: AT.lon + x * M_LON }))
  return { ring: ring(x0, y0, x1, y1), holes: hole ? [ring(...hole)] : undefined, height: { heightM: h, minHeightM: 0, estimated: false, basis: 'tag' } as unknown as BuildingLike['height'] }
}

describe('openness of the city', () => {
  // An alley 6 m wide between two rows, a block with a courtyard, and a square.
  const o = runToEnd(opennessSteps([
    box(-60, 10, 60, 40, 20), box(-60, -26, 60, 4, 20),
    box(-60, -120, 0, -60, 20, [-40, -100, -20, -80]),
    box(200, 200, 215, 215, 60), box(180, 200, 198, 215, 9),
  ], AT))!
  it('can be switched off in the address', () => {
    expect(opennessWanted('')).toBe(true); expect(opennessWanted('?openness=0')).toBe(false)
  })
  it('is full on open ground', () => expect(opennessAt(o, 300, -300)).toBeGreaterThan(0.99))
  it('closes in an alley more than in a courtyard, and in both more than beside one wall', () => {
    const alley = opennessAt(o, 0, 7), court = opennessAt(o, -30, -90), beside = opennessAt(o, 0, 52)
    expect(alley).toBeLessThan(0.55)
    expect(court).toBeLessThan(0.7)
    expect(beside).toBeGreaterThan(alley + 0.15)
    expect(beside).toBeLessThan(0.98)
  })
  it('never goes black: walls give light back', () => {
    let least = 1
    for (let k = 0; k < o.data.length; k++) least = Math.min(least, o.data[k] / 255)
    expect(least).toBeGreaterThan(0.2)
  })
  it('sees the sky from a roof, unless a tower stands over it', () => {
    expect(opennessAt(o, 0, 25, true)).toBeGreaterThan(0.97)
    expect(opennessAt(o, 194, 207, true)).toBeLessThan(0.93)
  })
  it('has no picture where nothing stands, and lets go of the last one', () => {
    expect(runToEnd(opennessSteps([], AT, 64))).toBeNull()
    setOpenness(o); expect(OPEN_UNIFORMS.uOpenOn.value).toBe(1)
    setOpenness(null); expect(OPEN_UNIFORMS.uOpenOn.value).toBe(0)
  })
})
