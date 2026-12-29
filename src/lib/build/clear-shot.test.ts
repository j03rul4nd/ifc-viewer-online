import { expect, it, vi } from 'vitest'
import { clearShot, clearTheJob, ENOUGH, pointsOf, seeTheJob, whileItComes, type Box, type Hidden, type Shot, type Vec } from './clear-shot'

const job: Box = { min: { x: -5, y: 0, z: -5 }, max: { x: 5, y: 10, z: 5 } }, street: Shot = { position: { x: 22, y: 9, z: 0 }, target: { x: 0, y: 5, z: 0 } }
/** A neighbour, as a box: whether the way from the eye to the point goes through it, worked out here by small steps. */
const cut = (b: Box) => (a: Vec, p: Vec): boolean => { for (let k = 0; k <= 400; k++) { const t = k / 400, x = a.x + (p.x - a.x) * t, y = a.y + (p.y - a.y) * t, z = a.z + (p.z - a.z) * t; if (x > b.min.x && x < b.max.x && y > b.min.y && y < b.max.y && z > b.min.z && z < b.max.z) return true } return false }
const by = (...near: Box[]): Hidden => (s, points) => points.filter((p) => near.some((b) => cut(b)(s.position, p))).length / points.length
const wall = (x0: number, x1: number, z0: number, z1: number, h: number): Box => ({ min: { x: x0, y: 0, z: z0 }, max: { x: x1, y: h, z: z1 } })

