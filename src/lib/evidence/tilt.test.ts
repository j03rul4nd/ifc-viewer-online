// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { layPairs, type Pair } from './place'
import { straighten, tilted, tiltOf, warp, type Tilt } from './tilt'
import type { PlanPoint } from './types'

/** A sheet of 12 m of width at 430 km of the origin, turned, seen from one side. */
const TRUE: Tilt = [11, 2.5, 430_100, -2.1, 10.4, 4_582_000, 0, 0, 1]
const LEAN = (p: PlanPoint): PlanPoint => { const w = 1 + 0.35 * p.x - 0.22 * p.y; return { x: 430_100 + (11 * p.x + 2.5 * p.y) / w, y: 4_582_000 + (-2.1 * p.x + 10.4 * p.y) / w } }
const pair = (x: number, y: number, f = LEAN): Pair => ({ from: { x, y }, to: f({ x, y }) })
const FOUR = [pair(0.1, -0.1), pair(0.9, -0.12), pair(0.85, -0.6), pair(0.12, -0.55)]

describe('a plan photographed at an angle', () => {
  it('finds how it was seen from four points, far from the origin too', () => {
    const r = tiltOf(FOUR)!; expect(r.off).toBeNull()
    for (const p of [{ x: 0, y: 0 }, { x: 1, y: -0.7 }, { x: 0.4, y: -0.3 }]) { const a = tilted(r.tilt, p), b = LEAN(p); expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(0.001) }
    // Turned and scaled only, the same points do not fit.
    expect(Math.max(...layPairs([...FOUR, pair(0.5, -0.3)])!.off!)).toBeGreaterThan(0.3)
  })
  it('with a fifth one says the true error of a point badly pressed', () => {
    const good = tiltOf([...FOUR, pair(0.5, -0.3)])!; expect(Math.max(...good.off!)).toBeLessThan(0.001)
    const p = pair(0.5, -0.3), bad = tiltOf([...FOUR, { ...p, to: { x: p.to.x + 0.5, y: p.to.y } }])!; expect(bad.off![4]).toBeCloseTo(0.5, 3); expect(bad.bad).toBeNull()
    // With a sixth one it is known which one it is.
    const six = tiltOf([...FOUR, { ...p, to: { x: p.to.x + 0.5, y: p.to.y } }, pair(0.45, -0.45)])!; expect(six.bad!.i).toBe(4); expect(six.bad!.without).toBeLessThan(0.001); expect(six.off![4]).toBeCloseTo(0.5, 3); expect(Math.max(...six.off!.filter((_, i) => i !== 4))).toBeLessThan(0.001)
  })
  it('does not answer when it cannot know', () => {
    expect(tiltOf(FOUR.slice(0, 3))).toBeNull()
    expect(tiltOf([pair(0.1, -0.1), pair(0.5, -0.1), pair(0.9, -0.1), pair(0.5, -0.6)])).toBeNull()
    // Two points crossed: no sheet is seen like that.
    expect(tiltOf([FOUR[0], { from: FOUR[1].from, to: FOUR[2].to }, { from: FOUR[2].from, to: FOUR[1].to }, FOUR[3]])).toBeNull()
    // As seen from behind.
    expect(tiltOf(FOUR.map((q) => ({ from: q.from, to: { x: -q.to.x, y: q.to.y } })))).toBeNull()
  })
  it('one that was not at an angle comes out as it was', () => { const r = tiltOf([[0.1, -0.1], [0.9, -0.1], [0.9, -0.6], [0.1, -0.6]].map(([x, y]) => pair(x, y, (p) => tilted(TRUE, p))))!; expect(Math.abs(r.tilt[6])).toBeLessThan(1e-6); expect(Math.abs(r.tilt[7])).toBeLessThan(1e-6) })
  it('puts each piece of the picture where it was', () => {
    // A white sheet with a black spot; the spot has to be where its point is.
    const W = 600, H = 420, data = new Uint8ClampedArray(W * H * 4).fill(255), spot = { x: 0.6, y: -0.4 }
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const o = ((Math.round(-spot.y * W) + y) * W + Math.round(spot.x * W) + x) * 4; data[o] = data[o + 1] = data[o + 2] = 0 }
    const s = straighten(tiltOf(FOUR)!.tilt, H / W, FOUR, 800)!, out = warp({ data, width: W, height: H }, s); let n = 0, sx = 0, sy = 0
    for (let i = 0; i < s.w * s.h; i++) if (out[i * 4 + 3] === 255 && out[i * 4] < 100) { n++; sx += i % s.w; sy += Math.floor(i / s.w) }
    const m = s.placement.scale / s.w, at = { x: s.placement.x + (sx / n + 0.5) * m, y: s.placement.y - (sy / n + 0.5) * m }, want = LEAN(spot)
    expect(n).toBeGreaterThan(10); expect(Math.hypot(at.x - want.x, at.y - want.y)).toBeLessThan(0.04)
  })
})
