import { describe, expect, it, vi } from 'vitest'
import { axesOf, fieldDown, inPhoto, lay, MAX_DEG, MAX_M, rayOf, type CameraPair, type Laid, type P3, type Pose } from './camera'
import { ROOM } from './test-house'

// It searches thousands of places: a slow computer needs more than five seconds.
vi.setConfig({ testTimeout: 60_000 })

// Photos drawn from cameras that are known: where they were taken has to come out again.
let seed = 7
const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
/** The corners of the test house, and of the doors and pictures of its long walls. */
const CORNERS: P3[] = [...new Map([...ROOM.filter((b) => b.g !== 'neighbour').flatMap(({ from: a, to: b }) => [a[0], b[0]].flatMap((x) => [a[1], b[1]].flatMap((y) => [a[2], b[2]].map((z): P3 => [x, y, z])))), ...[2, 3, 4.5, 5.4].flatMap((x) => [0, 1, 2.1].flatMap((z): P3[] => [[x, 5.8, z], [x, 0.2, z]]))].map((p) => [p.join(), p])).values()]
const someone = (): Pose => ({ eye: [1 + rnd() * 4, 1 + rnd() * 3.5, 1.4 + rnd() * 0.4], look: rnd() * 360, tilt: rnd() * 30 - 15, roll: rnd() * 10 - 5, field: [40, 54, 65, 68][Math.floor(rnd() * 4)], shape: rnd() < 0.5 ? 4 / 3 : 3 / 4 })
const seen = (p: Pose, at: readonly P3[] = CORNERS): CameraPair[] => at.flatMap((c) => { const m = inPhoto(p, c); return m && m.far > 0.3 && Math.abs(m.u - 0.5) < 0.47 && Math.abs(m.v - 0.5) < 0.47 ? [{ u: m.u, v: m.v, at: c }] : [] })
const some = (l: CameraPair[], n: number): CameraPair[] => { const a = [...l]; for (let i = 0; i < n; i++) { const j = i + Math.floor(rnd() * (a.length - i)); [a[i], a[j]] = [a[j], a[i]] } return a.slice(0, n) }
/** Each one `px` away, in any direction. */
const slipped = (l: CameraPair[], px: number, shape: number): CameraPair[] => l.map((x) => { const a = rnd() * 2 * Math.PI; return { ...x, u: x.u + (px * Math.cos(a)) / 1000, v: x.v + (px * Math.sin(a) * shape) / 1000 } })
const far = (a: ArrayLike<number>, b: ArrayLike<number>): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const angle = (a: Pose, b: Pose): number => { const x = axesOf(a).ahead, y = axesOf(b).ahead; return (Math.acos(Math.min(1, x[0] * y[0] + x[1] * y[1] + x[2] * y[2])) * 180) / Math.PI }
const known = (r: Laid): Extract<Laid, { ok: true }> => { if (!r.ok) throw new Error(`not placed: ${r.why}`); return r }

const photo: Pose = { eye: [1.2, 1.4, 1.6], look: 62, tilt: 4, roll: 1.5, field: 65, shape: 4 / 3 }

describe('the camera', () => {
  it('looks where it says', () => {
    const north: Pose = { eye: [0, 0, 1.6], look: 0, tilt: 0, roll: 0, field: 90, shape: 1 }
    expect(inPhoto(north, [0, 5, 1.6])).toMatchObject({ u: 0.5, v: 0.5, far: 5 })
    expect(inPhoto(north, [5, 5, 1.6])!.u).toBeCloseTo(1)
    expect(inPhoto(north, [0, 5, 6.6])!.v).toBeCloseTo(0)
    expect(inPhoto(north, [0, -5, 1.6])).toBeNull()
    expect(inPhoto({ ...north, look: 90 }, [5, 0, 1.6])).toMatchObject({ far: 5 })
    // Turned clockwise by whoever holds it, what is above goes to the left.
    expect(inPhoto({ ...north, roll: 90 }, [0, 5, 6.6])!.u).toBeCloseTo(0)
    expect(fieldDown({ field: 90, shape: 1 })).toBeCloseTo(90)
  })
  it('and a point of the photo goes back to where it came from', () => {
    for (const c of seen(photo)) { const d = rayOf(photo, c.u, c.v), l = far(c.at, photo.eye); expect(far([0, 1, 2].map((i) => photo.eye[i] + d[i] * l), c.at)).toBeLessThan(1e-9) }
  })
})

