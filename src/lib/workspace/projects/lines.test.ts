import { describe, expect, it } from 'vitest'
import { endLine, isOption, lineParts, movedOn, nameHint, newOption, newPart, officialStreams, openOptions, partName, putLine, tradeOf } from './lines'
import { addDelivery, checkKey, createProject, latest, latestIn, previous, readProjects, type Project } from './model'
import { mergeProjects } from './backup'
import { mergeLines } from './lines-join'

const CHECK = { kind: 'profile' as const, id: 'quality' }, AT = '2026-12-24T00:00:00.000Z'
const start = (): Project[] => createProject([], { name: 'Casa', check: CHECK }, AT)[0]
const add = (l: Project[], stream = '', fileName = 'x.ifc'): Project[] => addDelivery(l, l[0].id, { fileName, size: 1, sha256: fileName + stream + l[0].deliveries.length, score: 80, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: checkKey(CHECK), ...(stream ? { stream } : {}) }, null)[0]
const labels = (p: Project): string[] => p.deliveries.map((d) => d.label)

describe('options and parts', () => {
  it('an option has its own versions and never becomes the current one by itself', () => {
    let l = add(add(start())); const v2 = latest(l[0])!, a = newOption(l[0], '')
    l = putLine(l, l[0].id, { id: a, from: v2.id, at: AT, who: ' Luis ' }); l = add(add(l, a), a); l = add(l)
    expect(labels(l[0])).toEqual(['v1', 'v2', 'A1', 'A2', 'v3'])
    expect(latest(l[0])!.label).toBe('v3')
    expect(latestIn(l[0], '')!.label).toBe('v3')
    const [, , a1, a2, v3] = l[0].deliveries
    expect([previous(l[0], a1.id)?.label, previous(l[0], a2.id)?.label, previous(l[0], v3.id)?.label]).toEqual(['v2', 'A1', 'v2'])
    expect(movedOn(l[0], a)!.map((d) => d.label)).toEqual(['v3'])
    expect(officialStreams(l[0])).toEqual([''])
    expect(l[0].lines![0].who).toBe('Luis')
  })
  it('two models of one discipline are called the same wherever they are, also when the second was written down without a name', () => {
    let l = add(start(), '', 'BW_FAC_RVT25_PHASE3.ifc'); l = putLine(l, l[0].id, { id: '~p2', at: AT }); l = add(l, '~p2', 'BW_INT_RVT25_PHASE3.ifc')
    expect([partName(l[0], ''), partName(l[0], '~p2')]).toEqual(['FAC', 'INT'])
    // One with a name of its own keeps it, and the first one says its own only when it is told from that.
    const named = putLine(l, l[0].id, { id: '~p2', at: AT, name: 'Gym' }); expect([partName(named[0], ''), partName(named[0], '~p2')]).toEqual(['', 'Gym'])
  })
  it('with only options left, nothing is current; and where it came from may be gone', () => {
    const l = add(start(), '~oA')
    expect(latest(l[0])).toBeUndefined()
    expect(movedOn(l[0], '~oA')).toBeNull()
    expect(previous(l[0], l[0].deliveries[0].id)).toBeUndefined()
  })
  it('letters are never used again, and the one in the file is kept when free', () => {
    let l = add(add(start(), 'S'), 'S~oB')
    expect(newOption(l[0], 'S')).toBe('S~oC')
    expect(newOption(l[0], 'S~oB', 'a')).toBe('S~oA')
    expect(newOption(l[0], 'S', 'B')).toBe('S~oC')
    l = endLine(l, l[0].id, 'S~oB', { what: 'kept', at: AT, by: 'Ana', why: 'cara' })
    expect(openOptions(l[0], 'S')).toEqual([])
    expect(newOption(l[0], 'S', 'B')).toBe('S~oC')
    l = endLine(l, l[0].id, 'S~oB', null)
    expect(openOptions(l[0], 'S')).toEqual(['S~oB'])
  })
  it('a part counts, has its own versions, and can have options of its own', () => {
    const l = add(add(start(), 'S'), newPart(add(start(), 'S')[0], 'S'))
    expect(labels(l[0])).toEqual(['v1', 'v1'])
    expect(officialStreams(l[0])).toEqual(['S', 'S~p2'])
    expect(newPart(l[0], 'S~p2')).toBe('S~p3')
    const o = newOption(l[0], 'S~p2')
    expect([o, lineParts(o)?.base, tradeOf(o), isOption('S~p2')]).toEqual(['S~p2~oA', 'S~p2', 'S', false])
  })
  it('reads what names say, and nothing in ordinary ones', () => {
    const k = (n: string): string | null => { const h = nameHint(n); return h && `${h.kind}:${h.tag ?? ''}` }
    expect(['Casa_ARQ_opcionB.ifc', 'Casa ARQ Opción A.ifc', 'casa-option-2.ifc', 'Haus_Variante_C.ifc', 'Casa propuesta.ifc', 'Casa_EST_edificio2.ifc', 'Bloque B - ARQ.ifc', 'casa 方案B.ifc'].map(k)).toEqual(['option:B', 'option:A', 'option:B', 'option:C', 'option:', 'part:2', 'part:B', 'option:B'])
    expect(['HOSP-IVO-ZZ-XX-M3-A-0001-P01.ifc', 'Casa_ARQ_v3.ifc', 'Torre ARQ P02.ifc', 'optional.ifc', 'Shanghai Tower.ifc', 'Zonas comunes.ifc', 'Options.ifc', 'Bloques.ifc'].map(k)).toEqual([null, null, null, null, null, null, null, null])
    expect(k('casa_opcionb.ifc')).toBe('option:B')
  })
  it('is saved, read and joined with another copy without losing one', () => {
    let l = putLine(add(start()), start()[0].id, { id: '~oA', at: AT }); l = putLine(l, l[0].id, { id: '~oA', at: AT, name: 'patio' })
    const back = readProjects(JSON.parse(JSON.stringify({ v: 1, projects: l })))
    expect(back[0].lines).toEqual(l[0].lines)
    expect(readProjects({ v: 1, projects: [{ ...l[0], lines: [{ id: 'S' }, null, { id: '~oB', at: AT, end: { what: 'x' } }] }] })[0].lines).toEqual([{ id: '~oB', at: AT }])
    const other = endLine(putLine(l, l[0].id, { id: '~oB', at: AT }), l[0].id, '~oA', { what: 'kept', at: AT, by: 'Ana' })
    expect(mergeProjects(l, other)[0].lines!.map((x) => [x.id, x.end?.what])).toEqual([['~oA', 'kept'], ['~oB', undefined]])
    expect(mergeLines(undefined, undefined)).toBeUndefined()
    expect('lines' in readProjects({ v: 1, projects: start() })[0]).toBe(false)
  })
  it('keeps what was compared and what each one thought, and what was decided and taken back', () => {
    const p0 = add(start(), '~oA'), id = p0[0].id, figures = [{ of: 'd1', label: 'A1', only: 2, clashes: 0 }], opinions = [{ who: 'Pau', label: 'A1', why: 'light', at: AT }]
    const kept = endLine(p0, id, '~oA', { what: 'kept', at: AT, by: 'Ana', figures, opinions }), read = (l: readonly Project[]): Project => readProjects(JSON.parse(JSON.stringify({ v: 1, projects: l })))[0]
    expect(read(kept).lines![0].end).toMatchObject({ figures, opinions })
    const back = endLine(kept, id, '~oA', null, '2026-12-25T10:00:00.000Z', 'Clara')
    expect(read(back).lines![0]).toMatchObject({ was: [{ what: 'kept', at: AT, by: 'Ana', undone: '2026-12-25T10:00:00.000Z', undoneBy: 'Clara', opinions }] })
    expect(read(back).lines![0].end).toBeUndefined()
    // The copy that did not know it was taken back does not bring it again, nor loses it.
    for (const [a, b] of [[kept, back], [back, kept]]) { const l = mergeProjects(a, b)[0].lines![0]; expect([l.end, l.was?.length]).toEqual([undefined, 1]) }
  })
  it('reads damaged figures as not known, and never as zero', () => {
    const p = start()[0], end = { what: 'chosen', at: AT, by: 'Ana', figures: [{ of: 'd', label: 'A1', only: null, both: 'x', pieces: 3 }, null, { of: 1 }], opinions: [{ who: '', label: 'A1', at: AT }, 'x'] }
    expect(readProjects({ v: 1, projects: [{ ...p, lines: [{ id: '~oA', at: AT, end }] }] })[0].lines![0].end).toEqual({ what: 'chosen', at: AT, by: 'Ana', figures: [{ of: 'd', label: 'A1', pieces: 3 }] })
    expect(readProjects({ v: 1, projects: [{ ...p, lines: [{ id: '~oA', at: AT, end: { ...end, figures: 7, opinions: undefined }, was: 'x' }] }] })[0].lines![0]).toEqual({ id: '~oA', at: AT, end: { what: 'chosen', at: AT, by: 'Ana' } })
  })
})
