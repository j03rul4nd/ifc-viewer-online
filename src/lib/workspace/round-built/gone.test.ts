// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mem = vi.hoisted(() => ({ snaps: new Map<string, unknown>(), rows: [] as unknown[] }))
vi.mock('../round/store', async (all) => ({ ...(await all<object>()), getSnapshot: async (id: string) => mem.snaps.get(id) ?? null }))
vi.mock('../../evidence/rows', async (all) => ({
  ...(await all<object>()), placesOf: async () => ({ rows: mem.rows, unread: 0, ok: true }),
  tellRows: async (_p: string, by: string, from: string, l: Array<{ id: string; kind: string; set: object }>) => { mem.rows = [...mem.rows.filter((r) => !l.some((x) => x.id === (r as { id: string }).id)), ...l.map((x) => ({ v: 1, id: x.id, projectId: 'p', kind: x.kind, said: [{ id: 'l', at: '2026-03-20T10:00:00Z', by, from, set: x.set }] }))]; return 'l' },
}))
import type { Project } from '../projects/model'
import { builtIn, builtThen } from './check'
import { goneIn, keepBuilt, type GoneSaid } from './gone'
import { builtLines } from './said'

// Thirty walls in a row. v2 draws the bathroom again (another identifier), moves the corridor and takes the store out; v3 has v2 as it was.
type Wall = { g: string; n: string; x: number }
const FIRST: Wall[] = Array.from({ length: 30 }, (_, k) => ({ g: `g${k}`, n: `Wall ${k}`, x: k * 5 }))
const SECOND = FIRST.flatMap((w): Wall[] => (w.g === 'g0' ? [{ ...w, g: 'bath2' }] : w.g === 'g1' ? [{ ...w, x: w.x + 0.4 }] : w.g === 'g2' ? [] : [w]))
const el = (w: Wall, k: number, by = 0): object => ({ expressId: k + 1, globalId: w.g, ifcClass: 'IFCWALL', name: w.n, storey: 'L1', typeName: null, attributes: {}, psets: {}, geo: { h: `${w.x + by}`, c: [w.x + by, 0, 0], s: [3, 2.5 + (Number(w.n.slice(5)) % 3) / 10, 0.2], m: [w.x + by, 0, 0], w: [1.5, 1.2, 0.1], v: 1.5 + Number(w.n.slice(5)) / 100 } })
const snap = (l: Wall[], by = 0): object => ({ id: 's', fileName: 'a.ifc', schema: 'IFC4', projectGid: 'P', capturedAt: 0, sourceBytes: 1, geometry: true, unreadable: 0, unit: 1, elements: l.map((w, k) => el(w, k, by)) })
const v = (id: string, day: string): object => ({ id, label: id, fileName: `${id}.ifc`, at: `2026-03-${day}T10:00:00Z` })
const project = (...ids: string[]): Project => ({ id: `p${at}`, name: 'x', deliveries: [v('v1', '01'), v('v2', '09'), v('v3', '15')].filter((d) => ids.includes((d as { id: string }).id)) }) as unknown as Project
const said = (d: string, ids: string[], day = '2026-03-02'): object => ({ v: 1, id: `bu:${d}${ids.join()}`, projectId: 'p', kind: 'built', said: [{ id: 'x', at: `${day}T12:00:00Z`, by: 'Marta', from: 'person', set: { state: 'done', ids, d, s: '', day } }] })
const drop = async (p: Project, id: string): Promise<Project> => { expect(await keepBuilt(p, p.deliveries.find((d) => d.id === id)!)).toBe(true); mem.snaps.delete(id); return { ...p, deliveries: p.deliveries.filter((d) => d.id !== id) } }
const see = async (p: Project, id: string): Promise<unknown> => { const b = await builtIn(p, p.deliveries.find((d) => d.id === id)!); if (!b || b === 'blocked') return b; return { of: [...b.of.keys()].sort(), changed: b.changed.map((c) => `${c.el.g} ${c.kind}${c.delta?.moveDistance ? ` ${c.delta.moveDistance.toFixed(2)}` : ''}`).sort(), away: b.away!.map((a) => a.n), lost: b.lost.length, blind: b.blind, same: b.same, whole: b.whole } }

