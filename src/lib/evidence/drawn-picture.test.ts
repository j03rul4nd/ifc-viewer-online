import { describe, expect, it } from 'vitest'
import { onePaper, PAPER } from './drawn-picture'

const picture = (at: (x: number, y: number) => [number, number, number, number]): Uint8Array => { const d = new Uint8Array(100 * 100 * 4); for (let y = 0; y < 100; y++) for (let x = 0; x < 100; x++) d.set(at(x, y), (y * 100 + x) * 4); return d }

describe('a plan or a photo', () => {
  it('a sheet with lines is a drawing, white, dark or see-through', () => {
    for (const paper of [[255, 255, 255, 255], [20, 24, 30, 255], [0, 0, 0, 0]] as const) expect(onePaper(picture((x, y) => (x % 12 === 0 || y % 20 === 0 ? [120, 120, 120, 255] : [...paper])))).toBeGreaterThan(PAPER)
  })
  it('a platform with its light and its shadow is not', () => {
    expect(onePaper(picture((x, y) => { const v = 40 + x * 1.3 + y * 0.6 + ((x * 7 + y * 13) % 17); return [v, v * 0.95, v * 0.85, 255] }))).toBeLessThan(PAPER / 2)
  })
})
