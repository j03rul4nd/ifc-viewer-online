import { describe, expect, it } from 'vitest'
import { betterPlace, layPairs, oddOfThree, paperScale, pressAt, tune, type Pair } from './place'

/** The truth, written apart: an A1 sheet (841 mm) at 1:`n`, turned `deg` against the clock, its corner at (X, Y). */
const sheet = (n: number, deg: number, X: number, Y: number) => { const m = (0.841 * n), a = (deg * Math.PI) / 180; return (u: number, v: number, dx = 0, dy = 0): Pair => ({ from: { x: u, y: v }, to: { x: X + m * (u * Math.cos(a) - v * Math.sin(a)) + dx, y: Y + m * (u * Math.sin(a) + v * Math.cos(a)) + dy } }) }

describe.each([[50, 37, 12, -4], [100, 37, 431_000, 4_583_000], [50, 0, 0, 0], [200, -160, -350, 90]])('a sheet at 1:%i turned %i°', (n, deg, X, Y) => {
  const at = sheet(n, deg, X, Y)
  it('two points put it, and prove nothing', () => {
    const l = layPairs([at(0.1, -0.1), at(0.9, -0.6)])!
    expect(l.off).toBeNull(); expect(paperScale(l.placement, 841)).toBeCloseTo(n, 3); expect(Math.sin(l.placement.rotation - (deg * Math.PI) / 180)).toBeCloseTo(0, 6)
    const c = at(0.5, -0.3).to, p = l.placement, x = p.scale * (0.5 * Math.cos(p.rotation) + 0.3 * Math.sin(p.rotation)) + p.x, y = p.scale * (0.5 * Math.sin(p.rotation) - 0.3 * Math.cos(p.rotation)) + p.y
    expect(Math.hypot(x - c.x, y - c.y)).toBeLessThan(0.001)
  })
  it('with three that are right it says zero', () => { expect(Math.max(...layPairs([at(0.1, -0.1), at(0.9, -0.1), at(0.5, -0.6)])!.off!)).toBeLessThan(0.001) })
})

describe('a point pressed badly', () => {
  const at = sheet(50, 37, 12, -4), good = [at(0.1, -0.1), at(0.9, -0.1), at(0.9, -0.6), at(0.1, -0.6)]
  it('of three, one on the next pillar: it says the metres there are, and it is that one', () => {
    // Pillars at 7 m; the second point is 42 m away and was put on the one before.
    const p = (x: number, y: number, to = x): { from: { x: number; y: number }; to: { x: number; y: number } } => ({ from: { x: x / 50, y: y / 50 }, to: { x: to, y } }), l = layPairs([p(0, 0), p(42, 0, 36), p(0, 8)])!
    expect(l.off![1]).toBeCloseTo(6, 5); expect(Math.max(l.off![0], l.off![2])).toBeLessThan(2); expect(l.bad).toBeNull()
    // Three centimetres of the hand stay centimetres.
    expect(Math.max(...layPairs([p(0, 0), p(42, 0, 42.03), p(0, 8)])!.off!)).toBeLessThan(0.05)
  })
  it('the error it says is the one there is, worked out by hand', () => {
    // Two metres of a line against two metres and thirty centimetres, and the middle in its place: the ends share the 30 cm.
    const l = layPairs([{ from: { x: 0, y: 0 }, to: { x: 0, y: 0 } }, { from: { x: 1, y: 0 }, to: { x: 1, y: 0 } }, { from: { x: 2, y: 0 }, to: { x: 2.3, y: 0 } }])!
    // Slope 1.15. Each one from the line of the other two: 30, 15 and 30 centimetres.
    expect(l.placement.scale).toBeCloseTo(1.15, 6); expect(l.off!.map((x) => Math.round(x * 1000))).toEqual([300, 150, 300]); expect(l.bad).toBeNull()
  })
  it('among four or more it is pointed at, with what the others are off without it', () => {
    for (let i = 0; i < 4; i++) { const l = layPairs([...good.slice(0, i), at([0.1, 0.9, 0.9, 0.1][i], [-0.1, -0.1, -0.6, -0.6][i], 0.8, -0.5), ...good.slice(i + 1)])!; expect(l.bad?.i).toBe(i); expect(l.bad!.without).toBeLessThan(0.001); expect(Math.max(...l.off!)).toBeGreaterThan(0.2) }
  })
  it('the hand of a person, a few centimetres each, points at nobody', () => { expect(layPairs([at(0.1, -0.1, 0.02, 0), at(0.9, -0.1, 0, 0.03), at(0.9, -0.6, -0.02, 0.01), at(0.1, -0.6, 0.01, -0.02)])!.bad).toBeNull() })
})

