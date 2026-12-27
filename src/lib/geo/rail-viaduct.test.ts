import { describe, expect, it } from 'vitest'
import { Vector2 } from 'three'
import { planPiers, TrackField, thinned, trackSides, JOIN_M, type ViaductTrack } from './rail-viaduct'
import { appendRailDetail } from './rail-detail'

const track = (id: string, pts: number[][], z = 9): ViaductTrack => ({ id, ballast: true, pts: pts.map(([x, y]) => ({ x, y, z, groundZ: 0 })) })
const straight = (id: string, y: number, z = 9): ViaductTrack => track(id, [[0, y], [100, y]], z)

describe('tracks side by side', () => {
  it('share a deck up to the middle between them, with an edge only where nothing follows', () => {
    const ts = [straight('a', 0), straight('b', 4)], f = new TrackField(ts), a = trackSides(ts[0], f)[5]
    expect(a.left).toBeCloseTo(2)
    expect(a.freeLeft).toBe(false)
    expect(a.freeRight).toBe(true)
  })

  it('are two viaducts when they are far apart or one is a storey up', () => {
    for (const other of [straight('b', JOIN_M + 1), straight('b', 4, 15)]) {
      const ts = [straight('a', 0), other]
      expect(trackSides(ts[0], new TrackField(ts)).every((s) => s.freeLeft && s.freeRight)).toBe(true)
    }
  })

  it('are drawn in few pieces when straight and in as many as it takes when not', () => {
    const one = trackSides(straight('a', 0), new TrackField([straight('a', 0)]))
    expect(thinned(one).length).toBeLessThan(one.length / 5)
    expect(thinned(one)[0]).toBe(one[0])
    expect(thinned(one).slice(-1)[0]).toBe(one[one.length - 1])
    const bend = track('c', Array.from({ length: 21 }, (_, i) => [150 * Math.sin(i * 0.05), 150 - 150 * Math.cos(i * 0.05)])), c = trackSides(bend, new TrackField([bend]))
    expect(thinned(c).length).toBeGreaterThan(c.length / 4)
  })

  it('stand on one row of columns, and never in a lane', () => {
    const ts = [straight('a', 0), straight('b', 4), straight('c', 8)], f = new TrackField(ts), secs = new Map(ts.map((t) => [t.id, trackSides(t, f)]))
    const all = planPiers(ts, f, secs, () => true, () => false)
    expect(all.length).toBeGreaterThanOrEqual(3)
    for (const p of all) expect(p.at.y).toBeCloseTo(4, 0)
    // A street along the middle: legs either side of it.
    const lane = (p: { y: number }): boolean => Math.abs(p.y - 4) > 4.5
    for (const p of planPiers(ts, f, secs, lane, () => false)) for (const q of p.legs ?? [p.at]) expect(lane(q)).toBe(true)
    expect(planPiers(ts, f, secs, () => false, () => false)).toHaveLength(0)
  })
})

describe('the overhead line', () => {
  const top = (over: boolean | number): number => {
    const pos: number[] = [], col: number[] = []
    appendRailDetail(pos, col, [new Vector2(0, 0), new Vector2(10, 0)], 1, () => 0, 1.435, true, undefined, typeof over === 'boolean' ? over : () => over)
    return Math.max(...pos.filter((_, i) => i % 3 === 2))
  }
  it('comes down under a low bridge and stops where there is no room at all', () => {
    expect(top(true)).toBeCloseTo(6.15 + 0.022)
    expect(top(5.4)).toBeLessThan(5.4)
    expect(top(5.4)).toBeGreaterThan(4.5)
    expect(top(3)).toBeLessThan(0.4)
  })
})
