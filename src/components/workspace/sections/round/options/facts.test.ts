import { describe, expect, it } from 'vitest'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import type { Round, RoundItem } from '../../../../../lib/workspace/round/types'
import type { Delivery } from '../../../../../lib/workspace/projects/model'
import { unknownOf, clashesOf, figuresOf, inAll, markOf, marksIn, piecesOf, problemsAlone, problemsOf, touchOf } from './facts'
import { readLines } from '../../../../../lib/workspace/projects/lines'
import { touchText } from './touch-words'
import { rowsOf } from './Then'
import { isPiece } from '../../../../../lib/workspace/round/parts'

const el = (g: string, was?: string) => ({ g, n: '', c: 'IfcWall', s: '', ...(was ? { was } : {}) }), item = (state: RoundItem['state'], g: string, more: Partial<RoundItem> = {}): RoundItem => ({ id: `${state}${g}`, rule: 'R', severity: 'error', m: 'm', state, el: el(g), ...more }) as RoundItem
const round = (items: RoundItem[], more: object = {}): Round => ({ items, counts: items.reduce((c, i) => ({ ...c, [i.state]: c[i.state] + 1 }), { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }), model: { failure: null, byKind: {}, changes: [], elements: { before: 5, after: 5 }, notCompared: {} }, ...more }) as unknown as Round

