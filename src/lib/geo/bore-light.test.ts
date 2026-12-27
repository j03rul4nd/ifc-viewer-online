import { describe, expect, it } from 'vitest'
import { BORE_PAD_M, boreLight, type BoreLamp } from './bore-light'

/** Two rows, 3 m apart, a lamp every 5 m, along a line turned by `yaw`, climbing 2 %. */
const rows = (length: number, yaw = 0, every = 5): BoreLamp[] => {
  const out: BoreLamp[] = []
  for (let u = 0; u <= length; u += every) for (const v of [-1.5, 1.5]) out.push({ x: 100 + u * Math.cos(yaw) - v * Math.sin(yaw), y: 6 + u * 0.02, z: -40 + u * Math.sin(yaw) + v * Math.cos(yaw), long: 1.5 })
  return out
}

describe('the light of a bore', () => {
  it('has the two rows where they hang, whichever way the bore goes', () => {
    for (const yaw of [0, 0.7, -1.2]) {
      const b = boreLight(rows(200, yaw))!
      expect(b.size[0]).toBeCloseTo(200 + 2 * BORE_PAD_M, 1)
      for (let i = 10; i < b.n - 10; i++) {
        const u = b.min[0] + (i / (b.n - 1)) * b.size[0], y = b.min[1] + b.line[i * 4 + 1], v = b.min[2] + b.line[i * 4]
        const x = u * b.cos - v * b.sin, z = u * b.sin + v * b.cos, along = (x - 100) * Math.cos(yaw) + (z + 40) * Math.sin(yaw)
        expect(Math.abs(-(x - 100) * Math.sin(yaw) + (z + 40) * Math.cos(yaw))).toBeLessThan(0.05)
        expect(y).toBeCloseTo(6 + along * 0.02, 1)
        expect(b.line[i * 4 + 2]).toBeCloseTo(1.5, 1)
      }
    }
  })
  it('is even between one lamp and the next', () => {
    const b = boreLight(rows(200))!, much = Array.from({ length: b.n }, (_, i) => b.line[i * 4 + 3]).slice(15, -15)
    expect(Math.max(...much) - Math.min(...much)).toBeLessThan(0.05)
  })
  it('is brighter where the lamps hang closer, as behind a mouth', () => {
    const b = boreLight([...rows(200), ...rows(40, 0, 1.25)])!
    expect(b.line[14 * 4 + 3]).toBeGreaterThan(2 * b.line[(b.n - 20) * 4 + 3])
  })
  it('follows a bend, and leaves the low lamps of a way out aside', () => {
    const bend = rows(200).map((p) => ({ ...p, z: p.z + ((p.x - 100) / 200) ** 2 * 12 })), low = [0, 1, 2, 3].map((i) => ({ x: 200 + i, y: 3.5, z: -30, long: 0.6 }))
    const b = boreLight([...bend, ...low])!
    for (let i = 10; i < b.n - 10; i++) expect(b.line[i * 4 + 2]).toBeLessThan(1.7)
  })
  it('is no bore: few lamps, a short room, a wide hall', () => {
    expect(boreLight(rows(10))).toBeNull()
    expect(boreLight(rows(40))).toBeNull()
    expect(boreLight(rows(200).flatMap((p) => [-12, 0, 12].map((d) => ({ ...p, z: p.z + d }))))).toBeNull()
  })
})
