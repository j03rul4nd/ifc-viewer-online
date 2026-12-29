// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

const snaps = vi.hoisted(() => new Map<string, unknown>())
vi.mock('../round/store', async (all) => ({ ...(await all<object>()), getSnapshot: async (id: string) => snaps.get(id) ?? null }))
import { builtThen } from './check'
import type { BuiltLine } from './said'
import type { Project } from '../projects/model'

// Two versions; the second one has one wall more, and the same ids.
const wall = (n: number, storey: string): object => ({ expressId: n, globalId: `g${n}`, ifcClass: 'IFCWALL', name: `Wall ${n}`, storey, typeName: null, attributes: {}, psets: {}, geo: null })
const snap = (n: number): object => ({ id: `s${n}`, fileName: 'a.ifc', schema: 'IFC4', projectGid: 'P', capturedAt: 0, sourceBytes: 1, geometry: false, unreadable: 0, unit: 1, elements: Array.from({ length: n }, (_, k) => wall(k + 1, k < 2 ? 'L1' : 'L2')) })
const project = { id: 'p', name: 'x', deliveries: [{ id: 'v1', label: 'v1', at: '2026-03-01T10:00:00Z' }, { id: 'v2', label: 'v2', at: '2026-03-09T10:00:00Z' }] } as unknown as Project
const line = (d: string, ids: string[], day: string, state: BuiltLine['state'] = 'done'): BuiltLine => ({ state, ids, d, s: '', day, row: `${d}${day}`, at: `${day}T12:00:00Z`, by: 'M' })

describe('what had been said to be built until a day', () => {
  it('on the version in force; what was said on the one before goes along', async () => {
    snaps.set('v1', snap(3)); snaps.set('v2', snap(4))
    const [x] = await builtThen(project, [line('v1', ['g1'], '2026-03-02'), line('v2', ['g4'], '2026-03-10', 'part')], new Map([['', 'v2']]))
    expect([x.d!.id, [...x.of].map(([g, o]) => `${g} ${o.state}`).sort(), x.floors!.map((f) => `${f.name} ${f.pieces.length}`), x.lost]).toEqual(['v2', ['g1 done', 'g4 part'], ['L1 2', 'L2 2'], 0])
  })
  it('said on Friday, of Monday, on a version that came on Wednesday: Monday is counted on its own, and what that one does not have is named', async () => {
    const [x] = await builtThen(project, [line('v2', ['g1', 'g4'], '2026-03-02')], new Map([['', 'v1']])); expect([x.d!.id, [...x.of.keys()], x.floors!.reduce((n, f) => n + f.pieces.length, 0), x.away!.map((a) => a.n), x.changed]).toEqual(['v1', ['g1', 'g4'], 3, ['Wall 4'], []])
    // Of a day without a model, on the one it was said on.
    expect((await builtThen(project, [line('v2', ['g4'], '2026-03-02')], new Map()))[0].d!.id).toBe('v2')
  })
  it('the version of that day was deleted: what stood is counted on its floor, though the one that is left does not have it', async () => {
    snaps.set('v2', { ...(snap(4) as object), elements: (snap(4) as { elements: unknown[] }).elements.slice(1) })
    const p = { ...(project as object), deliveries: [(project.deliveries as unknown[])[1]] } as unknown as Project, rows = [{ id: 'gv:v1', kind: 'gone', said: [{ at: '2026-03-20T10:00:00Z', by: '', how: 'deduced', set: { d: 'v1', s: '', label: 'v1', to: 'v2', same: ['g2'], as: [], old: [{ g: 'g1', x: null, n: 'Wall 1', c: 'IFCWALL', floor: 'L1' }], lost: [] } }] }]
    const evidence = await import('../../evidence/rows'), read = vi.spyOn(evidence, 'placesOf').mockResolvedValue({ rows, unread: 0, ok: true } as never)
    const [x] = await builtThen(p, [line('v1', ['g1', 'g2'], '2026-03-02')], new Map()); read.mockRestore(); snaps.set('v2', snap(4))
    const l1 = x.floors!.find((f) => f.name === 'L1')!; expect([l1.pieces.map((q) => q.g).sort(), l1.pieces.filter((q) => x.of.get(q.g)?.state === 'done').length, x.away]).toEqual([['g1', 'g2'], 2, []])
  })
  it('one that was not kept is not opened again: what cannot be followed is told', async () => {
    snaps.delete('v1'); const [x] = await builtThen(project, [line('v1', ['g1', 'g2'], '2026-03-02')], new Map([['', 'v2']])); expect([x.of.size, x.lost]).toEqual([0, 2])
    snaps.clear(); const [y] = await builtThen(project, [line('v2', ['g4'], '2026-03-10')], new Map([['', 'v2']])); expect([y.floors, y.of.size]).toEqual([null, 1])
    const [z] = await builtThen(project, [line('gone', ['g1'], '2026-03-02')], new Map()); expect([z.d, z.of.size]).toEqual([null, 1])
  })
  it('its version was deleted: the next one that is left still knows what most of it is called', async () => {
    snaps.set('v1', snap(3)); snaps.set('v2', snap(4)); const [x] = await builtThen(project, [line('gone', ['g1', 'other'], '2026-03-02', 'part')], new Map()); expect([x.d!.id, [...x.of.keys()], x.lost]).toEqual(['v1', ['g1'], 0 + 1])
    snaps.clear()
  })
})
