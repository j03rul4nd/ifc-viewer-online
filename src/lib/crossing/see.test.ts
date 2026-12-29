import { expect, it } from 'vitest'
import { apart, choose, cutLines, ENOUGH, gapOf, howFrom, lookFrom, near, type Tris, type V3 } from './see'

/** A box as twelve triangles. */
function box(min: V3, max: V3): Tris {
  const c = (i: number): V3 => [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]]
  return new Float32Array([[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]].flatMap((t) => t.flatMap((i) => [...c(i)])))
}
const lens = { fovDeg: 60, aspect: 0.8, from: 45, r: 1 }, slab = box([-20, -0.3, -20], [20, 0, 20])

it('the floor hides the bolt from above: it looks from where both are seen', () => {
  // Under the slab and into it: from above there is only floor.
  const bolt = box([-0.1, -1, -0.1], [0.1, -0.1, 0.1]), at: V3 = [0, -0.2, 0]
  expect(lookFrom(slab, bolt, { p: [2, 2, 2], t: at }, at, lens).seen[1]).toBe(0)
  for (const [a, b] of [[slab, bolt], [bolt, slab]]) {
    const c = choose(a, b, at, lens)!
    expect(Math.min(...c.share)).toBeGreaterThan(ENOUGH / 2)
  }
})
it('a block inside the ground is seen through the ground', () => {
  const ground = box([-60, -10, -60], [60, 0, 60]), block = box([-0.2, -0.6, -0.2], [0.2, -0.2, 0.2]), at: V3 = [0, -0.4, 0], c = choose(ground, block, at, lens)!
  expect(c.how).toBe(0)
  expect(Math.min(...c.share)).toBeGreaterThan(0.01)
})
it('the other ones of the decision count as what they are, in the way', () => {
  const wall = box([-3, 0, -0.1], [3, 3, 0.1]), pipe = box([-0.1, 1, -2], [0.1, 1.2, 2]), at: V3 = [0, 1.1, 0], blue = box([-3, 0, 0.5], [3, 3, 0.6])
  const from = { p: [0, 1.5, 4] as V3, t: at }, free = lookFrom(wall, pipe, from, at, lens), behind = lookFrom(wall, pipe, from, at, { ...lens, veil: [null, blue] })
  expect(free.seen[0]).toBeGreaterThan(300)
  expect(behind.seen[0]).toBeLessThan(free.seen[0] / 4)
  const c = choose(wall, pipe, at, { ...lens, from: 90, veil: [null, blue] })!
  expect(Math.min(...c.share)).toBeGreaterThan(ENOUGH / 2)
})
it('the line is where the surfaces cut each other, and only touching is no line', () => {
  const a = box([0, 0, 0], [2, 2, 2]), l = cutLines(a, box([1, 1, 1], [3, 3, 3]), [1.5, 1.5, 1.5], 3)
  expect(l.length).toBeGreaterThan(0)
  for (let i = 0; i < l.length; i += 3) expect([0, 1, 2].filter((k) => Math.abs(l[i + k] - 1) < 1e-5 || Math.abs(l[i + k] - 2) < 1e-5).length).toBeGreaterThanOrEqual(2)
  expect(cutLines(a, box([5, 0, 0], [6, 2, 2]), [2, 1, 1], 9)).toHaveLength(0)
})
it('says when one of the two is not where they are said to meet, and not when it is around it', () => {
  const post = box([-0.1, -1, -0.1], [0.1, 1, 0.1])
  expect(apart(box([-9, -9, -9], [9, 9, 9]), post, [0, 0, 0])).toBe(false)
  expect(apart(box([7, -9, -9], [9, 9, 9]), post, [0, 0, 0])).toBe(true)
})
it('of a huge one it keeps what is near, the big faces first', () => {
  expect(near(slab, [0, 0, 0], 1)).toHaveLength(4 * 9)
  expect(near(slab, [0, 0, 0], 1, 2)).toHaveLength(2 * 9)
  expect(near(slab, [90, 0, 0], 1)).toHaveLength(0)
})
it('measures the air between two, and none when they touch or one is in the other', () => {
  const post = box([-0.15, 0, -0.15], [0.15, 3, 0.15]), duct = box([-4, 2, 0.5], [4, 2.4, 0.9]), g = gapOf(post, duct)!
  expect(g.d).toBeCloseTo(0.35, 5)
  expect([Math.abs(g.to[2] - g.from[2]), g.to[0] - g.from[0], g.to[1] - g.from[1]].map((x) => Number(x.toFixed(4)))).toEqual([0.35, 0, 0])
  expect(gapOf(post, box([-4, 2, -0.2], [4, 2.4, 0.2]))).toBeNull()
  expect(gapOf(box([-9, -9, -9], [9, 9, 9]), post)).toBeNull()
  expect(gapOf(post, box([-4, 2, 20], [4, 2.4, 21]))).toBeNull()
})
it('mended: the place is one from which the crossing was seen and the air between them is seen, whatever side is outside', () => {
  const post = box([-0.15, 0, -0.15], [0.15, 3, 0.15]), was = box([-4, 2, -0.2], [4, 2.4, 0.2]), now = box([-4, 2, 0.5], [4, 2.4, 0.9]), at: V3 = [0, 2.2, 0], gap = gapOf(post, now)!
  const over = (free: boolean, from: number): number => { const c = choose(post, was, at, { ...lens, aspect: 1.5, from, ...(free ? { free: { a: post, b: now, gap } } : {}) })!, l = lookFrom(post, now, c, at, lens); expect(Math.min(...c.share)).toBeGreaterThan(0.01); return (l.whole[0] - l.alone[0]) / Math.min(...l.whole) }
  // From the long side one goes behind the other, and it looks as if nothing had changed.
  expect(Math.max(...[90, -90].map((d) => over(false, d)))).toBeGreaterThan(0.15)
  for (const d of [90, -90, 45, 0, 180]) expect(over(true, d), String(d)).toBeLessThan(0.02)
  const c = choose(post, was, at, { ...lens, from: 90, free: { a: post, b: now, gap } })!
  expect(howFrom(lookFrom(post, now, c, at, lens))).toBe('solid')
})
it('mended by going round: from the chosen place the empty way between the post and the duct is seen, whatever side is outside', () => {
  const join = (...l: Tris[]): Tris => new Float32Array(l.flatMap((x) => [...x]))
  const post = box([-0.15, 0, -0.15], [0.15, 3, 0.15]), was = box([-4, 2.2, -0.2], [4, 2.6, 0.2]), at: V3 = [0, 2.4, 0]
  const now = join(box([-4, 2.2, -0.2], [-0.9, 2.6, 0.2]), box([-1.3, 2.2, -0.2], [-0.9, 2.6, 1.05]), box([-1.3, 2.2, 0.65], [1.3, 2.6, 1.05]), box([0.9, 2.2, -0.2], [1.3, 2.6, 1.05]), box([0.9, 2.2, -0.2], [4, 2.6, 0.2])), gap = gapOf(post, now)!
  expect(gap.d).toBeCloseTo(0.5, 4)
  for (const aspect of [0.86, 1.5]) for (const from of [90, -90, 45, 0, 180, -135]) {
    const c = choose(post, was, at, { ...lens, aspect, from, free: { a: post, b: now, gap } })!, l = lookFrom(post, now, c, at, { ...lens, aspect, w: 160, gap })
    expect(l.open, `${aspect} ${from}`).toBeGreaterThan(0.75)
    // From above enough: level, it looks as if it still went across.
    expect(c.p[1] - c.t[1], `${aspect} ${from}`).toBeGreaterThan(0.45 * Math.hypot(c.p[0] - c.t[0], c.p[1] - c.t[1], c.p[2] - c.t[2]))
    // And the crossing of before is still seen from there.
    expect(Math.min(...c.share)).toBeGreaterThan(0.01)
  }
})
it('mended: a thin pipe that nothing hides is not taken for a hidden one, and what hides it is', () => {
  const stairs = box([-2, 0, -0.6], [0, 1.4, 0.6]), pipe = box([1.4, 1.9, -0.02], [3.4, 1.94, 0.02]), at: V3 = [0, 1.2, 0], from = { p: [0.6, 2.4, 7] as V3, t: at }, l = lookFrom(stairs, pipe, from, at, { ...lens, w: 160 })
  expect(l.seen[1] / l.of).toBeLessThan(ENOUGH / 2)
  expect(howFrom(l)).toBe('solid')
  const behind = lookFrom(stairs, box([-1.6, 0.9, -1.6], [-0.4, 0.94, -1.56]), from, at, { ...lens, w: 160 })
  expect(howFrom(behind)).toBe(0)
})
it('the same in a real building, a duct along a post that reaches the ceiling: never level, from any side and in any window', () => {
  const join = (...l: Tris[]): Tris => new Float32Array(l.flatMap((x) => [...x])), y0 = 6.3, y1 = 6.58
  const post = box([8.45, 3.9, -9.05], [8.75, 7.1, -8.75]), was = box([5.6, y0, -9.15], [14.3, y1, -8.75]), at: V3 = [8.6, 6.44, -8.9]
  const now = join(box([5.6, y0, -9.15], [7.95, y1, -8.75]), box([7.55, y0, -9.15], [7.95, y1, -7.45]), box([7.55, y0, -7.85], [9.85, y1, -7.45]), box([9.45, y0, -9.15], [9.85, y1, -7.45]), box([9.45, y0, -9.15], [14.3, y1, -8.75])), gap = gapOf(now, post)!
  expect(gap.d).toBeCloseTo(0.5, 4)
  const over = [0.7, 0.8, 1.5].flatMap((aspect) => [0, 40, 80, 120, 160, 200, 240, 280, 320].map((from) => { const c = choose(was, post, at, { ...lens, fovDeg: 45, r: 2.56, aspect, from, free: { a: now, b: post, gap } })!; return Math.round((Math.atan2(c.p[1] - y1, Math.hypot(c.p[0] - at[0], c.p[2] - at[2])) * 180) / Math.PI) }))
  expect(Math.min(...over), over.join(' ')).toBeGreaterThanOrEqual(15)
})
it('mended by going round, with the side as the nearest: from high enough to see the way round, not level with it', () => {
  const join = (...l: Tris[]): Tris => new Float32Array(l.flatMap((x) => [...x]))
  const post = box([-0.15, 0, -0.15], [0.15, 3, 0.15]), was = box([-4, 2.2, -0.2], [4, 2.6, 0.2]), at: V3 = [0, 2.4, 0]
  const now = join(box([-4, 2.2, -0.2], [-0.65, 2.6, 0.2]), box([-1.05, 2.2, -0.2], [-0.65, 2.6, 1.3]), box([-1.05, 2.2, 0.9], [1.35, 2.6, 1.3]), box([0.95, 2.2, -0.2], [1.35, 2.6, 1.3]), box([0.95, 2.2, -0.2], [4, 2.6, 0.2])), gap = gapOf(post, now)!
  expect(gap.d).toBeCloseTo(0.5, 4)
  const high = [0.7, 0.86, 1.5].flatMap((aspect) => [90, -90, 45, 0, 180, -135].map((from) => { const c = choose(post, was, at, { ...lens, aspect, from, free: { a: post, b: now, gap } })!, d = [0, 1, 2].map((k) => c.p[k] - c.t[k]); return Math.round((Math.asin(d[1] / Math.hypot(...d)) * 180) / Math.PI) }))
  expect(Math.min(...high), high.join(' ')).toBeGreaterThanOrEqual(28)
})