it('two points on the same spot put nothing', () => { const p: Pair = { from: { x: 0.5, y: -0.5 }, to: { x: 1, y: 1 } }; expect(layPairs([p, p])).toBeNull(); expect(layPairs([p, { from: { x: 0.9, y: -0.5 }, to: { x: 1, y: 1 } }])).toBeNull(); expect(layPairs([p])).toBeNull() })
describe('a press', () => {
  const box = (x: number, y: number, w: number, h: number): number[] => [x, y, x + w, y, x + w, y, x + w, y + h, x + w, y + h, x, y + h, x, y + h, x, y]
  it('goes to the corner that is near, and to none when it is far', () => {
    const L = [0, 0, 5, 0, 5, 0, 5, 3]
    expect(pressAt(L, [100, 200], { x: 105.1, y: 202.9 }, 0.3)).toEqual({ at: { x: 105, y: 203 }, doubt: 0 })
    expect(pressAt(L, [100, 200], { x: 102, y: 201 }, 0.3)).toEqual({ at: { x: 102, y: 201 }, doubt: 0.075 })
  })
  it('on a pillar of a few dots of the screen, goes to its middle; seen from near, to its corner', () => {
    const L = [...box(10, 10, 0.6, 0.6), 0, 10.3, 40, 10.3] // and the line of its axis
    const far = pressAt(L, [0, 0], { x: 10.45, y: 10.2 }, 1.5); expect(far.at.x).toBeCloseTo(10.3); expect(far.at.y).toBeCloseTo(10.3)
    expect(pressAt(L, [0, 0], { x: 10.55, y: 10.05 }, 0.12).at).toEqual({ x: 10.6, y: 10 })
  })
  it('between the two faces of a long wall that cannot be told apart, stays where it was pressed and says what it can be off', () => {
    expect(pressAt(box(0, 0, 20, 0.2), [0, 0], { x: 0.1, y: 0.1 }, 1.5)).toEqual({ at: { x: 0.1, y: 0.1 }, doubt: 0.375 })
  })
  it('three pillars pressed from far on a turned sheet do not put it half a metre away', () => {
    const xs = [0, 7.2, 14.4, 21.6, 28.8, 36, 43.2, 49.5], ys = [0, 5, 10], W = 90, dot = 0.14
    // The sheet: a quarter turned, in widths of itself.
    const onSheet = (x: number, y: number) => ({ x: (y + 30) / W, y: -(x + 12) / W })
    const floor = xs.flatMap((x) => ys.flatMap((y) => box(x, y, 0.6, 0.6))), sheet = xs.flatMap((x) => ys.flatMap((y) => { const b = box(x, y, 0.6, 0.6); return b.flatMap((_, i) => { if (i % 2) return []; const q = onSheet(b[i], b[i + 1]); return [q.x, q.y] }) }))
    let seed = 7; const shake = (): number => { seed = (seed * 16807) % 2147483647; return ((seed / 2147483647) * 2 - 1) * 1.5 * dot }
    let worst = 0
    for (let n = 0; n < 200; n++) {
      const pairs = [[0, 0], [49.5, 10], [49.5, 0]].map(([x, y]): Pair => { const a = onSheet(x + 0.3 + shake(), y + 0.3 + shake()); return { from: pressAt(sheet, [0, 0], a, (11 * dot) / W).at, to: pressAt(floor, [0, 0], { x: x + 0.3 + shake(), y: y + 0.3 + shake() }, 11 * dot).at } })
      const p = layPairs(pairs)!.placement, q = onSheet(25, 5), c = Math.cos(p.rotation), s = Math.sin(p.rotation), at = { x: p.x + p.scale * (c * q.x - s * q.y), y: p.y + p.scale * (s * q.x + c * q.y) }
      worst = Math.max(worst, Math.hypot(at.x - 25, at.y - 5))
    }
    expect(worst).toBeLessThan(0.01)
  })
})

