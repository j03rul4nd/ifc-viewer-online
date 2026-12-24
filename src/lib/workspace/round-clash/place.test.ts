// A model where it goes before it is crossed, and what a result is worth afterwards.
import { describe, expect, it } from 'vitest'
import { placed, type Placing } from '../../evidence/fit'
import { placingOf, signOf } from '../../evidence/positions'
import { loosePairs, looseSides, placedFile, reseat, sameSigns, signIn } from './place'
import { isOfNow } from './run'
import type { ReadFile } from './read'
import type { ClashRun, ClashSeat } from './types'

const P: Placing = { dx: 3, dy: -1, dz: -0.12, turnDeg: 12, pivot: [40, 5] }
const side = (id: string): ClashRun['sides'][number] => ({ deliveryId: id, stream: id, label: id, fileName: id })
const ok = (p?: Placing): ClashSeat => ({ ok: true, say: 'fits', ...(p ? { p } : {}) }), no = (say: ClashSeat['say']): ClashSeat => ({ ok: false, say })
const run = (seats?: ClashSeat[], o: Partial<ClashRun> = {}): ClashRun => ({ v: 1, id: 'r', projectId: 'p', at: '', sides: ['a', 'b', 'c'].map(side), clashes: [], total: 0, causes: [], notChecked: [], ...(seats ? { seats } : {}), ...o }) as unknown as ClashRun

describe('the triangles of a model that is moved', () => {
  // Far from zero, as a big project is: x, height, −y.
  const file = { positions: Float32Array.from([1, 2, -3, 0, 0, 0]), origins: Float64Array.from([500_000, 30, -4_600_000]), elements: [{ z: 30 }, { z: null }] } as unknown as ReadFile
  it('each point is where the plan says, to the tenth of a millimetre and in seven figures', () => {
    const f = placedFile({ ...file, positions: file.positions.slice() } as ReadFile, P)
    const at = (i: number): number[] => [f.origins[0] + f.positions[i], -(f.origins[2] + f.positions[i + 2]), f.origins[1] + f.positions[i + 1]]
    for (const [i, x, y, z] of [[0, 500_001, 4_600_003, 32], [3, 500_000, 4_600_000, 30]]) { const [u, v] = placed(P, x, y), g = at(i); expect(Math.hypot(g[0] - u, g[1] - v)).toBeLessThan(1e-4); expect(g[2]).toBeCloseTo(z - 0.12, 4) }
    expect(f.elements.map((e) => e.z)).toEqual([29.88, null])
  })
  it('one that nobody moved is the same object, and the origins of the file are not touched', () => {
    expect(placedFile(file, undefined)).toBe(file); expect(placedFile(file, { ...P, dx: 0, dy: 0, dz: 0, turnDeg: 0 })).toBe(file); expect(file.origins[0]).toBe(500_000)
  })
  it('the sign of a move is the same whatever point it turns about, and gives the move back', () => {
    const [x, y] = placed(P, 0, 0), same: Placing = { dx: x, dy: y, dz: P.dz, turnDeg: 12, pivot: [0, 0] }
    expect(signOf(same)).toBe(signOf(P)); const back = placingOf(signOf(P))!, [u, v] = placed(back, 40, 5), [m, n] = placed(P, 40, 5); expect(Math.hypot(u - m, v - n)).toBeLessThan(2e-3)
    expect([signOf(null), signOf({ ...P, dx: 0, dy: 0, dz: 0, turnDeg: 0 }), placingOf('')]).toEqual(['', '', null])
  })
})
describe('what a search is worth', () => {
  it('pairs of which it is not known that they are together, and the ones that do not meet apart', () => {
    expect(loosePairs(run([ok(), ok(), ok()]))).toEqual([]); expect(loosePairs(run([ok(), no('moved'), ok()]))).toEqual([[0, 1], [1, 2]]); expect(loosePairs(run([ok(), no('moved'), ok()], { apart: [[0, 1]] }))).toEqual([[1, 2]])
    expect(looseSides(run([ok(P), no('turned'), no('unknown')]))).toEqual({ out: [1], unsure: [2] })
  })
  it('floors that are all off by the same are out of place, and not only unknown', () => { expect(looseSides(run([ok(), { ...no('unknown'), likely: true, floors: 0.12 }, ok()]))).toEqual({ out: [1], unsure: [] }) })
  it('what somebody says afterwards of its place counts at once, and taking it back too', () => {
    const r = run([ok(), no('unknown'), ok()]), now = (s: ClashSeat) => Object.assign(new Map<string, string>(), { seats: new Map([['a', ok()], ['b', s], ['c', ok()]]) }), said = now(ok())
    expect(loosePairs(reseat(r, said))).toEqual([]); expect(reseat(r, said)).toBe(reseat(r, now(ok()))); expect(r.seats![1].ok).toBe(false)
    expect(reseat(r, now(no('unknown')))).toBe(r); expect(reseat(r, new Map())).toBe(r)
    // Moved since: what was measured is of another moment, and it is not touched.
    expect(reseat(r, Object.assign(new Map([['b', signOf(P)]]), { seats: said.seats }))).toBe(r)
  })
  it('one from before, that says nothing of it, does not say that it is wrong', () => { expect(loosePairs(run())).toEqual([]); expect(looseSides(run())).toEqual({ out: [], unsure: [] }) })
  it('it is of now only while every model is where it was', () => {
    const r = run([ok(P), ok(), ok()]), want = ['a', 'b', 'c'], s = signOf(P)
    expect([signIn(r, 'a'), signIn(r, 'b')]).toEqual([s, ''])
    expect([new Map([['a', s]]), new Map(), new Map([['a', s], ['b', s]]), new Map([['a', signOf({ ...P, dx: 3.01 })]])].map((m) => isOfNow(r, want, m as Map<string, string>))).toEqual([true, false, false, false])
    // With the site off nobody has said anything: a result of before is as it was.
    expect(isOfNow(run(), want, new Map())).toBe(true); expect(sameSigns(run(), new Map([['a', s]]))).toBe(false)
  })
})