describe('where it was taken', () => {
  it.each([['with the lens of the file', true, 5], ['without it', false, 6]] as const)('%s and no error it is within 1 cm', (_, lens, n) => {
    let placed = 0
    for (let i = 0; i < 150; i++) { let p = someone(), l = seen(p); while (l.length < n) { p = someone(); l = seen(p) } const r = lay(some(l, n), p.shape, lens ? p.field : null); if (r.ok) { placed++; expect(far(r.camera.eye, p.eye)).toBeLessThan(0.01); expect(angle(r.camera, p)).toBeLessThan(0.05); expect(r.camera.field).toBeCloseTo(p.field, 1) } }
    expect(placed).toBeGreaterThan(35)
  })
  it.each([[1, true, 5], [3, true, 5], [3, true, 6], [3, true, 8], [3, false, 6], [3, false, 8]] as const)('pressed %s px away (lens %s, %s pairs) it is inside what it says', (px, lens, n) => {
    let placed = 0, out = 0
    for (let i = 0; i < 200; i++) { let p = someone(), l = seen(p); while (l.length < n) { p = someone(); l = seen(p) } const r = lay(slipped(some(l, n), px, p.shape), p.shape, lens ? p.field : null); if (!r.ok) continue; placed++; expect(r.camera.metres).toBeLessThan(MAX_M); expect(r.camera.degrees).toBeLessThan(MAX_DEG); if (far(r.camera.eye, p.eye) > r.camera.metres || angle(r.camera, p) > r.camera.degrees) out++ }
    expect(placed).toBeGreaterThan(35); expect(out / placed).toBeLessThan(0.02)
  })
  it('pressed 10 px away it is refused nine times out of ten, and never placed far away', () => {
    let placed = 0, worst = 0
    for (let i = 0; i < 300; i++) { let p = someone(), l = seen(p); while (l.length < 6) { p = someone(); l = seen(p) } const r = lay(slipped(some(l, 6), 10, p.shape), p.shape, p.field); if (r.ok) { placed++; worst = Math.max(worst, far(r.camera.eye, p.eye)) } }
    expect(placed).toBeLessThan(40); expect(worst).toBeLessThan(1.5)
  })
  it('the four corners of a window, from some way off, are seen the same from two places', () => {
    const wall: P3[] = [[4.7, 5.8, 1], [5.3, 5.8, 1], [5.3, 5.8, 2.2], [4.7, 5.8, 2.2]], p: Pose = { ...photo, eye: [3.06, 1.63, 1.6], look: 25, tilt: 0, roll: 0 }, r = lay(slipped(seen(p, wall), 1, p.shape), p.shape, p.field)
    expect(r).toMatchObject({ ok: false, why: 'two', flat: true, more: 1 })
    if (!r.ok) { expect(r.maybe).toHaveLength(2); expect(far(r.maybe[0].eye, r.maybe[1].eye)).toBeGreaterThan(0.3); expect(Math.min(...r.maybe.map((m) => far(m.eye, p.eye)))).toBeLessThan(0.6) }
  })
  it('says how many are missing', () => {
    expect(lay([], 4 / 3, 65)).toMatchObject({ ok: false, why: 'few', more: 5 })
    const l = seen(photo); expect(lay(l.slice(0, 3), 4 / 3, null)).toMatchObject({ why: 'few', more: 2 })
  })
  it('corners in a line do not say where it is', () => {
    const line = [0, 1, 2, 3, 4, 5].map((x): P3 => [2 + x, 5.8, 1]), p: Pose = { ...photo, eye: [4, 1, 1.6], look: 0 }, r = lay(seen(p, line), p.shape, p.field)
    expect(r.ok).toBe(false); if (!r.ok) expect(['close', 'loose']).toContain(r.why)
  })
  it('names the one that does not agree, and never another', () => {
    let named = 0, wrong = 0, kept = 0
    for (let i = 0; i < 120; i++) {
      let p = someone(), l = seen(p); while (l.length < 7) { p = someone(); l = seen(p) }
      const pairs = slipped(some(l, 6), 2, p.shape), k = Math.floor(rnd() * 6), a = rnd() * 2 * Math.PI; pairs[k] = { ...pairs[k], u: pairs[k].u + 0.08 * Math.cos(a), v: pairs[k].v + 0.08 * Math.sin(a) * p.shape }
      const r = lay(pairs, p.shape, p.field); if (r.ok) { kept++; expect(far(r.camera.eye, p.eye)).toBeLessThan(1) } else if (r.why === 'off' && r.bad !== undefined) { if (r.bad === k) named++; else wrong++ }
    }
    // Now and then one wrong corner is taken in by all the others moving a little, and then they are hardly off.
    expect(kept).toBeLessThan(4); expect(named).toBeGreaterThan(80); expect(wrong).toBeLessThan(4)
  })
  it('taken upside down, or lying', () => {
    for (const roll of [180, 90, -90]) { const p = { ...photo, roll }, r = known(lay(seen(p), p.shape, p.field)); expect(far(r.camera.eye, p.eye)).toBeLessThan(0.01); expect(Math.abs(Math.cos(((r.camera.roll - roll) * Math.PI) / 180) - 1)).toBeLessThan(1e-6) }
  })
  it('straight down', () => {
    const floor: P3[] = [[0, 0, 0], [3, 0, 0], [3, 3, 0], [0, 3, 0], [1, 1, 1], [2, 2, 0.8]], p: Pose = { eye: [1.5, 1.5, 6], look: 30, tilt: -90, roll: 0, field: 60, shape: 1 }, r = known(lay(seen(p, floor), 1, 60))
    expect(far(r.camera.eye, p.eye)).toBeLessThan(0.01); for (const c of seen(p, floor)) expect(inPhoto(r.camera, c.at)!.u).toBeCloseTo(c.u, 5)
  })
  it('a lens of 100 degrees bends the edges, and it is said', () => {
    const p = { ...photo, field: 100 }, r = known(lay(seen(p), p.shape, p.field)); expect(r.wide).toBe(true); expect(far(r.camera.eye, p.eye)).toBeLessThan(0.01)
    expect(known(lay(seen(photo), photo.shape, 65)).wide).toBe(false)
  })
  it('in a building with the numbers of a map', () => {
    const p: Pose = { ...photo, eye: [430_000 + 1.2, 4_580_000 + 1.4, 41.6] }, r = known(lay(seen(p, CORNERS.map(([x, y, z]): P3 => [x + 430_000, y + 4_580_000, z + 40])), p.shape, p.field))
    expect(far(r.camera.eye, p.eye)).toBeLessThan(0.01)
  })
  it('a photo that was cropped does not have the lens of its file', () => {
    // A quarter off each side: the file still says 65 degrees.
    const field = (2 * Math.atan(Math.tan((65 * Math.PI) / 360) * 0.75) * 180) / Math.PI, p = { ...photo, field }, r = known(lay(seen(p), p.shape, 65))
    expect(r).toMatchObject({ cut: true, camera: { free: 'found' } }); expect(far(r.camera.eye, p.eye)).toBeLessThan(0.02)
    let sure = 0, out = 0
    for (let i = 0; i < 200; i++) { let q = someone(), l = seen(q); while (l.length < 7) { q = someone(); l = seen(q) } const s = lay(slipped(some(l, 7), 2, q.shape), q.shape, (2 * Math.atan(Math.tan((q.field * Math.PI) / 360) * 1.33) * 180) / Math.PI); if (s.ok) { sure++; if (far(s.camera.eye, q.eye) > s.camera.metres) out++ } }
    expect(sure).toBeGreaterThan(50); expect(out / sure).toBeLessThan(0.03)
  })
})
