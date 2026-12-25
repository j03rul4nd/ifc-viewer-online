import { describe, expect, it } from 'vitest'
import { cornerNear, layPairs, paperScale, tune, type Pair } from './place'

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
it('goes to the corner that is near, and to none when it is far', () => { const L = [0, 0, 5, 0, 5, 0, 5, 3]; expect(cornerNear(L, [100, 200], { x: 105.1, y: 202.9 }, 0.3)).toEqual({ x: 105, y: 203 }); expect(cornerNear(L, [100, 200], { x: 102, y: 201 }, 0.3)).toBeNull() })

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
