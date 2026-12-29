import { describe, expect, it } from 'vitest'
import type { ClashElement, ClashRun, ClashSide, RoundClash } from '../round-clash/types'
import { causesOf } from '../round-clash/causes'
import type { ClashTrend } from './types'
import { scopeRun } from './scope'

const side = (stream: string): ClashSide => ({ deliveryId: `d${stream}`, stream, label: 'v1', fileName: `${stream}.ifc` })
const el = (d: number, g: string, c: string): ClashElement => ({ d, g, n: g, c, s: 'P1' })
const sides = ['S', 'M', 'L'].map(side), beam = el(0, 'beam', 'IFCBEAM'), duct = (n: number): ClashElement => el(1, `duct${n}`, 'IFCDUCTSEGMENT'), land = (n: number): ClashElement => el(2, `land${n}`, 'IFCSITE')
const x = (a: ClashElement, b: ClashElement, k: number): RoundClash => ({ a, b, kind: 'hard', depth: 0.1 + k / 100, at: [k, 0, 0] })
// One beam crosses four ducts and three pieces of ground; and a duct a piece of ground.
const clashes = [x(beam, duct(1), 0), x(beam, land(1), 1), x(beam, duct(2), 2), x(beam, land(2), 3), x(beam, duct(3), 4), x(beam, land(3), 5), x(beam, duct(4), 6), x(duct(1), land(1), 7)]
const run: ClashRun = { v: 1, id: 'dS', projectId: 'p', at: '', sides, clashes, total: 8, causes: causesOf(clashes, sides), notChecked: [], noShape: 0, tolerance: 0.01, ms: 1 }
const trend = { fromId: 'before', counts: {}, now: clashes.map((_, k) => ({ state: 'same', was: k })), before: [] } as unknown as ClashTrend

describe('each version is asked about its own crossings', () => {
  it.each([['dS', 7, 1], ['dM', 5, 3], ['dL', 4, 4]])('%s: %i of its own', (id, own, others) => {
    const s = scopeRun(run, trend, id), at = sides.findIndex((y) => y.deliveryId === id)
    expect([s.run.clashes.length, s.others, s.run.total]).toEqual([own, others, own])
    expect(s.run.clashes.every((c) => c.a.d === at || c.b.d === at)).toBe(true)
    // Every one in a group, once, and each with what was said of it.
    expect(s.run.causes.flatMap((c) => c.clashes).sort((a, b) => a - b)).toEqual(s.run.clashes.map((_, k) => k))
    for (const c of s.run.causes) expect(c.clashes).toContain(c.show)
    expect(s.trend!.now.map((n) => clashes[n.was!])).toEqual(s.run.clashes)
    expect(run.clashes).toHaveLength(8)
  })
  it('between all of them every crossing is asked, and in two reviews', () => {
    const seen = clashes.map((c) => sides.filter((d) => scopeRun(run, null, d.deliveryId).run.clashes.includes(c)).length)
    expect(seen).toEqual(clashes.map(() => 2))
  })
  it('a group is of two models and no more, so it is never cut in half', () => {
    for (const c of run.causes) expect(new Set(c.clashes.map((k) => `${clashes[k].a.d}~${clashes[k].b.d}`)).size).toBe(1)
    expect(scopeRun(run, null, 'dM').run.causes.reduce((n, c) => n + c.clashes.length, 0)).toBe(5)
  })
  it('one that did not fit has no clashes of its own, and it is said that it was not measured', () => {
    const big = { ...run, notChecked: [{ side: { deliveryId: 'dX', stream: 'X', label: 'v1', fileName: 'x.ifc' }, why: 'too-big' as const }] }, s = scopeRun(big, null, 'dX')
    expect([s.run.total, s.run.clashes.length, s.run.causes.length, s.unseen]).toEqual([0, 0, 0, true]); expect(s.others + (s.twins ?? 0)).toBe(run.clashes.length)
  })
  it('what another model has drawn twice is not a clash between two others', () => {
    const c = run.clashes[0], id = run.sides.find((_, k) => run.clashes.every((x) => x === c || (x.a.d !== k && x.b.d !== k)) && k !== c.a.d)?.deliveryId ?? run.sides[run.sides.length - 1].deliveryId, twin = { ...run, clashes: [...run.clashes, { ...c, b: { ...c.b, d: c.a.d } }], total: run.total + 1 }
    const s = scopeRun(twin, null, id), was = scopeRun(run, null, id)
    expect([s.others, s.twins ?? 0, s.run.total]).toEqual([was.others, (was.twins ?? 0) + 1, was.run.total])
  })
  it('an earlier version keeps the whole search', () => { expect(scopeRun(run, trend, 'other')).toEqual({ run, trend, others: 0 }) })
})
