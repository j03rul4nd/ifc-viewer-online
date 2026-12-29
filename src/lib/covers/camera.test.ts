import { describe, expect, it } from 'vitest'
import { beside, boxOf, cornersOf, cutFor, cutPoints, diagonal, fit, FOV, heartOf, nearer, planOf, shapeOf, subjectOf, waysOf, wayVector, type Box, type Item, type Pose, type V3 } from './camera'
import { cameraPath, CLIP, frames, swing } from './motion'
import { best, lookAt, rank, uncovered } from './measure'

const box = (x: number, y: number, z: number, w: number, h: number, d: number): Box => ({ min: [x, y, z], max: [x + w, y + h, z + d] })
const item = (b: Box, o: Partial<Item> = {}): Item => { const [w, h, d] = b.max.map((v, k) => v - b.min[k]); return { box: b, area: 2 * (w * h + w * d + h * d), ...o } }
/** A building of w × h × d in storeys, each one with its slab and four walls. */
const building = (w: number, h: number, d: number, at: V3 = [0, 0, 0]): Item[] => {
  const out: Item[] = [], n = Math.max(1, Math.round(h / 3))
  for (let s = 0; s < n; s++) { const y = at[1] + (h / n) * s; out.push(item(box(at[0], y, at[2], w, 0.3, d)), item(box(at[0], y, at[2], w, h / n, 0.3)), item(box(at[0], y, at[2] + d - 0.3, w, h / n, 0.3)), item(box(at[0], y, at[2], 0.3, h / n, d)), item(box(at[0] + w - 0.3, y, at[2], 0.3, h / n, d))) }
  return out
}
const kindOf = (l: Item[]) => { const s = subjectOf(l), plan = planOf(cornersOf(s.keep.map((i) => l[i].box))); return { s, plan, shape: shapeOf(l, s, plan) } }

/** Where the points fall: −1…1 on each side of the frame. */
function project(p: Pose, pts: ArrayLike<number>, aspect: number): { x: [number, number]; y: [number, number]; behind: number } {
  const f = p.target.map((v, k) => v - p.eye[k]), n = Math.hypot(...f), F = f.map((v) => v / n), l = Math.hypot(F[0], F[2]), R = [-F[2] / l, 0, F[0] / l]
  const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]], k = Math.tan((p.fov * Math.PI) / 360)
  const x: [number, number] = [9, -9], y: [number, number] = [9, -9]; let behind = 0
  for (let i = 0; i < pts.length; i += 3) {
    const q = [pts[i] - p.eye[0], pts[i + 1] - p.eye[1], pts[i + 2] - p.eye[2]], z = q[0] * F[0] + q[1] * F[1] + q[2] * F[2]
    if (z <= 0) { behind++; continue }
    const a = (q[0] * R[0] + q[2] * R[2]) / (z * k * aspect), b = (q[0] * U[0] + q[1] * U[1] + q[2] * U[2]) / (z * k)
    x[0] = Math.min(x[0], a); x[1] = Math.max(x[1], a); y[0] = Math.min(y[0], b); y[1] = Math.max(y[1], b)
  }
  return { x, y, behind }
}

describe('what is framed', () => {
  it('leaves out an object lost a kilometre away', () => {
    const l = [...building(20, 9, 12), item(box(1000, 0, 400, 1, 1, 1))], s = subjectOf(l)
    expect(s.lost).toEqual([l.length - 1]); expect(diagonal(s.box)).toBeLessThan(30)
  })
  it('keeps two buildings that are both of the model', () => {
    const l = [...building(20, 9, 12), ...building(20, 9, 12, [300, 0, 0])], s = subjectOf(l)
    expect(s.lost).toEqual([]); expect(diagonal(s.box)).toBeGreaterThan(300)
  })
  it('does not frame the ground when something stands on it, and does when it is alone', () => {
    const ground = item(box(-200, -3, -200, 400, 3, 400), { ground: true })
    expect(diagonal(subjectOf([ground, ...building(20, 9, 12)]).box)).toBeLessThan(30)
    const alone = subjectOf([ground]); expect(alone.keep).toEqual([0]); expect(kindOf([ground]).shape).toBe('ground')
  })
  it('does not fall with nothing, or with a box that is not one', () => {
    expect(subjectOf([]).keep).toEqual([])
    expect(subjectOf([{ box: { min: [NaN, 0, 0], max: [1, 1, 1] }, area: 1 }, ...building(5, 3, 5)]).keep).not.toContain(0)
  })
})

