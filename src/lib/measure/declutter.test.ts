import { describe, expect, it } from 'vitest'
import { declutter, tagSize, type TagBox } from './declutter'

const tag = (x: number, y: number, over: Partial<TagBox> = {}): TagBox => ({ at: { x, y }, w: 60, h: 20, rank: 0, shown: false, ...over })

describe('declutter', () => {
  it('keeps tags that do not touch, and one of those that do', () => {
    expect(declutter([tag(0, 0), tag(200, 0), tag(10, 4)])).toEqual([true, true, false])
  })
  it('the more important one wins, then the one already there', () => {
    expect(declutter([tag(0, 0), tag(10, 0, { rank: 2 })])).toEqual([false, true])
    expect(declutter([tag(0, 0), tag(10, 0, { shown: true })])).toEqual([false, true])
  })
  it('finds overlaps across cells and below zero', () => {
    expect(declutter([tag(-2, 64), tag(30, 66)])).toEqual([true, false])
  })
  it('an off-screen tag takes no place', () => {
    expect(declutter([tag(0, 0, { at: null, rank: 9 }), tag(0, 0)])).toEqual([false, true])
  })
  it('handles thousands quickly', () => {
    const many = Array.from({ length: 5000 }, (_, i) => tag((i * 37) % 1400, (i * 91) % 900))
    const t = performance.now()
    const kept = declutter(many).filter(Boolean).length
    expect(kept).toBeGreaterThan(100)
    expect(kept).toBeLessThan(1400)
    expect(performance.now() - t).toBeLessThan(1500)
  })
  it('sizes a tag by its longest line', () => {
    expect(tagSize('X 1,00\nY 12,00 m').h).toBeGreaterThan(tagSize('1,00 m').h)
    expect(tagSize('12,345 m').w).toBeGreaterThan(tagSize('1 m').w)
  })
})
