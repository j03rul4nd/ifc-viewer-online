// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { inPhoto, type P3, type Pose } from '../camera'
import { between, boxOf, byThree, cssOf, inverse, layBy, SAME, through, times, wayBy, wayByThree, wayPlain, type Uv } from './over'

interface Shot { id: string; group: string | null; at: string | null; eye: P3 | null; look: number | null; tilt: number; roll: number; field: number; shape: number }
const T = JSON.parse(readFileSync('fixtures/same-place/truth.json', 'utf8')) as { photos: Shot[]; nearest: Record<string, Array<[string, number] | 0 | null>> }
const H = JSON.parse(readFileSync('fixtures/same-place/house.json', 'utf8')) as Array<{ g: string; from: P3; to: P3 }>
const pose = (id: string): Pose => { const p = T.photos.find((x) => x.id === id)!; return { eye: p.eye!, look: p.look!, tilt: p.tilt, roll: p.roll, field: p.field, shape: p.shape } }
/** The corners that somebody would press: the ones of the building that are in sight of a photo. */
const corners = H.slice(1, 9).flatMap((b): P3[] => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k & 1 ? b.to[0] : b.from[0], k & 2 ? b.to[1] : b.from[1], k & 4 ? b.to[2] : b.from[2]]))
const pressed = (p: Pose): P3[] => corners.filter((c) => { const m = inPhoto(p, c); return m && m.u > 0.03 && m.u < 0.97 && m.v > 0.03 && m.v < 0.97 }).filter((_, i, l) => i % Math.max(1, Math.floor(l.length / 7)) === 0).slice(0, 7)
const near = (a: Uv | null, b: Uv | null, by = 1e-6): void => { expect(a).toBeTruthy(); expect(b).toBeTruthy(); expect(Math.hypot(a!.u - b!.u, a!.v - b!.v)).toBeLessThan(by) }

describe('one photo over another', () => {
  const a = pose('foto-001'), b = pose('foto-002')
  it('from the same spot everything falls in its place, near and far', () => {
    const c: Pose = { ...b, eye: a.eye }, m = between(c, a)!
    for (const p of [[5, 30, 2], [4.4, 5.2, 1.2], [6, 9, 3]] as P3[]) near(through(m, inPhoto(c, p)!), inPhoto(a, p))
  })
  it('from a step aside, what is on the wall falls in its place, and what is before it does not', () => {
    const m = between(b, a, { at: [0, 6.65, 0], n: [0, 1, 0] })!
    for (const p of [[3, 6.65, 1], [6, 6.65, 2.4], [5, 6.65, 0.4]] as P3[]) near(through(m, inPhoto(b, p)!), inPhoto(a, p))
    const p: P3 = [5, 5.6, 1.5], q = through(m, inPhoto(b, p)!)!, r = inPhoto(a, p)!; expect(Math.hypot(q.u - r.u, q.v - r.v)).toBeGreaterThan(0.01)
  })
  it('measures what it is off with the corners, and does not lay it when it is too much', () => {
    let laid = 0, not = 0
    for (const [id, l] of Object.entries(T.nearest)) for (const n of l) {
      if (!n) continue
      const p = pose(id), q = pose(n[0]), got = layBy(p, q, [...pressed(p), ...pressed(q)]); if (!got) { not++; continue }
      laid++; expect(got.off.half).toBeLessThanOrEqual(0.04)
      // What it says is what there is: counted again here, over the same corners.
      const m = between(q, p, got.flat)!, real = [...pressed(p), ...pressed(q)].flatMap((c) => { const x = inPhoto(p, c), y = inPhoto(q, c); return x && y && [x, y].every((z) => z.u > -0.1 && z.u < 1.1 && z.v > -0.1 && z.v < 1.1) ? [Math.hypot(through(m, y)!.u - x.u, (through(m, y)!.v - x.v) / p.shape)] : [] }).slice(0, 14)
      expect(Math.max(...real)).toBeCloseTo(got.off.most, 6)
    }
    expect(laid + not).toBe(Object.values(T.nearest).flat().filter(Boolean).length); expect(laid).toBeGreaterThan(500)
  })
  it('with no corners, or looking to the other side, there is nothing to lay it with', () => { expect(layBy(a, b, [])).toBeNull(); expect(between(a, { ...a, look: a.look + 180 })).toBeNull(); expect(layBy(a, { ...b, look: b.look + 90 }, corners)).toBeNull() })
  it('three points go to their three points, and three in a line or turned over do not', () => {
    const t = { a: [{ u: 0.1, v: 0.2 }, { u: 0.8, v: 0.3 }, { u: 0.4, v: 0.9 }], b: [{ u: 0.15, v: 0.25 }, { u: 0.9, v: 0.3 }, { u: 0.45, v: 0.8 }] }, m = byThree(t, 4 / 3, 4 / 3)!
    t.b.forEach((p, i) => near(through(m, p), t.a[i], 1e-9))
    expect(byThree({ a: t.a, b: [{ u: 0.1, v: 0.1 }, { u: 0.5, v: 0.5 }, { u: 0.9, v: 0.9 }] }, 1, 1)).toBeNull()
    expect(byThree({ a: t.a, b: [t.b[1], t.b[0], t.b[2]] }, 1, 1)).toBeNull(); expect(byThree({ a: t.a.slice(0, 2), b: t.b.slice(0, 2) }, 1, 1)).toBeNull()
  })
  it('goes from one to the other: whole at each end, and together on the way', () => {
    const stage = { w: 900, h: 600 }, flat = { at: [0, 6.65, 0] as P3, n: [0, 1, 0] as P3 }, box = (s: number) => { const x = boxOf(s, 900, 600); return [x.w, 0, x.x, 0, x.h, x.y, 0, 0, 1] }, close = (p: readonly number[], q: readonly number[]): void => p.forEach((x, i) => expect(x).toBeCloseTo(q[i], 6))
    const way = wayBy(a, b, flat, stage); close(way(0).a, box(a.shape)); close(way(1).b, box(b.shape))
    for (const t of [0, 0.3, 0.7, 1]) { const w = way(t); for (const p of [[4, 6.65, 1], [6, 6.65, 2]] as P3[]) { const x = through(w.a, inPhoto(a, p)!)!, y = through(w.b, inPhoto(b, p)!)!; expect(Math.hypot(x.u - y.u, x.v - y.v)).toBeLessThan(0.01) } }
    const m = [1.1, 0.02, -0.03, 0.01, 1.05, 0.04, 0, 0, 1], w = wayByThree(m, 4 / 3, 3 / 4, stage); close(w(0).a, box(4 / 3)); close(w(1).b, box(3 / 4))
    const p = { u: 0.4, v: 0.6 }, q = through(m, p)!; for (const t of [0, 0.5, 1]) { const x = through(w(t).a, q)!, y = through(w(t).b, p)!; expect(Math.hypot(x.u - y.u, x.v - y.v)).toBeLessThan(0.01) }
    close(wayPlain(4 / 3, 3 / 4, stage)(0.5).b, box(3 / 4))
  })
  it('writes it for the page, and its inverse is its inverse', () => { expect(cssOf([900, 0, 10, 0, 600, 20, 0, 0, 1], 900, 600)).toBe('matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,10,20,0,1)'); const m = between(b, a)!; times(m, inverse(m)!).forEach((x, i) => expect(x).toBeCloseTo(SAME[i], 9)); expect(inverse([1, 1, 1, 1, 1, 1, 1, 1, 1])).toBeNull() })
})
