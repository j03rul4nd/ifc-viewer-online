import { describe, expect, it } from 'vitest'
import {
  NATURE_TONES, naturalGroundColor, natureLines, snowCover, SNOW_SHED_SLOPE_DEG,
} from './natural-ground'

const VIELHA_LAT = 42.69914
const lines = natureLines(VIELHA_LAT)
const lum = (c: { r: number; g: number; b: number }) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
const greenness = (c: { r: number; g: number; b: number }) => c.g - (c.r + c.b) / 2

describe('natural ground (T-363)', () => {
  it('puts the Pyrenean snow line on the summits, not the pastures', () => {
    expect(lines.snowM).toBeGreaterThan(2500)
    expect(lines.snowM).toBeLessThan(2900)
    expect(lines.treeM).toBeLessThan(lines.rockM)
    expect(lines.rockM).toBeLessThan(lines.snowM)
  })

  it('paints the valley around the village green, never pale', () => {
    const c = naturalGroundColor(980, 12, lines)
    expect(greenness(c)).toBeGreaterThan(0.08)
    expect(lum(c)).toBeLessThan(0.75)
  })

  it('has no snow below the line and full snow well above it on gentle ground', () => {
    expect(snowCover(lines.snowM - 300, 10, lines)).toBe(0)
    expect(snowCover(lines.snowM + 300, 10, lines)).toBe(1)
  })

  it('sheds snow on steep faces', () => {
    expect(snowCover(lines.snowM + 300, SNOW_SHED_SLOPE_DEG + 10, lines)).toBe(0)
  })

  it('crosses every belt smoothly: no jump between neighbouring metres', () => {
    let prev = naturalGroundColor(500, 15, lines)
    for (let h = 502; h <= 3200; h += 2) {
      const c = naturalGroundColor(h, 15, lines)
      expect(Math.abs(c.r - prev.r) + Math.abs(c.g - prev.g) + Math.abs(c.b - prev.b)).toBeLessThan(0.02)
      prev = c
    }
  })

  it('turns steep ground to rock at any altitude', () => {
    const c = naturalGroundColor(1100, 60, lines)
    const rock = NATURE_TONES.rock
    expect(Math.abs(c.r - rock.r) + Math.abs(c.g - rock.g) + Math.abs(c.b - rock.b)).toBeLessThan(0.08)
  })
})

describe('open ground nobody mapped', () => {
  it('is dry in the south, green in the north, and not guessed where it is not known', async () => {
    const { wildGround } = await import('./natural-ground')
    expect(wildGround('mediterranean').dry).toBeGreaterThan(wildGround('northern-europe').dry)
    expect(wildGround('generic').show).toBe(0)
    expect(wildGround('montane').show).toBe(0)
  })
})
