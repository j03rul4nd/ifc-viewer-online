// What a search says about the issues made from clashes, rule by rule.
import { describe, expect, it } from 'vitest'
import { newIssue, patchIssue, type Issue } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import { carryDecisions } from '../round/issues'
import type { IssueProposal, Round, RoundChange } from '../round/types'
import { proposeClashes, trailOf, upToDate, withClashes, type Seen } from './follow'
import { endsOf, idsIn, MAX_PAIRS, streamsOf } from './pairs'
import type { ClashElement, ClashRun, ClashSide } from './types'

const day = (n: number): string => `2026-12-${String(n).padStart(2, '0')}T08:00:00.000Z`
const dl = (stream: string, v: number, at: number): Delivery => ({ id: `${stream}${v}`, stream, label: `v${v}`, at: day(at), fileName: `${stream}.ifc` }) as unknown as Delivery
/** A v1 and S v1 on the first days; the issue on the 3rd; A v2 on the 5th. */
const A1 = dl('A', 1, 1), S1 = dl('S', 1, 2), A2 = dl('A', 2, 5)
const proj = (...d: Delivery[]): Project => ({ id: 'p', name: 'P', deliveries: d }) as unknown as Project
const P = proj(A1, S1, A2)
const side = (d: Delivery): ClashSide => ({ deliveryId: d.id, stream: d.stream!, label: d.label, fileName: d.fileName })
const el = (d: number, g: string): ClashElement => ({ d, g, n: g, c: 'IFCBEAM' })
const run = (pairs: Array<[string, string]> = [], o: Partial<ClashRun> = {}): ClashRun => ({ v: 1, id: 'A2', projectId: 'p', at: '', sides: [side(A2), side(S1)], clashes: pairs.map(([a, b]) => ({ a: el(0, a), b: el(1, b), kind: 'hard', at: [0, 0, 0] })), total: pairs.length, causes: [], notChecked: [], noShape: 0, tolerance: 0.01, ms: 1, ...o })
const seen = (a: string[], s: string[] | null, o: { bare?: string[]; normal?: string[] } = {}): Seen => {
  const file = (l: string[]) => ({ times: l.reduce((m, g) => m.set(g, (m.get(g) ?? 0) + 1), new Map<string, number>()), noShape: new Set(o.bare) })
  return { files: new Map([['A', file(a)], ...(s ? [['S', file(s)] as const] : [])]), normal: new Set(o.normal) }
}
const issue = (o: Partial<Issue> = {}, pairs = ['A|a1~S|s1', 'A|a2~S|s2']): Issue => ({ ...newIssue({ title: 'x', projectId: 'p', clash: { cause: 'c', pairs, versions: { A: 'A1', S: 'S1' } } }, 1, 'me', day(3))!, ...o })
const ALL = seen(['a1', 'a2'], ['s1', 's2'])
const ask = (i: Issue, r: ClashRun, s: Seen, o: { project?: Project; delivery?: Delivery; rounds?: Record<string, Round[]> } = {}) =>
  proposeClashes({ project: o.project ?? P, delivery: o.delivery ?? A2, run: r, issues: [i], seen: s, trails: new Map(Object.entries(o.rounds ?? {}).map(([k, l]) => [k, trailOf(l, l[l.length - 1].id)])) })
const one = (...a: Parameters<typeof ask>): IssueProposal | undefined => ask(...a).proposals[0]?.p
const round = (id: string, o: Partial<Round> = {}, changes: Array<Partial<RoundChange>> = []): Round => ({ v: 1, id, projectId: 'p', fromId: null, stream: id[0], at: '', items: [], proposals: [], model: { changes }, ...o }) as unknown as Round

describe('the pairs of an issue', () => {
  it('one model moved, or turned, as a whole and the other did not: nothing is solved, and with the two it is', () => {
    const moved = (id: string, model: object) => round(id, { model: { changes: [], ...model } } as unknown as Partial<Round>), by = { originShift: [12, 0, 0] }, turn = { byKind: { moved: 19 }, elements: { before: 20, after: 20 } }
    for (const m of [by, turn]) {
      expect(one(issue(), run(), ALL, { rounds: { A: [round('A1'), moved('A2', m)] } })).toMatchObject({ suggest: 'ask', clash: { why: { 'model-moved': 2 } } })
      // It had moved before the issue was made: that says nothing.
      expect(one(issue(), run(), ALL, { rounds: { A: [moved('A1', m), round('A2')] } })?.suggest).toBe('resolve')
    }
    const S2 = dl('S', 2, 6), both = { ...run(), sides: [side(A2), side(S2)] }
    expect(one(issue(), both, ALL, { project: proj(A1, S1, A2, S2), rounds: { A: [round('A1'), moved('A2', by)], S: [round('S1'), moved('S2', by)] } })?.suggest).toBe('resolve')
  })
  it('are read back, also the ones of an element without an id', () => {
    expect(endsOf('A|0fJ$x~S|1b_')).toEqual([{ stream: 'A', g: '0fJ$x' }, { stream: 'S', g: '1b_' }])
    expect(endsOf('|a~S|Beam 3@1.00,2.00,3.00')).toEqual([{ stream: '', g: 'a' }, { stream: 'S', g: '' }])
    expect([streamsOf(['A|a~S|b', 'A|a~M|b']), idsIn(['A|a~S|b', 'A|a~S|c', 'A|z~A|a'], 'A')]).toEqual([['A', 'M', 'S'], ['a', 'z']])
  })
})

