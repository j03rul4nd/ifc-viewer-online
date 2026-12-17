import { describe, expect, it } from 'vitest'
import { isPaleOnPaper } from './pdf-text-raster'

const px = (n: number, r: number, g: number, b: number, a = 255): number[] => Array.from({ length: n }, () => [r, g, b, a]).flat()

describe('isPaleOnPaper', () => {
  it('finds the white version of a logo, whatever is transparent around it', () => {
    expect(isPaleOnPaper([...px(90, 0, 0, 0, 0), ...px(10, 255, 255, 255)])).toBe(true)
  })
  it('leaves a logo alone when it has ink of its own', () => {
    expect(isPaleOnPaper([...px(90, 255, 255, 255), ...px(10, 10, 79, 138)])).toBe(false)
    expect(isPaleOnPaper(px(50, 10, 79, 138))).toBe(false)
  })
  it('does not put a plate behind an empty picture', () => {
    expect(isPaleOnPaper(px(20, 0, 0, 0, 0))).toBe(false)
  })
})