describe('with the lines of both', () => {
  /** A floor made here: rooms of walls 10 to 30 cm thick, never the same twice. */
  const floorOf = (seed: number): { lines: number[]; origin: [number, number] } => {
    let s = seed; const rnd = (): number => { s = (s * 16807) % 2147483647; return s / 2147483647 }, lines: number[] = []
    const box = (x: number, y: number, w: number, h: number): void => { lines.push(x, y, x + w, y, x + w, y, x + w, y + h, x + w, y + h, x, y + h, x, y + h, x, y) }
    for (let i = 0; i < 26; i++) { const x = rnd() * 22, y = rnd() * 14, t = 0.1 + rnd() * 0.2, l = 1 + rnd() * 5; if (rnd() > 0.5) box(x, y, l, t); else box(x, y, t, l) }
    return { lines, origin: [500, -200] }
  }
  /** The same floor on paper, by the inverse of `sheet`, with a frame and a title that are not of the building. */
  const paperOf = (f: ReturnType<typeof floorOf>, n: number, deg: number, X: number, Y: number): number[] => {
    const m = 0.841 * n, a = (deg * Math.PI) / 180, back = (x: number, y: number): [number, number] => { const dx = (x + f.origin[0] - X) / m, dy = (y + f.origin[1] - Y) / m; return [dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a)] }, out: number[] = []
    for (let i = 0; i < f.lines.length; i += 2) out.push(...back(f.lines[i], f.lines[i + 1]))
    return [...out, 0.01, -0.01, 0.99, -0.01, 0.99, -0.01, 0.99, -0.7, 0.8, -0.6, 0.95, -0.6]
  }
  it.each([[1, 50, 37], [7, 100, -37], [42, 100, 180], [99, 50, 3]])('floor %i at 1:%i turned %i°: a hand 20 cm off comes to the millimetre', (seed, n, deg) => {
    const f = floorOf(seed), at = sheet(n, deg, 498, -190), paper = paperOf(f, n, deg, 498, -190), rough = [at(0.05, -0.05, 0.15, -0.12), at(0.4, -0.3, -0.1, 0.17)], t = tune(rough, paper, f)!
    expect(t.share).toBeGreaterThan(0.95)
    const l = layPairs(t.pairs)!, m = at(0.3, -0.2), c = Math.cos(l.placement.rotation) * l.placement.scale, s = Math.sin(l.placement.rotation) * l.placement.scale
    expect(Math.hypot(c * 0.3 + s * 0.2 + l.placement.x - m.to.x, s * 0.3 - c * 0.2 + l.placement.y - m.to.y)).toBeLessThan(0.003); expect(paperScale(l.placement, 841)).toBeCloseTo(n, 1)
  })
  it('the drawing of another building is not made to fit', () => { const at = sheet(50, 0, 498, -190); expect(tune([at(0.05, -0.05), at(0.4, -0.3)], paperOf(floorOf(5), 50, 0, 498, -190), floorOf(6))).toBeNull() })
  it('a scan without lines stays as it was pressed', () => { const at = sheet(50, 0, 498, -190); expect(tune([at(0.05, -0.05), at(0.4, -0.3)], [], floorOf(6))).toBeNull() })
})