describe('after a search', () => {
  it('all gone, with every element there: it proposes to close it', () => {
    expect(one(issue(), run(), ALL)).toMatchObject({ suggest: 'resolve', left: 0, of: 2, gone: 0, unknown: 0, now: ['a1', 'a2'], before: ['a1', 'a2'], clash: { with: { A: 'A2', S: 'S1' } } })
    expect(one(issue(), run(), ALL)!.clash).not.toHaveProperty('why')
    expect(one(issue({ status: 'in_progress' }), run(), ALL)?.suggest).toBe('resolve')
  })
  it('one of them still there: nothing to decide', () => { expect(one(issue(), run([['a2', 's2']]), ALL)).toBeUndefined() })
  it('one of them still there: it is kept in the rounds of both, so that whoever said "done" can be told', () => {
    const f = ask(issue(), run([['a2', 's2']]), ALL)
    expect(f.still).toEqual([{ at: 'A2', s: { guid: issue().guid, left: 1, of: 2, with: { A: 'A2', S: 'S1' } } }, { at: 'S1', s: expect.anything() }].map((x) => ({ ...x, s: { guid: expect.any(String), left: 1, of: 2, with: { A: 'A2', S: 'S1' } } })))
    expect(ask(issue({ status: 'resolved' }), run([['a2', 's2']]), ALL).still).toEqual([])
    const r = withClashes(round('A2', { still: [{ guid: 'old', left: 1, of: 1, with: {} }] }), [], { A: 'A2', S: 'S1' }, f.still.map((x) => x.s).slice(0, 1))
    expect(r.still).toHaveLength(1); expect(r.still![0].guid).not.toBe('old')
    // With a newer version of the other discipline it says nothing until somebody looks again.
    expect(upToDate(r, proj(A1, S1, A2, dl('S', 2, 7))).still).toEqual([]); expect(carryDecisions(r, round('A2')).still).toHaveLength(1)
    expect(withClashes(r, [], {})).not.toHaveProperty('still')
  })
  it('one that the search calls normal now still crosses: it is not told as one less', () => {
    const f = proposeClashes({ project: proj(A1, S1, A2), delivery: A2, run: run([['a2', 's2']]), issues: [issue()], seen: seen(['a1', 'a2'], ['s1', 's2'], { normal: ['A|a1~S|s1'] }), trails: new Map() })
    expect(f.still[0].s).toMatchObject({ left: 2, of: 2 }); expect(f.still[0].s).not.toHaveProperty('unsure')
    // And of one that nobody could look at, it is said.
    expect(proposeClashes({ project: proj(A1, S1, A2), delivery: A2, run: run([['a2', 's2']]), issues: [issue()], seen: seen(['a1', 'a2'], ['s1', 's2'], { bare: ['a1'] }), trails: new Map() }).still[0].s).toMatchObject({ left: 1, of: 2, unsure: 1 })
  })
  it('an element deleted is said, and is not a clash solved', () => {
    const rounds = { A: [round('A1'), round('A2', {}, [{ kind: 'removed', el: { g: 'a1', n: '', c: '' } }])] }
    expect(one(issue(), run(), seen(['a2'], ['s1', 's2']), { rounds })).toMatchObject({ suggest: 'ask', gone: 1, unknown: 0, of: 2, now: ['a2'], before: ['a1', 'a2'] })
  })
  it('an element that is not there and nobody saw deleted is for a person', () => {
    expect(one(issue(), run(), seen(['a2'], ['s1', 's2']))).toMatchObject({ suggest: 'ask', gone: 0, unknown: 1, clash: { why: { 'not-recognised': 1 } } })
  })
  it.each([
    ['its file is missing', run([], { sides: [side(A2)], notChecked: [{ side: side(S1), why: 'no-file' }] }), seen(['a1', 'a2'], null), { 'no-file': 2 }],
    ['its file could not be read', run([], { sides: [side(A2)], notChecked: [{ side: side(S1), why: 'too-big' }] }), seen(['a1', 'a2'], null), { 'too-big': 2 }],
    ['an element has no shape', run(), seen(['a1', 'a2'], ['s1', 's2'], { bare: ['a1'] }), { 'no-shape': 1 }],
    ['an id is on two elements', run(), seen(['a1', 'a1', 'a2'], ['s1', 's2']), { 'repeated-id': 1 }],
    ['the models do not meet', run([], { apart: [[0, 1]] }), ALL, { apart: 2 }],
    ['the list of clashes was cut', run([['z', 'z']], { cut: true }), ALL, { cut: 2 }],
    ['they cross and it is called normal', run(), seen(['a1', 'a2'], ['s1', 's2'], { normal: ['A|a1~S|s1'] }), { normal: 1 }],
  ])('never fixed when %s', (_, r, s, why) => { expect(one(issue(), r, s)).toMatchObject({ suggest: 'ask', left: 0, gone: 0, clash: { why } }) })
  it('never fixed when one discipline has no version any more', () => {
    expect(one(issue(), run([], { sides: [side(A2)] }), seen(['a1', 'a2'], null), { project: proj(A1, A2) })).toMatchObject({ suggest: 'ask', unknown: 2, clash: { with: { A: 'A2', S: '' }, why: { 'no-version': 2 } } })
  })
  it('never fixed when the issue has an element without an id, or more clashes than it could keep', () => {
    expect(one(issue({}, ['A|a1~S|Beam@1.00,2.00,3.00']), run(), ALL)).toMatchObject({ suggest: 'ask', unknown: 1 })
    expect(one(issue({}, Array.from({ length: MAX_PAIRS }, () => 'A|a1~S|s1')), run(), ALL)).toMatchObject({ suggest: 'ask', unknown: 0, clash: { why: { cut: 1 } } })
  })
  it('a missing file of a third discipline changes nothing', () => {
    expect(one(issue(), run([], { notChecked: [{ side: side(dl('M', 1, 1)), why: 'no-file' }] }), ALL, { project: proj(A1, S1, dl('M', 1, 1), A2) })?.suggest).toBe('resolve')
  })
  it('the same versions it was made with have nothing new to say', () => {
    const now = { project: proj(A1, S1), delivery: A1 }, r = run([], { id: 'A1', sides: [side(A1), side(S1)] })
    expect(one(issue(), r, ALL, now)).toBeUndefined()
    // Made before its versions were kept: the date says it.
    const old = issue({ clash: { cause: 'c', pairs: ['A|a1~S|s1'] } })
    expect(one(old, r, ALL, now)).toBeUndefined(); expect(one(old, run(), ALL)?.suggest).toBe('resolve')
  })
})

