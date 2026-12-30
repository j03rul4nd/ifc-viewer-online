import { describe, expect, it } from 'vitest'
import type { Project } from '../projects/model'
import type { ClashRun } from '../round-clash/types'
import type { Issue } from './model'
import { measuredIn, nowOf, searchOf } from './measured'

const d = (id: string, stream: string, label: string, at: string) => ({ id, stream, label, at, fileName: `${id}.ifc` })
const project = (...l: unknown[]): Project => ({ id: 'p', name: 'Casa', deliveries: l }) as never
const A1 = d('a1', '', 'v1', '2026-12-01'), A2 = d('a2', '', 'v2', '2026-12-20'), M1 = d('m1', 'M', 'v1', '2026-12-02')
const pair = (n: number): string => [`|W`, `M|P${n}`].sort().join('~')
const issue = { guid: 'g', projectId: 'p', status: 'open', elements: [{ g: 'W', n: 'Muro' }], clash: { cause: '', pairs: [1, 2, 3, 4].map(pair), versions: { '': 'a1', M: 'm1' } } } as never as Issue
const run = (n: number, more: object = {}): ClashRun => ({ sides: [{ deliveryId: 'a2', stream: '' }, { deliveryId: 'm1', stream: 'M' }], clashes: Array.from({ length: n }, (_, k) => ({ a: { d: 0, g: 'W' }, b: { d: 1, g: `P${k + 3}` }, at: [0, 0, 0] })), notChecked: [], ...more }) as never
const round = { model: { changes: [{ el: { g: 'W' }, kinds: ['moved'] }] } } as never

describe('in which version it was measured', () => {
  it('says nothing while it is the last one, when it is done, or when nobody knows where', () => {
    expect(measuredIn(issue, project(A1, M1))).toBeNull(); expect(measuredIn({ ...issue, status: 'closed' }, project(A1, A2, M1))).toBeNull(); expect(measuredIn({ ...issue, clash: { cause: '', pairs: [] } }, project(A1, A2, M1))).toBeNull()
  })
  it('with a later one: which was it, and what crosses the wall now, all that it does', () => {
    const m = measuredIn(issue, project(A1, A2, M1))!; expect([m.was.label, m.now.label]).toEqual(['v1', 'v2'])
    expect(nowOf(issue, m, searchOf(m, [run(7)]), round)).toEqual({ n: 7, one: true, moved: true, name: 'Muro' }); expect(nowOf(issue, m, run(0), null)).toEqual({ n: 0, one: true, moved: false, name: 'Muro' })
  })
  it('of what was not looked for, or not whole, nothing is said', () => {
    const m = measuredIn(issue, project(A1, A2, M1))!
    expect(searchOf(m, [null, { ...run(4), sides: [{ deliveryId: 'a1' }, { deliveryId: 'm1' }] } as never])).toBeNull()
    for (const r of [null, run(4, { cut: true }), run(0, { notChecked: [{ side: { deliveryId: 'a2' }, why: 'no-file' }] })]) expect(nowOf(issue, m, r, round)).toBeNull()
  })
  it('one that has another id in the new version is the same one', () => {
    const m = measuredIn(issue, project(A1, A2, M1))!, r = run(2, { renamed: { W: 'W2' } }); for (const c of r.clashes) c.a.g = 'W2'
    expect(nowOf(issue, m, r, { model: { changes: [{ el: { g: 'W2', was: 'W' }, kinds: ['moved'] }] } } as never)).toMatchObject({ n: 2, moved: true })
  })
})