// Each test with a project of its own: what was worked out is remembered.
let at = 0
beforeEach(() => { at++; mem.snaps.clear(); mem.snaps.set('v1', snap(FIRST)); mem.snaps.set('v2', snap(SECOND)); mem.snaps.set('v3', snap(SECOND)); mem.rows = [said('v1', ['g0', 'g1', 'g2', 'g3'])] })

describe('what was said on a version that is deleted', () => {
  it('says the same as before of the version next to it: the one drawn again, the moved one and the one that is not there', async () => {
    const p = project('v1', 'v2'), was = await see(p, 'v2')
    expect(was).toMatchObject({ of: ['bath2', 'g1', 'g2', 'g3'], changed: ['g1 moved 0.40', 'g2 gone'], away: ['Wall 2'], lost: 0, blind: [], same: 2 })
    const q = await drop(p, 'v1'), g = goneIn(mem.rows as never).get('v1') as GoneSaid
    expect([g.to, g.same, g.as, g.old.map((o) => [o.g, o.x]), g.lost]).toEqual(['v2', ['g3'], [['g0', 'bath2']], [['g1', 'g1'], ['g2', null]], []])
    expect(await see(q, 'v2')).toEqual(was)
  })
  it('and of the ones after it, when the next one goes too', async () => {
    let p = project('v1', 'v2', 'v3'); const was = await see(p, 'v3')
    p = await drop(p, 'v1'); expect(await see(p, 'v3')).toEqual(was)
    p = await drop(p, 'v2'); expect(goneIn(mem.rows as never).get('v1')!.to).toBe('v3'); expect(await see(p, 'v3')).toEqual(was)
  })
  it('the whole model moved in between: it is said, and it is not a change of each piece', async () => {
    mem.snaps.set('v2', snap(SECOND, 0.2)); mem.snaps.set('v3', snap(SECOND, 0.5)); let p = project('v1', 'v2', 'v3'); const was = await see(p, 'v3') as { whole: { n: number; by: number } }
    expect([was.whole.n, was.whole.by.toFixed(2)]).toEqual([4, '0.50'])
    p = await drop(p, 'v1'); expect(await see(p, 'v3')).toMatchObject({ changed: ['g1 moved 0.40', 'g2 gone'], whole: { n: 4 } })
    p = await drop(p, 'v2'); const now = await see(p, 'v3') as typeof was; expect(now).toMatchObject({ changed: ['g1 moved 0.40', 'g2 gone'], whole: { n: 4 } }); expect(now.whole.by).toBeCloseTo(0.5)
  })
  it('the newest one goes: the one before it has what it has, and a later one is looked at with what is known', async () => {
    mem.rows = [said('v2', ['bath2', 'g3'], '2026-03-10')]; let p = project('v1', 'v2'); p = await drop(p, 'v2')
    expect(goneIn(mem.rows as never).get('v2')).toMatchObject({ to: 'v1', back: true }); expect(await see(p, 'v1')).toMatchObject({ of: ['g0', 'g3'], lost: 0, blind: [] })
    // The one that comes later comes from v1.
    expect(await see(project('v1', 'v3'), 'v3')).toMatchObject({ of: ['bath2', 'g3'], lost: 0, blind: [] })
  })
  it('the day it was said keeps its name and its count', async () => {
    const p = await drop(project('v1', 'v2'), 'v1'), [x] = await builtThen(p, builtLines(mem.rows as never), new Map())
    expect([x.d!.id, x.of.size, x.lost, [...x.said!.values()][0].map((q) => q.n)]).toEqual(['v2', 4, 0, ['Wall 0', 'Wall 1', 'Wall 3', 'Wall 2']])
  })
  it('nothing said on it, nothing written; and with no other version, their names', async () => {
    const n = mem.rows.length; await drop(project('v1', 'v2'), 'v2'); expect(mem.rows).toHaveLength(n)
    mem.snaps.set('v2', snap(SECOND)); await drop(project('v1'), 'v1'); expect(goneIn(mem.rows as never).get('v1')).toMatchObject({ to: null, lost: [{ g: 'g0', n: 'Wall 0' }, { g: 'g1' }, { g: 'g2' }, { g: 'g3' }] })
    // Only what keeps its identifier is found in the next one, and the rest has its name.
    const b = await builtIn(project('v2'), project('v2').deliveries[0]); if (!b || b === 'blocked') throw new Error('nothing'); expect([[...b.of.keys()].sort(), b.names]).toEqual([['g1', 'g3'], ['Wall 0', 'Wall 2']])
  })
})