describe('problems', () => {
  it('what the option does not have is not said to be fixed, and what cannot be compared is apart', () => {
    expect(problemsOf(round([item('new', '1'), item('same', '2'), item('fixed', '3'), item('gone', '4'), item('unknown', '5', { why: 'not-run' })]))).toEqual({ names: 0, only: 1, both: 1, without: 2, unknown: 1, why: 'not-run' })
  })
  it('repeated names are counted apart, in the option and in the current one, and are not in what all of them have', () => {
    const name = (state: RoundItem['state'], g: string): RoundItem => item(state, g, { rule: 'RULE_DUPLICATE_NAME' }), r = round([item('same', '1'), name('same', '2'), name('same', '3'), name('new', '4'), name('fixed', '5'), item('new', '6')])
    expect(problemsOf(r)).toEqual({ names: 3, only: 1, both: 1, without: 0, unknown: 0 }); expect([inAll([r]), inAll([r, r])]).toEqual([1, 1])
    const d = { total: 5, byRule: { R: 2, RULE_DUPLICATE_NAME: 3 } } as unknown as Delivery; expect([problemsAlone(d), problemsAlone(d, true)]).toEqual([{ n: 2, names: 3 }, { n: 5, names: 0 }])
    // Of a list that was cut nobody knows how many are names: they are not taken away.
    expect(problemsOf({ ...r, cut: true } as Round)).toMatchObject({ names: 0, both: 3 })
  })
  it('the ones in all of them are the ones of the current version that every option has', () => {
    expect(inAll([round([item('same', '1'), item('same', '2')]), round([item('same', 'x2', { el: el('x2', '2') as never }), item('new', '9')])])).toBe(1)
  })
  it('and it is not said when it is not known', () => {
    const a = round([item('same', '1')])
    expect([inAll([]), inAll([a, round([item('unknown', '1')])]), inAll([a, round([item('same', '1')], { cut: true })]), inAll([a, round([item('same', '1', { count: { before: 3, after: 4 } })])])]).toEqual([null, null, null, null])
  })
})
describe('pieces', () => {
  it('without one of the files there is no number, and it says which one is missing', () => {
    const f = (detail: string) => piecesOf(round([], { model: { failure: 'no-file', detail, byKind: {}, changes: [], elements: { before: 0, after: 0 }, notCompared: {} } }))
    expect([f('this'), f('before')]).toEqual([{ known: false, why: 'no-file', own: true }, { known: false, why: 'no-file', own: false }])
  })
})
it('the ones that were not recognised are counted: that no difference was seen is not that there is none', () => {
  expect(piecesOf(round([], { model: { failure: null, byKind: {}, changes: [], elements: { before: 5, after: 6 }, notCompared: { notRecognised: { before: 0, after: 1 } } } }))).toMatchObject({ known: true, n: 0, all: false, lost: 1 })
})
describe('clashes', () => {
  const side = (id: string, more = {}) => ({ stream: id, deliveryId: id, label: 'v1', n: 3, ...more }), run = (more: object): ClashRun => ({ sides: [side('a'), side('S'), side('P')], total: 2, clashes: [{ a: { d: 0, g: '1' }, b: { d: 1, g: '2' } }, { a: { d: 1, g: '3' }, b: { d: 2, g: '4' } }], causes: [], notChecked: [], ...more }) as unknown as ClashRun
  it('only the ones it is part of, and with what they were looked for', () => expect(clashesOf(run({}), 'a')).toMatchObject({ verdict: 'found', total: 1, withs: [{ deliveryId: 'S' }, { deliveryId: 'P' }] }))
  it('if its model was not read there is no zero', () => expect(clashesOf(run({ sides: [side('S'), side('P')], total: 0, clashes: [], notChecked: [{ side: side('a'), why: 'no-file' }] }), 'a')).toMatchObject({ verdict: 'nothing-read', unseen: true }))
})
describe('what it does to the others', () => {
  const side = (id: string) => ({ stream: id, deliveryId: id, label: 'v1', fileName: '', n: 3 }), x = (g: string, c: string) => ({ d: 1, g, n: g, c, s: '' }), e = { d: 0, g: 'w', n: 'w', c: 'IFCWALL', s: '' }
  const run = (items: object[], more: object = {}, a: object = {}): ClashRun => ({ sides: [side('b'), side('S')], total: 0, clashes: [], causes: [], notChecked: [], affected: [{ d: 0, from: { deliveryId: 'now', label: 'v2', fileName: '' }, items, total: items.length, counts: [], changed: 1, ...a }], ...more }) as unknown as ClashRun
  const lost = (g: string, c = 'IFCBEAM') => ({ had: 'touch', has: 'apart', x: x(g, c), e, gap: 0.2, at: [0, 0, 0] }), say = (t: ReturnType<typeof touchOf>) => touchText((s, v) => s.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(v?.[k])), t, 'en', 'v2', () => 'Structure')
  it('what it stops touching is said by class and discipline, once each', () => {
    const t = touchOf(run([lost('1'), lost('2'), lost('2')]), 'b', 'now'); expect(t).toMatchObject({ known: true, rows: [{ what: 'stops', c: 'IFCBEAM', n: 2 }] }); expect(say(t)).toMatchObject({ watch: [expect.stringMatching(/^It no longer touches: 2 .*\(Structure\)\. Check that it did not rest there\.$/)], lines: [] }); expect(say(touchOf(run([lost('1', 'IFCWALL')]), 'b', 'now'))).toMatchObject({ watch: [], lines: [expect.stringMatching(/^It stops touching: 1 /)] })
  })
  it('what it leaves free is said too, by the same rule: a pipe that comes out of one wall and goes into another is not free', () => {
    const went = ['1', '2', '3', '3'].map((g) => ({ x: x(g, 'IFCPIPESEGMENT'), e })), into = { a: x('2', 'IFCPIPESEGMENT'), b: e, kind: 'hard', at: [0, 0, 0] }, counts = [{ stream: 'S', solved: 4, same: 0, finish: 0 }]
    const t = touchOf(run([lost('1')], { clashes: [into], total: 1 }, { went, counts }), 'b', 'now')
    expect(t).toMatchObject({ rows: [{ what: 'frees', c: 'IFCPIPESEGMENT', n: 2 }, { what: 'stops', n: 1 }] }); expect(say(t).lines[0]).toMatch(/^It leaves free: 2 .*\(Structure\)$/)
    // Which ones they were was not kept, as in a search of before: only the number, and never that nothing changes.
    expect(say(touchOf(run([], {}, { counts }), 'b', 'now')).lines).toEqual(['Clashes of v2 that it does not have: 4'])
  })
  it('one that moved as a whole does not say that nothing was seen, beside a number of clashes that is another', () => {
    expect(say(touchOf(run([], {}, { whole: true }), 'b', 'now'))).toMatchObject({ lines: [expect.stringMatching(/^All of it has moved/)], notes: [] }); expect(say(touchOf(run([lost('1')], {}, { whole: true }), 'b', 'now')).notes).toEqual(['All of it has moved: this is besides that.'])
  })
  it('what nobody measured, or was measured with another version, is said to be not known, and never that nothing changes', () => {
    const t = [touchOf(null, 'b', 'now'), touchOf(run([]), 'b', 'other'), touchOf(run([], {}, { failed: 'no-file' }), 'b', 'now'), touchOf(run([], { notChecked: [{ side: side('P'), why: 'no-file' }] }), 'b', 'now')]
    expect(t.map((q) => (q.known ? q.unsure : q.why))).toEqual(['nobody', 'other', 'no-file', 'part']); for (const q of t) expect(say(q).lines.join()).not.toMatch(/Nothing: it touches|\b0\b/)
  })
})
describe('kept with the decision', () => {
  const d = (id: string): Delivery => ({ id, label: id, total: 4, byRule: {} }) as unknown as Delivery
  it('what was not known has no figure, not a zero', () => {
    const f = figuresOf(d('v2'), [{ d: d('B1'), round: null }, { d: d('C1'), round: round([item('new', '1')]) }], undefined, new Map([['C1', { n: 3, least: true }]]))
    expect(f).toEqual([{ of: 'v2', label: 'v2', problems: 4 }, { of: 'B1', label: 'B1' }, expect.objectContaining({ of: 'C1', only: 1, both: 0, clashes: 3, least: true })]); expect(f[2]).not.toHaveProperty('cost')
  })
  it('that all of it was in another place is kept too, and read again', () => {
    const f = figuresOf(d('v2'), [{ d: d('D1'), round: round([], { model: { failure: null, byKind: {}, changes: [], elements: { before: 5, after: 5 }, notCompared: {}, originShift: [0.2, 0, 0] } }) }], undefined, new Map()); expect(f[1]).toMatchObject({ pieces: 0, moved: 0.2 })
    expect(readLines([{ id: '~oD', at: 'x', end: { what: 'chosen', at: 'x', figures: f } }] as never)?.[0].end?.figures).toEqual(f)
  })
  it('what has another type and another shape is one more with another shape, in the picture and in its list', () => {
    const c = (kind: string, kinds = [kind]) => ({ kind, kinds, el: { g: kind + kinds.length } }), r = round([], { model: { failure: null, byKind: { reshaped: 1, type_changed: 2 }, changes: [c('reshaped'), c('type_changed', ['type_changed', 'reshaped']), c('type_changed')], elements: { before: 5, after: 5 }, notCompared: {} } })
    expect(marksIn(r)).toEqual({ reshaped: 2 }); expect(r.model.changes.map(markOf)).toEqual(['reshaped', 'reshaped', null])
  })
})

