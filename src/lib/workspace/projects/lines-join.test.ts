import { describe, expect, it } from 'vitest'
import { mergeProjects } from './backup'
import { endLine, isOption, newOption, putLine } from './lines'
import { inItsPlace, movedOptions, rowsInPlace } from './lines-join'
import { addDelivery, createProject, streamOf, type Delivery, type Project } from './model'

const T = (n: number): string => `2026-12-0${n}T10:00:00.000Z`
const add = (p: Project, stream: string, id: string, n: number, more: Partial<Delivery> = {}): Project => addDelivery([p], p.id, { id, fileName: `${id}.ifc`, size: 1, sha256: id, score: 90, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: 'k', stream, ...more }, null, T(n))[0][0]
const start = (): Project => HOUSE
const HOUSE = add({ ...createProject([], { name: 'House', client: '', discipline: '', check: { kind: 'profile', id: 'quality' }, minScore: null }, T(1))[1]! }, 'S', 'v1', 1)
const option = (p: Project, id: string, n: number, name: string): Project => { const s = newOption(p, 'S'); return add(putLine([p], p.id, { id: s, at: T(n), from: 'v1', name })[0], s, id, n) }
const line = (p: Project, name: string) => p.lines!.find((l) => l.name === name)!
const both = (a: Project, b: Project): [Project, Project] => [mergeProjects([a], [b])[0], mergeProjects([b], [a])[0]]
const ids = (p: Project): string[] => p.deliveries.map((d) => d.id).sort()

describe('two copies where each did something with its options', () => {
  it('each started another option: both are there, and neither takes the versions of the other', () => {
    const a = add(option(start(), 'patio1', 2, 'patio'), 'S~oA', 'patio2', 4), b = option(start(), 'stairs1', 3, 'stairs')
    expect([line(a, 'patio').id, line(b, 'stairs').id]).toEqual(['S~oA', 'S~oA'])
    for (const m of both(a, b)) {
      expect(ids(m)).toEqual(['patio1', 'patio2', 'stairs1', 'v1']); expect(m.lines).toHaveLength(2)
      const of = (name: string): string[] => m.deliveries.filter((d) => streamOf(d) === line(m, name).id).map((d) => d.id)
      expect([of('patio'), of('stairs')]).toEqual([['patio1', 'patio2'], ['stairs1']])
      for (const d of m.deliveries) if (isOption(streamOf(d))) expect(d.label[0]).toBe(streamOf(d).slice(-1))
    }
    // Joined again, from either side, nothing moves.
    const [x, y] = both(a, b), again = mergeProjects([x], [y])[0]
    expect(again).toEqual(x); expect(mergeProjects([again], [b])[0]).toEqual(x); expect(mergeProjects([again], [a])[0]).toEqual(x)
  })
  it('one put it away and the other named it and gave it another version: all of it stays', () => {
    const p = option(start(), 'a1', 2, ''), kept = endLine([p], p.id, 'S~oA', { what: 'kept', at: T(5), by: 'Ana', why: 'dear' })[0], named = add(putLine([p], p.id, { ...p.lines![0], name: 'patio', who: 'Marc' })[0], 'S~oA', 'a2', 4)
    for (const m of both(kept, named)) { expect(m.lines).toEqual([{ id: 'S~oA', at: T(2), from: 'v1', name: 'patio', who: 'Marc', end: { what: 'kept', at: T(5), by: 'Ana', why: 'dear', there: { current: { of: 'v1', label: 'v1', file: 'v1.ifc' }, names: [{ id: 'S~oA', label: 'A1', file: 'a1.ifc' }] } } }]); expect(ids(m)).toEqual(['a1', 'a2', 'v1']) }
  })
  it('put away and studied again: a copy that knew only of the first does not end it', () => {
    const p = option(start(), 'a1', 2, 'patio'), kept = endLine([p], p.id, 'S~oA', { what: 'kept', at: T(3), by: 'Ana' })[0], again = endLine([kept], p.id, 'S~oA', null, T(4))[0], later = endLine([kept], p.id, 'S~oA', { what: 'kept', at: T(6), by: 'Marc' })[0]
    for (const m of both(kept, again)) expect(m.lines![0].end).toBeUndefined()
    for (const m of both(later, again)) expect(m.lines![0].end?.by).toBe('Marc')
  })
  it('each chose another one: only the last one is a version, and the other option says what had been decided', () => {
    const p = option(option(start(), 'a1', 2, 'patio'), 'b1', 2, 'stairs')
    const pick = (x: Project, s: string, id: string, n: number): Project => endLine([add(x, 'S', id, n, { from: s === 'S~oA' ? 'a1' : 'b1' })], x.id, s, { what: 'chosen', at: T(n), by: 'Ana', as: id })[0]
    for (const m of both(pick(p, 'S~oA', 'v2a', 5), pick(p, 'S~oB', 'v2b', 6))) {
      expect(m.deliveries.filter((d) => streamOf(d) === 'S').map((d) => d.id)).toEqual(['v1', 'v2b']); expect(m.lines!.map((l) => l.end?.as)).toEqual([undefined, 'v2b']); expect(m.lines![0].was).toMatchObject([{ what: 'chosen', as: 'v2a', label: 'v2', over: { at: T(6), by: 'Ana' } }])
    }
  })
  it('an old copy, from before there were options, takes none away, and one without them is not touched', () => {
    const plain = start(), now = option(plain, 'a1', 2, 'patio')
    for (const m of both(plain, now)) { expect(m.lines).toEqual(now.lines); expect(ids(m)).toEqual(['a1', 'v1']) }
    expect(JSON.stringify(mergeProjects([plain], [plain]))).toBe(JSON.stringify([plain]))
  })
  it('what was said of an option that is called otherwise here goes with it', () => {
    const [m] = both(option(start(), 'patio1', 2, 'patio'), option(start(), 'stairs1', 3, 'stairs')), moved = movedOptions([m]), said = { deliveryId: 'stairs1', stream: 'S~oA', label: 'A1' }
    expect(inItsPlace(said, moved)).toEqual({ deliveryId: 'stairs1', stream: 'S~oB', label: 'B1' })
    const same = { deliveryId: 'patio1', stream: 'S~oA', label: 'A1' }; expect(inItsPlace(same, moved)).toBe(same)
    const row = { v: 1, id: 'po:S~oA', kind: 'position', projectId: m.id, said: [{ id: '1', set: { stream: 'S~oA', from: 'stairs1', dx: 3 } }] }, other = { id: 'lv1', kind: 'level', said: [] }
    expect(rowsInPlace([row, other], moved)).toEqual([{ ...row, id: 'po:S~oB', said: [{ id: '1', set: { stream: 'S~oB', from: 'stairs1', dx: 3 } }] }, other])
  })
})