describe('when it comes back', () => {
  const back = run([['a1', 's1']])
  it('one resolved before this version is proposed; one resolved after, or closed, is not touched', () => {
    expect(one(patchIssue(issue(), { status: 'resolved' }, 'Ana', day(4)), back, ALL)).toMatchObject({ suggest: 'reopen', left: 1, of: 2 })
    expect(one(patchIssue(issue(), { status: 'resolved' }, 'Ana', day(6)), back, ALL)).toBeUndefined()
    for (const r of [back, run()]) expect(one(patchIssue(issue(), { status: 'closed' }, 'Ana', day(4)), r, ALL)).toBeUndefined()
    // Resolved and still gone: nothing to say.
    expect(one(patchIssue(issue(), { status: 'resolved' }, 'Ana', day(4)), run(), ALL)).toBeUndefined()
  })
})

describe('identifiers made again', () => {
  const renamed = { A: [round('A1'), round('A2', { renamed: { a1: 'b1' } })] }
  it('uses the match of the round: still there with its new id, or gone', () => {
    expect(one(issue(), run([['b1', 's1']]), seen(['b1', 'a2'], ['s1', 's2']), { rounds: renamed })).toBeUndefined()
    const f = ask(issue(), run(), seen(['b1', 'a2'], ['s1', 's2']), { rounds: renamed })
    expect(f.proposals[0].p).toMatchObject({ suggest: 'resolve', now: ['b1', 'a2'], before: ['a1', 'a2'] }); expect(f.renamed).toEqual({ a1: 'b1' })
  })
  it('without a sure match a person looks', () => { expect(one(issue(), run(), seen(['b1', 'b2'], ['s1', 's2']))).toMatchObject({ suggest: 'ask', unknown: 2 }) })
  it('follows an element through several versions, and knows the deleted ones of any of them', () => {
    const t = trailOf([round('A1', {}, [{ kind: 'moved', el: { g: 'b', was: 'a', n: '', c: '' } }]), round('A2', { renamed: { a: 'c' } }), round('A3', { gone: ['x'] })], 'A3')
    expect([t.now('a'), t.before('a'), t.now('b'), t.gone('x'), t.gone('a')]).toEqual(['c', 'c', 'b', true, false])
  })
})

