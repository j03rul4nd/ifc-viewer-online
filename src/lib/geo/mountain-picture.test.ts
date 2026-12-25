import { describe, expect, it } from 'vitest'
import { castShade, reliefPicture } from './mountain-picture'

const N = 64, CELL = 20
const field = (f: (x: number, y: number) => number): Float32Array => {
  const h = new Float32Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = f(x, y)
  return h
}

describe('the relief as light', () => {
  it('a slope that falls to the east faces east, and level ground faces up', () => {
    const p = reliefPicture(field((x) => -x * CELL), N, CELL), k = (32 * N + 32) * 4
    expect(p[k] / 127.5 - 1).toBeCloseTo(Math.SQRT1_2, 2)
    expect(p[k + 1] / 127.5 - 1).toBeCloseTo(0, 2)
    const flat = reliefPicture(field(() => 900), N, CELL)
    expect([...flat.slice(k, k + 4)]).toEqual([128, 128, 128, 128])
  })
  it('rows run south: ground that falls to the south faces south', () => {
    const p = reliefPicture(field((_, y) => -y * CELL), N, CELL), k = (32 * N + 32) * 4
    expect(p[k + 1] / 127.5 - 1).toBeCloseTo(-Math.SQRT1_2, 2)
  })
  it('a ridge is told from a gully', () => {
    const k = (32 * N + 32) * 4 + 2
    expect(reliefPicture(field((x) => -Math.abs(x - 32) * CELL), N, CELL)[k]).toBeGreaterThan(200)
    expect(reliefPicture(field((x) => Math.abs(x - 32) * CELL), N, CELL)[k]).toBeLessThan(60)
  })
})

describe('the shade of the mountains', () => {
  // A wall of 200 m down the middle, from north to south.
  const wall = field((x) => (x >= 31 && x <= 32 ? 200 : 0))
  const at = (s: Uint8Array, x: number, y = 32): number => s[y * N + x]
  const sun = (azDeg: number, altDeg: number): { e: number; n: number; u: number } => {
    const a = (azDeg * Math.PI) / 180, h = (altDeg * Math.PI) / 180
    return { e: Math.cos(h) * Math.sin(a), n: Math.cos(h) * Math.cos(a), u: Math.sin(h) }
  }
  it('falls away from the sun, as far as the height asks for', () => {
    const s = castShade(wall, N, CELL, sun(90, 45))
    // Sun in the east at 45 degrees: 200 m of shade to the west, ten cells.
    expect(at(s, 27)).toBe(0)
    expect(at(s, 18)).toBe(255)
    expect(at(s, 40)).toBe(255)
  })
  it('turns with the sun', () => {
    const s = castShade(wall, N, CELL, sun(270, 45))
    expect(at(s, 36)).toBe(0)
    expect(at(s, 24)).toBe(255)
    // Along the wall there is next to none beside it.
    expect(at(castShade(wall, N, CELL, sun(180, 45)), 36)).toBe(255)
  })
  it('no sun, no light; overhead, no shade', () => {
    expect(at(castShade(wall, N, CELL, sun(90, 0)), 5)).toBe(0)
    expect(at(castShade(wall, N, CELL, { e: 0, n: 0, u: 1 }), 30)).toBe(255)
  })
})
