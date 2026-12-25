// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { ManifestView } from '../federation-manifest'
import { fromIfcAxes } from '../measure/measure-math'
import { transformOf } from '../place-model'
import { placed, type Placing } from './fit'
import { placingOf, signOf } from './positions'
import { isRigid, measureOf, placingIn, thatFit, thenIn, togetherLimit, viewsIn, type Drawn } from './together'

const Z = { x: 0, y: 0, z: 0 }, drawn = (id: string, o: Partial<Drawn['t']> = {}, c = Z, bytes = 1): Drawn => ({ id, c, bytes, t: { position: Z, rotation: Z, scale: 1, ...o } })
// How the viewer draws a point of a file (x, y, height).
const draw = (d: Drawn, x: number, y: number, z: number): [number, number, number] => { const p = fromIfcAxes({ x, y, z }), a = (d.t.rotation.y * Math.PI) / 180, u = p.x + d.c.x, w = p.z + d.c.z; return [u * Math.cos(a) + w * Math.sin(a) + d.t.position.x, p.y + d.c.y + d.t.position.y, -u * Math.sin(a) + w * Math.cos(a) + d.t.position.z] }
const FAR = { x: -450_000, y: -30, z: 4_580_000 }

describe('from what is seen in the viewer to metres of the project', () => {
  it.each<[string, Drawn, Drawn, [number, number]]>([
    ['moved, near zero', drawn('a'), drawn('b', { position: { x: 3, y: 0.12, z: -4 } }), [10, 20]],
    ['turned and moved', drawn('a'), drawn('b', { position: { x: 3, y: -1, z: -4 }, rotation: { x: 0, y: 11.98437, z: 0 } }), [10, 20]],
    ['in the coordinates of the map', drawn('a', {}, FAR), drawn('b', { position: { x: 3, y: 0, z: 5 }, rotation: { x: 0, y: -33.333333, z: 0 } }, FAR), [450_010, 4_580_020]],
    ['one in local coordinates beside one of the map', drawn('a', {}, FAR), drawn('b', { position: { x: 3, y: 0, z: 5 } }), [10, 20]],
    ['all of them were moved, as the map does', drawn('a', { position: { x: 90, y: 5, z: 7 }, rotation: { x: 0, y: 40, z: 0 } }), drawn('b', { position: { x: 95, y: 5, z: 7 }, rotation: { x: 0, y: 40, z: 0 } }), [10, 20]],
  ])('%s: a point of the model stays on the same point of the other one', (_n, a, b, [x, y]) => {
    const p = placingIn(a, b)!, [u, v] = placed(p, x, y), seen = draw(b, x, y, 2.5), back = draw(a, u, v, 2.5 + p.dz)
    back.forEach((n, i) => expect(Math.abs(n - seen[i])).toBeLessThan(1e-4))
    // And written as a text, which is how the clashes and the 3D compare it, it is still that move.
    const w = placed(placingOf(signOf(p))!, x, y); expect(Math.hypot(w[0] - u, w[1] - v)).toBeLessThan(2e-3)
  })
  it('opened again it is drawn where it was', () => {
    const b = drawn('b', { position: { x: 3, y: 0.12, z: -4 }, rotation: { x: 0, y: 12, z: 0 } }), t = transformOf(placingIn(drawn('a'), b)!, Z)
    expect([t.position!.x, t.position!.y, t.position!.z, t.rotation!.y].map((v) => +v.toFixed(6))).toEqual([3, 0.12, -4, 12])
  })
  it('one that nobody moved, or all moved as one, says nothing', () => {
    expect(placingIn(drawn('a'), drawn('b'))).toBeNull(); const m = { position: { x: 9, y: 1, z: 2 }, rotation: { x: 0, y: 70, z: 0 } }; expect(placingIn(drawn('a', m), drawn('b', m))).toBeNull()
  })
  it('one of the map and one in local metres, that nobody moved: their files disagree, and that they are drawn close says nothing', () => { expect(placingIn(drawn('a', {}, FAR), drawn('b'))).toBeNull(); expect(placingIn(drawn('a', {}, FAR), drawn('b', { position: { x: 1, y: 0, z: 0 } }))?.dx).toBeCloseTo(450_001, 6) })
  it('one that was stretched or leans is not kept as a position', () => { expect([isRigid(drawn('b', { scale: 1.1 })), isRigid(drawn('b', { scale: { x: 1, y: 2, z: 1 } })), isRigid(drawn('b', { rotation: { x: 3, y: 0, z: 0 } })), isRigid(drawn('b'))]).toEqual([false, false, false, true]) })
  it('the project is measured like the biggest one that nobody moved', () => {
    const l = [drawn('a', {}, Z, 5), drawn('b', { position: { x: 1, y: 0, z: 0 } }, Z, 90), drawn('c', {}, Z, 9)]; expect(measureOf(l)?.id).toBe('c'); expect(measureOf([l[1]])?.id).toBe('b'); expect(measureOf([])).toBeNull()
  })
  it('a view looks at the same thing when all of them had been moved together', () => {
    const a = drawn('a', { position: { x: 90, y: 5, z: 7 }, rotation: { x: 0, y: 40, z: 0 } }), [x, y, z] = draw(a, 10, 20, 3), v = { id: 'v', name: 'v', visible: {}, opacity: {}, camera: { position: [x, y, z], target: [x, y, z], projection: 'perspective' }, sections: [{ point: [x, y, z], normal: [Math.cos(0.698132), 0, -Math.sin(0.698132)] }] } as unknown as ManifestView
    const [w] = viewsIn(a, [v]), want = draw(drawn('a'), 10, 20, 3); w.camera!.position.forEach((n, i) => expect(n).toBeCloseTo(want[i], 6)); w.sections![0].normal.forEach((n, i) => expect(n).toBeCloseTo([1, 0, 0][i], 5)); expect(viewsIn(drawn('a'), [v])[0]).toBe(v)
  })
  it('added to a project that had that one moved, both moves count', () => { const p: Placing = { dx: 1, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] }; expect(thenIn(p, { ...p, dx: 2 })?.dx).toBe(3); expect(thenIn(null, null)).toBeNull(); expect(thenIn(p, { ...p, dx: -1 })).toBeNull() })
})
describe('how many are opened together', () => {
  it('the most of them that fit, in their order', () => { const l = [{ n: 'a', bytes: 300 }, { n: 'b', bytes: 80 }, { n: 'c', bytes: 90 }]; expect(thatFit(l, 200).map((x) => x.n)).toEqual(['b', 'c']); expect(thatFit(l, 999)).toHaveLength(3); expect(togetherLimit(4)).toBeLessThan(togetherLimit(8)); expect(togetherLimit(undefined)).toBe(togetherLimit(16)) })
})