describe('what it is', () => {
  it.each([['tower', building(20, 120, 20)], ['block', building(30, 18, 20)], ['low', building(90, 9, 50)], ['line', building(200, 8, 12)]] as const)('%s', (shape, l) => expect(kindOf([...l]).shape).toBe(shape))
  it('services', () => expect(kindOf(building(30, 10, 20).map((x) => ({ ...x, service: true }))).shape).toBe('services'))
  it('buried only when it is covered', () => { const l = building(80, 12, 20), s = subjectOf(l), plan = planOf(cornersOf(l.map((x) => x.box))); expect(shapeOf(l, s, plan, true)).toBe('buried'); expect(shapeOf(l, s, plan)).toBe('line') })
  it('frames the building and not its plot, and all of it when there is no more', () => {
    const house = building(20, 9, 12, [60, 0, 40]).map((x) => ({ ...x, core: true })), trees = Array.from({ length: 40 }, (_, i) => item(box((i % 8) * 20, 0, Math.floor(i / 8) * 25, 3, 6, 3)))
    const l = [...house, ...trees], h = heartOf(l, subjectOf(l))!; expect(h.min[0]).toBeGreaterThan(55); expect(h.max[0]).toBeLessThan(85)
    expect(heartOf(house, subjectOf(house))).toBeNull()
  })
  it('knows a building that is turned', () => {
    const a = 0.5, pts = [[0, 0], [60, 0], [60, 10], [0, 10]].flatMap(([u, v]) => [u * Math.cos(a) - v * Math.sin(a), 0, u * Math.sin(a) + v * Math.cos(a)]), p = planOf(pts)
    expect(p.angle).toBeCloseTo(a, 1); expect(p.long).toBeCloseTo(60, 0); expect(Math.abs(p.short - 10)).toBeLessThan(0.6)
  })
})

describe('the camera', () => {
  const cases = { tower: building(20, 120, 20), block: building(30, 18, 20), low: building(90, 9, 50), line: building(200, 8, 12), tiny: building(0.02, 0.01, 0.02), far: building(30, 18, 20, [4e5, 0, 5e6]) }
  it.each(Object.entries(cases))('%s: whole in the frame, with air, level, from every direction', (_, l) => {
    const { s, plan, shape } = kindOf(l), pts = cornersOf(s.keep.map((i) => l[i].box))
    for (const way of waysOf(shape, plan)) {
      const p = fit(pts, way, 1.6), at = project(p, pts, 1.6)
      expect(p.fov).toBe(FOV); expect(at.behind).toBe(0)
      // It touches the air on two opposite sides, and never goes past it.
      const wide = at.x[1] - at.x[0], tall = at.y[1] - at.y[0]
      expect(Math.max(at.x[1], -at.x[0], at.y[1], -at.y[0])).toBeLessThan(0.83)
      expect(Math.max(wide, tall)).toBeGreaterThan(1.62)
      expect(at.x[0] + at.x[1]).toBeCloseTo(0, 1)
    }
  })
  it('of many boxes keeps the ones that stick out', () => {
    const l = Array.from({ length: 500 }, (_, i) => box(i % 25, Math.floor(i / 100), i % 19, 1, 1, 1)), pts = cornersOf(l), b = boxOf(l), p = fit(pts, { azimuth: 1, up: 0.4 }, 1.6)
    const at = project(p, cornersOf([b]), 1.6); expect(Math.max(...at.x, ...at.y)).toBeLessThan(1)
  })
  it('cuts on the side of who looks', () => {
    const b = boxOf(building(80, 12, 20).map((x) => x.box)), way = { azimuth: 1.2, up: 0.3 }, c = cutFor(b, { angle: 0, long: 80, short: 20 }, way), d = wayVector(way)
    expect(c.normal[0] * d[0] + c.normal[2] * d[2]).toBeGreaterThan(0); expect(c.at).toBeGreaterThan(10); expect(c.at).toBeLessThan(13)
    const cut = cutPoints(cornersOf([b]), c); for (let i = 0; i < cut.length; i += 3) expect(cut[i] * c.normal[0] + cut[i + 2] * c.normal[2]).toBeLessThan(c.at + 1e-6)
  })
})