it('with nobody in between, the way of looking is not touched', () => { expect(clearShot(street, job, by())).toBeNull(); expect(clearShot(street, job, by(wall(-30, -12, -20, 20, 24)))).toBeNull() })
it('inside the neighbour across the street: it goes where the job is seen', () => {
  const h = by(wall(18, 40, -40, 40, 24)); expect(h(street, pointsOf(job))).toBe(1)
  const s = clearShot(street, job, h)!; expect(h(s, pointsOf(job))).toBeLessThanOrEqual(ENOUGH)
})
it('a low house in a yard with four tall walls: from above', () => {
  const h = by(wall(8, 30, -30, 30, 24), wall(-30, -8, -30, 30, 24), wall(-8, 8, 8, 30, 24), wall(-8, 8, -30, -8, 24)), s = clearShot(street, job, h)!
  expect(h(s, pointsOf(job))).toBeLessThanOrEqual(ENOUGH); expect(s.position.y).toBeGreaterThan(24)
})
it('hidden from everywhere: the one that hides it least, or the one there is', () => {
  expect(clearShot(street, job, () => 1)).toBeNull(); const n = { v: 0 }, s = clearShot(street, job, () => (n.v++ === 7 ? 0.5 : 0.9)); expect(s).not.toBeNull()
})
it('it does not go far away: the job goes on filling the picture', () => {
  const s = clearShot(street, job, by(wall(18, 40, -40, 40, 24)))!, d = Math.hypot(s.position.x, s.position.y - 5, s.position.z); expect(d).toBeLessThan(65); expect(d).toBeGreaterThan(15)
})
it('with the viewer: two models, a neighbour in between, and it ends where both are seen', () => {
  const near = wall(18, 40, -40, 40, 24), looks: Array<[Shot, boolean]> = []; let at = street, asked: Vec[] = []
  const viewer = {
    getCameraViewpoint: () => at, setCameraLookAt: (position: Vec, target: Vec, animate = true) => { at = { position, target }; looks.push([at, animate]) },
    getModelBounds: (m?: string) => (m === 'none' ? null : { center: { x: m === 'a' ? -2.5 : 2.5, y: 5, z: 0 }, size: { x: 5, y: 10, z: 10 } }),
    projectToScreen: (l: Vec[]) => { asked = l; return l.map((_, i) => ({ x: i, y: 0 })) }, splatHost: () => ({ camera: () => ({ updateMatrixWorld: () => undefined }), canvas: { getBoundingClientRect: () => ({ left: 100, top: 50 }) } }),
  }
  const rest = { pickContextFeature: () => null, setHiddenFeatures: () => undefined, settled: () => Promise.resolve() }
  const city = { ...rest, buildingPointAt: (x: number, y: number) => { expect(y).toBe(50); const p = asked[x - 100]; return cut(near)(at.position, p) ? { ...at.position } : null } }
  expect(seeTheJob(viewer, city, ['a', 'b', 'none'])).toEqual({ how: 'moved' }); expect(asked).toEqual(pointsOf(job))
  const [end, animate] = looks[looks.length - 1]; expect(animate).toBe(true); expect(looks.slice(0, -1).every(([, a]) => !a)).toBe(true); expect(by(near)(end, pointsOf(job))).toBeLessThanOrEqual(ENOUGH)
  at = street; expect(seeTheJob(viewer, { ...rest, buildingPointAt: () => null }, ['a'])).toEqual({ how: 'seen' }); expect(at).toEqual(street); expect(seeTheJob(viewer, city, ['none'])).toEqual({ how: 'seen' })
})
it('the building that stands there today is not drawn, only that one, and the way of looking stays', async () => {
  const old = wall(-20, 20, -20, 20, 24), next = wall(60, 80, -10, 10, 24); let at = street, asked: Vec[] = [], up = [{ id: 'old', b: old }, { id: 'next', b: next }], undone = ['mine']
  const viewer = {
    getCameraViewpoint: () => at, setCameraLookAt: (position: Vec, target: Vec) => { at = { position, target } }, getModelBounds: () => ({ center: { x: 0, y: 5, z: 0 }, size: { x: 10, y: 10, z: 10 } }),
    projectToScreen: (l: Vec[]) => { asked = l; return l.map((_, i) => ({ x: i, y: 0 })) }, splatHost: () => ({ camera: () => ({ updateMatrixWorld: () => undefined }), canvas: { getBoundingClientRect: () => ({ left: 0, top: 0 }) } }),
  }
  const hit = (x: number) => up.find((f) => cut(f.b)(at.position, asked[x]))
  const city = { buildingPointAt: (x: number) => (hit(x) ? { ...at.position } : null), pickContextFeature: (x: number) => { const f = hit(x); return f ? { id: f.id, kind: 'building' } : null }, setHiddenFeatures: (ids: readonly string[]) => { up = up.filter((f) => !ids.includes(f.id)) }, settled: () => Promise.resolve() }
  const hide = (more: readonly string[]): string[] => (undone = [...undone, ...more])
  // While the city comes: found with one look from above, and the view is where it was.
  const all = up; expect(await clearTheJob(viewer, city, ['a'], hide, () => false, true)).toBe(1); expect(up.map((f) => f.id)).toEqual(['next']); expect(at).toEqual(street); up = all; undone = ['mine']
  expect(await clearTheJob(viewer, city, ['a'], hide, () => false)).toBe(1); expect(undone).toEqual(['mine', 'old']); expect(up.map((f) => f.id)).toEqual(['next']); expect(at).toEqual(street)
  expect(await clearTheJob(viewer, city, ['a'], hide, () => false)).toBe(0)
})
it('while the city comes it looks now and then, one at a time, and never once somebody has moved', async () => {
  vi.useFakeTimers(); let free = true, on = 0, most = 0, n = 0
  const end = whileItComes(async () => { n++; most = Math.max(most, ++on); await new Promise((r) => setTimeout(r, 250)); on--; return 0 }, () => free, 100)
  await vi.advanceTimersByTimeAsync(1000); expect(most).toBe(1); expect(n).toBeGreaterThan(2); free = false; const was = n; await vi.advanceTimersByTimeAsync(1000); expect(n).toBe(was)
  const e = end(); await vi.advanceTimersByTimeAsync(300); expect(await e).toBe(0); await vi.advanceTimersByTimeAsync(1000); expect(n).toBe(was)
  // Found once, it is enough.
  let k = 0; const f = whileItComes(async () => (++k === 2 ? 1 : 0), () => true, 100); await vi.advanceTimersByTimeAsync(1000); expect(k).toBe(2); expect(await f()).toBe(1); vi.useRealTimers()
})
