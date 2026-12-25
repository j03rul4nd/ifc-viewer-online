import { describe, expect, it } from 'vitest'
import { createStars, starField } from './night-sky'

describe('night sky', () => {
  it('is the same sky every time, above the horizon, with few bright stars', () => {
    const a = starField(400), b = starField(400)
    expect(a.dir).toEqual(b.dir)
    let bright = 0
    for (let i = 0; i < 400; i++) {
      expect(Math.hypot(a.dir[i * 3], a.dir[i * 3 + 1], a.dir[i * 3 + 2])).toBeCloseTo(1, 4)
      expect(a.dir[i * 3 + 1]).toBeGreaterThan(0)
      if (a.light[i] > 0.6) bright++
    }
    expect(bright).toBeGreaterThan(5); expect(bright).toBeLessThan(140)
  })
  it('costs nothing by day and one draw at night, and is never picked', () => {
    const s = createStars()
    expect(s.object.visible).toBe(false)
    s.setAmount(1); expect(s.object.visible).toBe(true)
    expect(s.object.raycast.length).toBe(0)
    s.setAmount(0); expect(s.object.visible).toBe(false)
    s.dispose()
  })
})