describe('where it is shown', () => {
  it('in the round that asked, or in the newest of its own disciplines when it is not about that one', () => {
    const M = dl('M', 1, 6), r = run([], { id: 'M1', sides: [side(M), side(A2), side(S1)] })
    expect(ask(issue(), r, ALL, { project: proj(A1, S1, A2, M), delivery: M }).proposals[0]).toMatchObject({ at: 'A2', p: { now: ['a1', 'a2'] } })
    expect(ask(issue(), run(), ALL).proposals[0].at).toBe('A2')
  })
  const p = (guid: string, o: Partial<IssueProposal> = {}): IssueProposal => ({ guid, n: 1, title: '', assignee: '', suggest: 'resolve', left: 0, of: 1, gone: 0, unknown: 0, now: [], before: [], ...o })
  const w = { with: { A: 'A2', S: 'S1' } }, waits = { with: { S: 'S1' }, why: { 'not-searched': 1 } }, done = { what: 'kept' as const, at: '', by: 'Ana' }
  it('a search takes the place of the one before; what was decided on the same versions stays', () => {
    const r = round('A2', { proposals: [p('rule'), p('waits', { suggest: 'ask', clash: waits }), p('kept', { clash: w, done }), p('other', { clash: { with: { A: 'A1', S: 'S1' } }, done }), p('over', { clash: w, done })] })
    const n = withClashes(r, [p('kept', { clash: w }), p('other', { clash: w })], { A: 'A2', S: 'S1' })
    expect(n.proposals.map((x) => [x.guid, !!x.done])).toEqual([['kept', true], ['other', false], ['rule', false], ['over', true]]); expect(n.searched).toEqual({ A: 'A2', S: 'S1' })
    // The answer is another one: it is asked again.
    expect(withClashes(r, [p('kept', { suggest: 'ask', clash: w })], {}).proposals[0].done).toBeUndefined()
  })
  it('a newer version of either discipline leaves it out of date, and what was decided stays', () => {
    const r = round('A2', { proposals: [p('rule'), p('waits', { clash: waits }), p('said', { clash: w }), p('done', { clash: w, done })] }), left = (...d: Delivery[]): string[] => upToDate(r, proj(...d)).proposals.map((x) => x.guid)
    expect(upToDate(r, P)).toBe(r)
    // The same versions, and one of them is not where it was when they were crossed.
    expect(upToDate({ ...r, still: [{ guid: 's', left: 1, of: 2, with: w.with }] }, P, true)).toMatchObject({ proposals: [{ guid: 'rule' }, { guid: 'done' }], still: [] })
    expect(left(A1, S1, A2, dl('S', 2, 7))).toEqual(['rule', 'done']); expect(left(A1, S1, A2, dl('A', 3, 7))).toEqual(['rule', 'done']); expect(left(A1, S1, A2, dl('M', 1, 7))).toHaveLength(4)
  })
  it('a round made again keeps what the search said, and does not ask for it again', () => {
    const next = round('A2', { proposals: [p('rule'), p('i', { suggest: 'ask', clash: waits })] })
    expect(carryDecisions(round('A2', { searched: w.with, proposals: [p('said', { clash: w })] }), next)).toMatchObject({ searched: w.with, proposals: [{ guid: 'rule' }, { guid: 'said' }] })
    // Nobody had looked: it still waits. A round from before says nothing of searches.
    expect(carryDecisions(round('A2'), next).proposals.map((x) => x.guid)).toEqual(['rule', 'i']); expect(carryDecisions(round('A2'), next)).not.toHaveProperty('searched')
  })
})
describe('an issue made on an option that was chosen', () => {
  const B1 = { ...dl('A', 9, 3), id: 'B1', stream: 'A~oB' } as Delivery, now = { ...A2, from: 'B1' } as Delivery, p = { ...proj(A1, S1, B1, now), lines: [{ id: 'A~oB', at: day(3), end: { what: 'chosen', at: day(5), by: 'Ana', as: 'A2' } }] } as unknown as Project
  const made = issue({ clash: { cause: 'c', pairs: ['A~oB|a1~S|s1'], versions: { 'A~oB': 'B1', S: 'S1' } } })
  it('is followed in the version it became, and what is kept is not rewritten', () => {
    const f = ask(made, run([['a1', 's1']]), ALL, { project: p, delivery: now }); expect(f.still.map((x) => [x.at, x.s.left, x.s.with])).toContainEqual(['A2', 1, { A: 'A2', S: 'S1' }]); expect(made.clash!.pairs).toEqual(['A~oB|a1~S|s1'])
    expect(one(made, run(), ALL, { project: p, delivery: now })).toMatchObject({ suggest: 'resolve' })
  })
})