describe('each side with its own numbers', () => {
  const plain = (t: string, v: Record<string, unknown> = {}): string => t.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (k in v ? String(v[k]) : m))
  it('what nobody can compare is of one or of the other: an option with 30 problems says 30, and not 35', () => {
    // By hand: 25 that both have, 5 of the option and 5 of the current one that nobody can compare.
    const many = (state: RoundItem['state'], n: number, k: string): RoundItem[] => Array.from({ length: n }, (_, i) => item(state, k + i, state === 'unknown' ? { why: 'not-run' } : {}))
    const d = { id: 'x1', label: 'X1', total: 30, byRule: { R: 30 } } as unknown as Delivery, r = round([...many('same', 25, 's'), ...many('unknown', 10, 'u')]), f = figuresOf({ ...d, id: 'v3', label: 'v3' }, [{ d, round: r }], undefined, new Map())[1]
    expect(unknownOf(d, r)).toEqual({ own: 5, other: 5 }); expect(f).toMatchObject({ total: 30, both: 25, only: 0, unknown: 10 })
    const said = rowsOf(plain, f, 'v3', 'en')[0]; expect(said).toContain('30 in all'); expect(said).toContain('5 nobody can compare'); expect(said).toContain('5 of v3 that nobody can compare'); expect(said).not.toMatch(/35|\b10\b/)
  })
  it('18 changed and 642 only in their data are not «660 different», and a hole, a storey and a port are not pieces', () => {
    const c = (kind: string, cls: string, i: number) => ({ kind, kinds: [kind], el: { g: `${kind}${cls}${i}`, n: '', c: cls, s: '' } }), l = (n: number, kind: string, cls = 'IFCWALL') => Array.from({ length: n }, (_, i) => c(kind, cls, i))
    const changes = [...l(10, 'added'), ...l(1, 'removed'), ...l(7, 'moved'), ...l(642, 'data'), c('added', 'IFCOPENINGELEMENT', 0), c('added', 'IFCBUILDINGSTOREY', 0), c('added', 'IFCDISTRIBUTIONPORT', 0)], r = round([], { model: { failure: null, byKind: { added: 13, removed: 1, moved: 7, data: 642 }, changes, elements: { before: 939, after: 948 }, notCompared: {} } })
    expect(piecesOf(r)).toMatchObject({ known: true, n: 18, data: 642, rest: 3, added: 10, removed: 1, least: false }); const f = figuresOf({ id: 'v3', label: 'v3', total: 0, byRule: {} } as unknown as Delivery, [{ d: { id: 'c', label: 'C1', total: 0, byRule: {} } as unknown as Delivery, round: r }], undefined, new Map([['c', { n: 4, loose: true }]]))[1], said = rowsOf(plain, f, 'v3', 'en').join('\n')
    expect(said).toContain('Pieces: 18 different from v3, 642 where only their data changes'); expect(said).not.toContain('660'); expect(said).toContain('connections that are not the same: 3')
    // Nobody said if the models are in their place: it goes with the number wherever it goes, also when it is read again.
    expect(said).toContain('Clashes with the other disciplines: 4, to be confirmed'); expect(readLines([{ id: '~oD', at: 'x', end: { what: 'chosen', at: 'x', figures: [f] } }] as never)?.[0].end?.figures).toEqual([f])
  })
  it('what somebody builds is a piece', () => { expect(['IFCWALL', 'IfcPipeSegment', 'IFCFURNITURE', 'IFCOPENINGELEMENT', 'IfcBuildingStorey', 'IFCPORT', 'IFCDISTRIBUTIONPORT', 'IFCSPACE'].map(isPiece)).toEqual([true, true, true, false, false, false, false, false]) })
})
