import { describe, expect, it } from 'vitest'
import { SkinSoup } from './skin-soup'
import { storeFlank, type Flank } from './store-flank'

const flank = (seed: number, len: number, topM: number, more: Partial<Flank> = {}): Flank => ({ a: { x: 0, y: 0 }, b: { x: len, y: 0 }, street: 0, groundM: 5.4, deckM: topM - 1, topM, outM: 0.5, storeyM: 4.4, tone: [0.6, 0.6, 0.6], sign: [0.8, 0.8, 0.8], seed, fine: true, ...more })
const drawn = (f: Flank): SkinSoup => { const s = new SkinSoup(); storeFlank(s, f); s.pad(); return s }

describe('store-flank', () => {
  it('stands on its own wall, a couple of metres out at most, for little', () => {
    for (let i = 0; i < 40; i++) {
      const len = 9 + i * 2, s = drawn(flank(i, len, 20 + (i % 5) * 9))
      expect(s.pos.length / 9).toBeGreaterThan(20); expect(s.pos.length / 9).toBeLessThan(1500)
      let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
      for (let k = 0; k < s.pos.length; k += 3) { x0 = Math.min(x0, s.pos[k]); x1 = Math.max(x1, s.pos[k]); y0 = Math.min(y0, s.pos[k + 1]); y1 = Math.max(y1, s.pos[k + 1]) }
      expect(x0).toBeGreaterThan(-0.05); expect(x1).toBeLessThan(len + 0.05); expect(y0).toBeGreaterThan(-2.1); expect(y1).toBeLessThan(0.8)
      expect(s.fa.length).toBe((s.pos.length / 3) * 4)
    }
  })
  it('leaves a short or a low wall alone, and is the same every time', () => {
    expect(drawn(flank(1, 5, 30)).pos).toHaveLength(0); expect(drawn(flank(1, 20, 9)).pos).toHaveLength(0)
    expect(drawn(flank(3, 30, 40)).pos).toEqual(drawn(flank(3, 30, 40)).pos)
  })
})