describe('the clip', () => {
  const l = building(60, 12, 15), pts = cornersOf(l.map((x) => x.box)), path = cameraPath(pts, { azimuth: 0.6, up: 0.35 }, 1, 1.6)
  it('starts and ends in the photo, without a jump and without speed', () => {
    const a = path(0), z = path(1), n = frames(CLIP), last = path((n - 1) / n), photo = fit(pts, { azimuth: 0.6, up: 0.35 }, 1.6)
    a.eye.forEach((v, k) => { expect(v).toBeCloseTo(z.eye[k], 6); expect(v).toBeCloseTo(photo.eye[k], 3) })
    const step = (p: Pose, q: Pose) => Math.hypot(...p.eye.map((v, k) => v - q.eye[k])), top = Math.max(...Array.from({ length: n }, (_, i) => step(path(i / n), path((i + 1) / n))))
    expect(step(last, a)).toBeLessThan(top * 0.1)
    // Nor is there one in the middle: from one frame to the next the step changes little.
    for (let i = 1; i < n; i++) expect(Math.abs(step(path(i / n), path((i + 1) / n)) - step(path((i - 1) / n), path(i / n)))).toBeLessThan(top * 0.12)
  })
  it('never cuts the model on the way', () => { for (let t = 0; t <= 1; t += 0.05) { const at = project(path(t), pts, 1.6); expect(Math.max(at.x[1], -at.x[0], at.y[1], -at.y[0])).toBeLessThan(0.93) } })
  it('swings from still to still', () => { expect(swing(0)).toBe(0); expect(swing(0.5)).toBe(1); expect(swing(1)).toBeCloseTo(0, 12) })
})

describe('which direction wins', () => {
  const w = 16, h = 10, paint = (f: (x: number, y: number) => number) => Array.from({ length: w * h }, (_, i) => f(i % w, Math.floor(i / w)))
  const blank = paint((x, y) => (x > 1 && x < 14 && y > 1 && y < 9 ? 1 : 0)), front = paint((x, y) => (x > 1 && x < 14 && y > 1 && y < 9 ? (x % 3 === 0 && y % 3 === 0 ? 2 + x : 1) : 0)), small = paint((x, y) => (x > 6 && x < 9 && y > 4 && y < 6 ? 1 + (x % 2) : 0))
  it('prefers the front with windows to the blind wall and to what is far', () => {
    const looks = [blank, front, small].map((ids) => lookAt({ width: w, height: h, ids }, (e) => e >= 1))
    expect(best(rank(looks))).toBe(1); expect(looks[0].biggest).toBe(1)
  })
  it('an empty picture never wins', () => { const l = [paint(() => 0), small].map((ids) => lookAt({ width: w, height: h, ids })); expect(best(rank(l))).toBe(1) })
  it('says what stands in the way of what was asked for', () => {
    const alone = paint((x) => (x < 4 ? 5 : 0)), all = paint((x) => (x < 1 ? 5 : x < 4 ? 9 : 2)), u = uncovered(alone, all, (e) => e === 4)
    expect(u.share).toBeCloseTo(0.25); expect(u.by[0][0]).toBe(8)
  })
})

describe('versions of one thing, side by side', () => {
  const whole: Box = { min: [0, 0, 0], max: [40, 10, 30] }, corners = (b: Box): Float64Array => Float64Array.from(Array.from({ length: 8 }, (_, i) => [i & 1 ? b.max[0] : b.min[0], i & 2 ? b.max[1] : b.min[1], i & 4 ? b.max[2] : b.min[2]]).flat())
  const spread = (l: Float64Array, k: number): number => { const v = Array.from(l).filter((_, i) => i % 3 === k); return Math.max(...v) - Math.min(...v) }
  it('goes near what is small, and most of the building is still in it', () => {
    const door: Box = { min: [38, 0, 2], max: [39, 2, 3] }, l = nearer(corners(whole), whole, corners(door), door)
    expect(spread(l, 0)).toBeGreaterThan(40 * 0.8); expect(spread(l, 0)).toBeLessThan(40)
    // It is inside, whole.
    expect(Array.from(l).filter((_, i) => i % 3 === 0).some((x) => x >= 39)).toBe(true)
  })
  it('stays where it is when what is different is all over it, or nothing is', () => {
    expect(spread(nearer(corners(whole), whole, corners(whole), whole), 0)).toBe(40); const p = corners(whole); expect(nearer(p, whole, new Float64Array(0), whole)).toBe(p)
  })
  it('one that is lost far away does not take the frame with it', () => { expect(beside({ min: [41, 0, 0], max: [42, 1, 1] }, whole)).toBe(true); expect(beside({ min: [900, 0, 0], max: [901, 1, 1] }, whole)).toBe(false) })
})
