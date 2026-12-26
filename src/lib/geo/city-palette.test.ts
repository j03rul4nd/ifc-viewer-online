import { describe, expect, it } from 'vitest'
import { settleRoof, settleTagged, settleWall, TAGGED_CHROMA_CAP, toDisplay, toLinear, type Rgb } from './city-palette'

const spread = (c: readonly number[]) => Math.max(...c) - Math.min(...c)
const lum = (c: readonly number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
const BRICK: Rgb = [0.60, 0.38, 0.30], SLATE: Rgb = [0.26, 0.27, 0.29], WHITE: Rgb = [0.88, 0.88, 0.86]

describe('city palette', () => {
  it('keeps the hue and turns the shout down', () => {
    const b = settleWall(BRICK)
    expect(b[0]).toBeGreaterThan(b[1]); expect(b[1]).toBeGreaterThan(b[2])
    // Colour against its own brightness: brick is still brick.
    const real = toLinear(BRICK)
    expect(spread(b) / lum(b)).toBeLessThan((spread(real) / lum(real)) * 0.9)
    expect(spread(b) / lum(b)).toBeGreaterThan((spread(real) / lum(real)) * 0.6)
  })
  it('brings dark and pale walls closer together, in order', () => {
    const [s, w] = [lum(settleWall(SLATE)), lum(settleWall(WHITE))]
    expect(s).toBeLessThan(w)
    expect(w / s).toBeLessThan((lum(toLinear(WHITE)) / lum(toLinear(SLATE))) * 0.7)
  })
  it('puts a roof under the wall of the same material', () => {
    // As drawn: building-mesh lays the deck at 0.88 × 0.9 of the tone.
    expect(lum(settleRoof(BRICK)) * 0.88 * 0.9).toBeLessThan(lum(settleWall(BRICK)))
  })
  it('only caps the chroma of a surveyed colour', () => {
    // Somebody stated how it looks; what is handed to the light is its reflectance.
    const back = toDisplay(settleTagged(BRICK))
    BRICK.forEach((v, k) => expect(back[k]).toBeCloseTo(v, 5))
    const red = settleTagged([1, 0, 0])
    expect(spread(toDisplay(red))).toBeCloseTo(TAGGED_CHROMA_CAP, 5)
    expect(red[0]).toBeGreaterThan(red[1] * 3)
  })
})