describe('the right points on the wrong columns', () => {
  // Three rows of columns that are nearly the same the other way round: one bay is 6.4 m and not 7.5, and one aisle is wider.
  const X = [0, 7.5, 15, 22.5, 30, 37.5, 45, 51.4], Y = [0, 5.2, 9.6], box = (x: number, y: number, h: number): number[] => [x - h, y - h, x + h, y - h, x + h, y - h, x + h, y + h, x + h, y + h, x - h, y + h, x - h, y + h, x - h, y - h]
  const columns = X.flatMap((x) => Y.map((y) => ({ x, y }))), O: [number, number] = [400, 90], floorOf = (l: ReadonlyArray<{ x: number; y: number }>) => ({ lines: [...l.flatMap((c) => box(c.x, c.y, 0.25)), -9, -6, 60, -6, -9, 16, 60, 16], origin: O })
  // The sheet is 84 m wide, and it also draws the tracks, that the other level does not have.
  const W = 84, on = (x: number, y: number) => ({ x: (x + 15) / W, y: (y - 30) / W }), sheet = [...columns.flatMap((c) => box(c.x, c.y, 0.25)), ...[-3, -2, 13, 14].flatMap((y) => [-12, y, 66, y])].flatMap((_, i, l) => (i % 2 ? [] : [on(l[i], l[i + 1])])).flatMap((p) => [p.x, p.y])
  const pair = (i: number, j: number, k: number, m: number, l = 0): Pair => ({ from: on(X[i], Y[j]), to: { x: O[0] + X[k] + l, y: O[1] + Y[m] } }), off = (p: Pair[]): number => Math.max(...[[0, 0], [7, 2], [3, 1]].map(([i, j]) => { const q = layPairs(p)!.placement, f = on(X[i], Y[j]), c = Math.cos(q.rotation) * q.scale, s = Math.sin(q.rotation) * q.scale; return Math.hypot(c * f.x - s * f.y + q.x - O[0] - X[i], s * f.x + c * f.y + q.y - O[1] - Y[j]) }))
  it('turned half a circle: three points agree, and it says so and puts it right', () => {
    const wrong = [pair(0, 0, 7, 2), pair(7, 0, 0, 2), pair(7, 2, 0, 0)]; expect(Math.max(...layPairs(wrong)!.off!)).toBeLessThan(0.01); expect(off(wrong)).toBeGreaterThan(40)
    const b = betterPlace(wrong, sheet, floorOf(columns))!; expect(b.turned).toBe(true); expect(b.there).toBeGreaterThan(b.here * 1.5); expect(off(b.pairs)).toBeLessThan(0.02)
  })
  it('turned, with only two points of one end pressed', () => { const b = betterPlace([pair(0, 0, 7, 2), pair(1, 2, 6, 0)], sheet, floorOf(columns)); expect(b === null || off(b.pairs) < 0.02).toBe(true) })
  it('three metres to one side, all of them', () => { const b = betterPlace([pair(0, 0, 0, 0, 3), pair(7, 0, 7, 0, 3), pair(7, 2, 7, 2, 3)], sheet, floorOf(columns))!; expect(b.turned).toBe(false); expect(b.moved).toBeCloseTo(3, 1); expect(off(b.pairs)).toBeLessThan(0.02) })
  it('says nothing when it is right, pressed by a hand, or the floor is the same both ways', () => {
    expect(betterPlace([pair(0, 0, 0, 0), pair(7, 2, 7, 2)], sheet, floorOf(columns))).toBeNull(); expect(betterPlace([pair(0, 0, 0, 0, 0.06), pair(7, 2, 7, 2, -0.05)], sheet, floorOf(columns))).toBeNull()
    const same = [0, 7, 14, 21].flatMap((x) => [0, 6].map((y) => ({ x, y }))), twin = same.flatMap((c) => box(c.x, c.y, 0.25)).flatMap((_, i, l) => (i % 2 ? [] : [on(l[i], l[i + 1])])).flatMap((p) => [p.x, p.y]); expect(betterPlace([{ from: on(0, 0), to: { x: O[0] + 21, y: O[1] + 6 } }, { from: on(21, 6), to: { x: O[0], y: O[1] } }], twin, { lines: same.flatMap((c) => box(c.x, c.y, 0.25)), origin: O })).toBeNull()
  })
  it('another building offers no place', () => { const other = [2, 9, 13, 22, 27, 40].flatMap((x, i) => [1 + i, 8 + i * 1.3].map((y) => ({ x: x + i * 0.37, y }))); expect(betterPlace([pair(0, 0, 0, 0), pair(7, 2, 7, 2)], sheet, floorOf(other))).toBeNull() })
  it('a platform with rows of columns that repeat: one bay aside agrees to the millimetre, and it is found', () => {
    const rows = Array.from({ length: 8 }, (_, i) => [0, 4, 9.2].map((y) => ({ x: i * 7, y }))).flat(), more = [...rows, { x: -7, y: 0 }, { x: -7, y: 4 }, { x: -7, y: 9.2 }], paper = rows.flatMap((c) => box(c.x, c.y, 0.25)).flatMap((_, i, l) => (i % 2 ? [] : [on(l[i], l[i + 1])])).flatMap((p) => [p.x, p.y])
    const go = (x: number, y: number, dx = 0): Pair => ({ from: on(x, y), to: { x: O[0] + x + dx, y: O[1] + y } }), far = (p: Pair[]): number => Math.max(...p.map((q) => Math.hypot(q.from.x * W - 15 - q.to.x + O[0], q.from.y * W + 30 - q.to.y + O[1])))
    const b = betterPlace([go(0, 0, 7), go(21, 9.2, 7), go(35, 0, 7)], paper, floorOf(rows))!; expect(b.alike).toBeUndefined(); expect(b.moved).toBeCloseTo(7, 1); expect(far(b.pairs)).toBeLessThan(0.02)
    expect(betterPlace([go(0, 0), go(21, 9.2)], paper, floorOf(rows))).toBeNull()
    // With one more row on the floor, both places are as good: nobody but who presses knows.
    expect(betterPlace([go(0, 0), go(21, 9.2)], paper, floorOf(more))?.alike).toBe(true)
  })
  it('of three points, the drawing says which one is wrong, and not the one with the most metres', () => {
    const wrong = [pair(0, 0, 0, 0), pair(3, 2, 3, 2, 3.4), pair(6, 0, 6, 0)], off3 = layPairs(wrong)!.off!; expect(off3[1]).toBeLessThan(Math.max(...off3))
    expect(oddOfThree(wrong, sheet, floorOf(columns))).toBe(1); expect(oddOfThree([wrong[1], wrong[0], wrong[2]], sheet, floorOf(columns))).toBe(0)
    expect(oddOfThree([pair(0, 0, 0, 0), pair(3, 2, 3, 2), pair(6, 0, 6, 0)], sheet, floorOf(columns))).toBeNull(); expect(oddOfThree(wrong, [], floorOf(columns))).toBeNull()
  })
  it('is quick with a big sheet', () => { const big = Array.from({ length: 40_000 }, (_, i) => ((i * 7919) % 10_007) / 10_007 * (i % 2 ? -0.7 : 1)), t = performance.now(); betterPlace([pair(0, 0, 7, 2), pair(7, 2, 0, 0)], big, { lines: big.map((v) => v * W), origin: O }); expect(performance.now() - t).toBeLessThan(8000) })
})
