import { describe, expect, it } from 'vitest'
import { sheetBandHeight } from './sheet-geometry'

describe('sheetBandHeight', () => {
  it('follows the finger while dragging', () => {
    expect(sheetBandHeight(733, 304, null)).toBe(429)
    expect(sheetBandHeight(733, 500, null)).toBe(233)
  })
  it('has its final height from the first frame when rising', () => {
    expect(sheetBandHeight(733, 733, 304)).toBe(429) // just opened, no frame painted yet
    expect(sheetBandHeight(733, 313, 304)).toBe(429) // stalled 9 px short
  })
  it('follows y when lowering, so the content does not jump', () => {
    expect(sheetBandHeight(733, 304, 554)).toBe(429)
    expect(sheetBandHeight(733, 554, 554)).toBe(179)
  })
  it('is never taller than the sheet nor negative', () => {
    expect(sheetBandHeight(658, -76, null)).toBe(658)
    expect(sheetBandHeight(658, 900, null)).toBe(0)
  })
})
