// The list of decisions of a version, with the answer known, and how long it takes when it is big.
import { describe, expect, it } from 'vitest'
import { newIssue, patchIssue, type Issue } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import { pairsOf } from '../round-clash/pairs'
import type { ClashCause, ClashRun, RoundClash } from '../round-clash/types'
import type { Round, RoundItem } from '../round/types'
import { familyOf, printOfClash, printsOf } from './print'
import { checkedOf, lookOver, reviewOf, type ReviewInput } from './review'
import type { ClashTrend, Decision, Print, ReviewItem } from './types'
import { assign, toAssign } from '../round-send/send'
import { undecided } from './undecided'

const dl = (stream: string, v: number): Delivery => ({ id: `${stream}${v}`, stream, label: `v${v}`, at: `2026-12-0${v}T08:00:00.000Z`, fileName: `${stream}${v}.ifc`, checkKey: 'k', byRule: {}, total: 0 }) as unknown as Delivery
const P = { id: 'p', name: 'P', deliveries: [dl('A', 1), dl('S', 1), dl('S', 2), dl('S', 3)] } as unknown as Project
const NAME = 'RULE_EMPTY_NAME', TYPE = 'RULE_MISSING_TYPE'
const item = (g: string, state: RoundItem['state'] = 'new', o: Partial<RoundItem> = {}): RoundItem => ({ id: `${o.rule ?? NAME}|${g}`, state, rule: NAME, severity: 'error', el: { g, n: g, c: 'IfcBeam', storey: 'L1' }, m: 'Element has no Name', ...(state === 'unknown' ? { why: 'not-recognised' as const } : {}), ...o })
const many = (n: number, from = 0, state?: RoundItem['state'], o?: Partial<RoundItem>): RoundItem[] => Array.from({ length: n }, (_, k) => item(`g${from + k}`, state, o))
const round = (items: RoundItem[], o: Partial<Round> = {}): Round => ({ v: 1, id: 'S3', projectId: 'p', fromId: 'S2', stream: 'S', at: '', items, counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, model: { failure: null, changes: [], guidRegenerated: false }, proposals: [], quantities: null, timings: { total: 0 }, ...o }) as unknown as Round
let seq = 0
const line = (prints: Print[], o: Partial<Decision> = {}): Decision => { const n = ++seq; return { v: 1, id: `l${n}`, projectId: 'p', stream: 'S', deliveryId: 'S2', label: 'v2', at: new Date(Date.UTC(2026, 11, 10, 0, 0, n)).toISOString(), by: 'Ana', what: 'accept', why: 'As agreed', prints, ...o } }

const clash = (k: number, depth = 0.02): RoundClash => ({ a: { d: 0, g: `w${k}`, n: 'Wall', c: 'IFCWALL', s: 'L1' }, b: { d: 1, g: `b${k}`, n: 'Beam', c: 'IFCBEAM', s: 'L1' }, kind: 'hard', depth, at: [k, 0, 0], rel: [0, 0, 1] })
const run = (clashes: RoundClash[], groups: number[][] = [clashes.map((_, k) => k)], o: Partial<ClashRun> = {}): ClashRun => ({
  v: 1, id: 'S3', projectId: 'p', at: '', sides: [{ deliveryId: 'A1', stream: 'A', label: 'v1', fileName: '' }, { deliveryId: 'S3', stream: 'S', label: 'v3', fileName: '' }], clashes, total: clashes.length, notChecked: [], noShape: 0, tolerance: 0.01, ms: 1,
  causes: groups.map((g, n): ClashCause => ({ id: `c${n}`, kind: 'same-pair', clashes: g, classes: ['IFCWALL', 'IFCBEAM'], storeys: ['L1'], params: {}, show: g[0] })), ...o,
})
const trend = (now: ClashTrend['now']): ClashTrend => ({ fromId: 'S2', counts: { new: 0, same: 0, resolved: 0, gone: 0, unknown: 0 }, now, before: [] })
const look = (o: Partial<ReviewInput>): ReviewInput => ({ project: P, delivery: P.deliveries[3], round: round([]), clashes: null, trend: null, issues: [], decisions: [], today: '2026-12-24', ...o })
const brief = (l: ReviewItem[]): unknown[] => l.map((x) => [x.id, x.group, x.size])

describe('models that are not together', () => {
  const seats = (b: object) => ({ seats: [{ ok: true, say: 'fits' }, b] }) as unknown as Partial<ClashRun>, of = (b: object) => { const { items, checked } = lookOver(look({ clashes: run([clash(1), clash(2)], [[0], [1]], seats(b)) })); return [items.length, checked.clashes.out, checked.clashes.now, checked.sure] }
  it('nobody is asked about the clashes of one that is out of its place, and it is counted', () => {
    expect(of({ ok: false, say: 'turned', turn: 12 })).toEqual([0, 2, 2, false]); expect(of({ ok: false, say: 'unknown', floors: 0.12 })).toEqual([0, 2, 2, false])
  })
  it('of one that nothing is known of they are asked, and it is never sure', () => { expect(of({ ok: false, say: 'unknown' })).toEqual([2, 0, 2, false]); expect(of({ ok: true, say: 'unknown' })).toEqual([2, 0, 2, true]) })
})
describe('the rules', () => {
  it('a rule with 1,787 problems is one decision, by severity and then size', () => {
    const items = [...many(1787, 0, 'new', { rule: TYPE, severity: 'warning' }), ...many(3)]
    expect(brief(reviewOf(look({ round: round(items) })))).toEqual([[`rule:${NAME}`, 'new', 3], [`rule:${TYPE}`, 'new', 1787]])
  })
  it('accepted and the same is not here, and is counted; 50 accepted and 3 more say so', () => {
    const old = many(50, 0, 'same'), log = [line(printsOf(old), { group: { kind: 'rule', rule: NAME } })]
    const quiet = lookOver(look({ round: round(old), decisions: log }))
    expect([quiet.items, quiet.checked.problems.now, quiet.checked.problems.accepted]).toEqual([[], 50, 50])
    const [x, ...rest] = reviewOf(look({ round: round([...old, ...many(3, 50)]), decisions: log }))
    expect([x.id, x.group, x.size, x.prints.length, x.was, rest]).toEqual([`rule:${NAME}`, 'changed', 3, 3, { by: log[0], diff: { what: 'more', from: 50, to: 53, stay: 50 }, back: 0, added: 3 }, []])
  })
  it('12 accepted; 5 fixed, one deleted, two new: 12 → 8 and never 12 → 14', () => {
    const v1 = many(12), log = [line(printsOf(v1), { group: { kind: 'rule', rule: NAME } })]
    const now = [...many(5, 0, 'fixed'), ...many(1, 5, 'gone'), ...many(6, 6, 'same'), ...many(2, 12)], [x] = reviewOf(look({ round: round(now), decisions: log }))
    expect([x.size, x.was]).toEqual([2, { by: log[0], diff: { what: 'more', from: 12, to: 8, stay: 6 }, back: 0, added: 2 }])
    // Accepted in two goes: both are counted, and the last one is the one that is named.
    const two = [line(printsOf(many(8)), { group: { kind: 'rule', rule: NAME }, deliveryId: 'S1', label: 'v1' }), line(printsOf(many(4, 8)), { group: { kind: 'rule', rule: NAME } })]
    expect(reviewOf(look({ round: round(now), decisions: two }))[0].was).toEqual({ by: two[1], diff: { what: 'more', from: 12, to: 8, stay: 6 }, back: 0, added: 2, several: true })
  })
  it('accepted in one tab and given to Ana in the other: the last word is told, and the first is not told as if it held', () => {
    const v2 = many(12, 0, 'same'), group = { kind: 'rule', rule: NAME } as const, yes = line(printsOf(v2), { group, by: 'Clara' }), ana = line(printsOf(v2), { group, what: 'assign', issue: 'i9', why: undefined })
    const now = round([...v2, ...many(1, 12)]), ana9 = { ...newIssue({ title: 'x', projectId: 'p', assignee: 'Ana' }, 9, 'Clara')!, guid: 'i9' }, was = (decisions: Decision[]) => reviewOf(look({ round: now, decisions, issues: [ana9] })).map((x) => [x.group, x.size, x.was?.diff])
    expect(was([yes, ana])).toEqual([['new', 1, undefined]])
    // Only nine were given: the three that are still accepted are the ones that are told.
    expect(was([yes, { ...ana, prints: ana.prints.slice(3) }])).toEqual([['changed', 1, { what: 'more', from: 3, to: 4, stay: 3 }]])
    // The other way round, and with the assignment taken back, the acceptance holds.
    expect(was([{ ...ana, at: '2026-12-01T00:00:00.000Z' }, yes])[0][2]).toEqual({ what: 'more', from: 12, to: 13, stay: 12 })
    expect(was([yes, ana, line([], { what: 'undo', of: ana.id, why: undefined })])[0][2]).toEqual({ what: 'more', from: 12, to: 13, stay: 12 })
    // Accepted again, with other identifiers, they are not twice as many.
    const again = line(printsOf(many(12, 100)), { group, by: 'Clara' }), renamed = Object.fromEntries(many(12).map((_, k) => [`g${k}`, `g${100 + k}`]))
    expect(reviewOf(look({ round: round([...many(12, 100, 'same'), ...many(1, 12)], { renamed }), decisions: [{ ...yes, deliveryId: 'S1', label: 'v1' }, again] }))[0].was).toMatchObject({ by: again, diff: { from: 12, to: 13, stay: 12 } })
  })
  it('"none of them is there now" is only said when it is known', () => {
    const v2 = many(12), log = [line(printsOf(v2), { group: { kind: 'rule', rule: NAME } })], was = (items: RoundItem[], o: Partial<Round> = {}) => reviewOf(look({ round: round([...items, ...many(1, 50)], o), decisions: log }))[0].was?.diff
    expect(was(many(12, 0, 'fixed'))).toEqual({ what: 'more', from: 12, to: 1, stay: 0 })
    expect(was(many(12, 0, 'unknown', { old: true, why: 'not-run' }))).toMatchObject({ stay: 0, lost: 12 })
    expect(was(many(7, 0, 'fixed'), { lost: Object.fromEntries(many(5, 7).map((x) => [x.el!.g, 'not-recognised'])) } as Partial<Round>)).toMatchObject({ stay: 0, lost: 5 })
    expect(was([{ ...item('', 'unknown', { el: null, m: '', why: 'list-cut' }), count: { before: 0, after: 300 } }])).toMatchObject({ stay: 0, lost: 12 })
  })
  it('an empty field is as many as its elements: 10 accepted are not "one"', () => {
    const F = 'RULE_EMPTY_PROPERTY_VALUE', field = (ids: string[], p = 'Zona'): RoundItem => ({ id: `${F}|${p}`, state: 'same', rule: F, severity: 'warning', el: null, m: `Property "${p}" in Pset "X" has an empty or null value (${ids.length} elements).`, count: { before: ids.length, after: ids.length }, ids }) as unknown as RoundItem
    const ten = Array.from({ length: 10 }, (_, k) => `s${k}`), log = [line(printsOf([field(ten)]), { group: { kind: 'rule', rule: F } })]
    expect(reviewOf(look({ round: round([field([...ten.slice(0, 4), 'x', 'y'])]), decisions: log }))[0].was!.diff).toEqual({ what: 'more', from: 10, to: 6, stay: 4 })
    expect(reviewOf(look({ round: round([field(ten), { ...field(['z'], 'Uso'), state: 'new' }]), decisions: log }))[0].was).toMatchObject({ added: 1, diff: { from: 10, to: 11, stay: 10 } })
  })
  it('how many of them this version brings, and nothing when nobody can know', () => {
    const l = [...many(40, 0, 'same'), ...many(2, 40)], first = { model: { failure: 'first', changes: [], guidRegenerated: false }, fromId: null } as unknown as Partial<Round>
    expect(reviewOf(look({ round: round(l) })).map((x) => [x.size, x.fresh])).toEqual([[42, 2]])
    expect(reviewOf(look({ project: { ...P, deliveries: [P.deliveries[0], P.deliveries[3]] }, round: round(l, first) }))[0].fresh).toBeUndefined()
    const r = run([clash(1), clash(2)])
    expect(reviewOf(look({ clashes: r, trend: trend([{ state: 'new' }, { state: 'same', was: 0 }]) }))[0].fresh).toBe(1)
    expect(reviewOf(look({ clashes: r }))[0].fresh).toBeUndefined()
  })
  it('a change of something else in the element is not what it had before', () => {
    const change = (key: string) => ({ kind: 'properties_changed', kinds: ['properties_changed'], el: { g: 'w', n: '', c: 'IfcBeam' }, summary: { key: 'property_changed', params: { key, before: 'V-03', after: '' } } }), i = item('w', 'new', { el: { g: 'w', n: '', c: 'IfcBeam' }, changed: 'properties_changed' })
    const proof = (key: string): unknown => reviewOf(look({ round: round([i], { model: { failure: null, changes: [change(key)], guidRegenerated: false } as unknown as Round['model'] }) }))[0].proof
    expect(proof('Name')).toMatchObject({ field: 'Name', before: 'V-03', after: null })
    expect(proof('Width')).toMatchObject({ field: 'Name', before: null, unsure: true })
  })
  it('what an IDS asks for: the field, what it says and what it should say', () => {
    const ids = (o: Partial<RoundItem>): RoundItem => item('w', 'new', { rule: 'ids:Names', m: 'wrongValue', ...o }), proof = (i: RoundItem, decisions: Decision[] = []): unknown => reviewOf(look({ round: round([i]), decisions }))[0].proof
    const asks: [string, string] = ['attribute "Name"', 'matching /MU-[0-9]{3}/']
    expect(proof(ids({ v: 'Muro 7', q: asks }))).toMatchObject({ kind: 'value', field: 'Name', after: 'Muro 7', asked: 'matching /MU-[0-9]{3}/' })
    expect(proof(ids({ v: 'Muro 8', q: asks }), [line(printsOf([ids({ v: 'Muro 7', q: asks })]))])).toEqual({ kind: 'value', field: 'Name', before: 'Muro 7', after: 'Muro 8', asked: 'matching /MU-[0-9]{3}/' })
    // Checked before it was kept: the code of the reason is not a value.
    expect(proof(ids({ m: 'missingRequired', q: ['property Pset_X.Y', ''] }))).toMatchObject({ field: 'Pset_X.Y', after: null })
  })
  it('reinforcement that was left out: not everything was measured', () => {
    expect([undefined, [{ d: 1, n: 900 }]].map((steel) => { const c = checkedOf(look({ clashes: run([], [], { ...(steel ? { steel } : {}) }) })); return [c.clashes.state, c.sure] })).toEqual([['searched', true], ['partial', false]])
  })
  it('being there from before is no reason to go last: how serious it is decides', () => {
    expect(brief(reviewOf(look({ round: round([...many(118, 0, 'same', { rule: TYPE }), ...many(6, 0, 'same', { severity: 'warning' }), ...many(2, 6, 'new', { severity: 'warning' })]) })))).toEqual([[`rule:${TYPE}`, 'new', 118], [`rule:${NAME}`, 'new', 8]])
  })
  it('one accepted by itself says nothing of the others of its rule', () => {
    const [x] = reviewOf(look({ round: round([...many(1, 0, 'same'), ...many(3, 1)]), decisions: [line(printsOf(many(1)))] }))
    expect([x.group, x.size, x.was]).toEqual(['new', 3, undefined])
  })
  it('from before and nobody said anything: asked too, whatever was decided about something else', () => {
    const items = [...many(40, 0, 'same'), ...many(2, 40), ...many(5, 0, 'same', { rule: TYPE })], all = [[`rule:${NAME}`, 'new', 42], [`rule:${TYPE}`, 'new', 5]]
    expect(brief(reviewOf(look({ round: round(items) })))).toEqual(all)
    expect(brief(reviewOf(look({ round: round(items), decisions: [line(printsOf([item('other')]))] })))).toEqual(all)
  })
  it('the list does not move while it is gone through: what is decided here is marked', () => {
    const items = [...many(3), ...many(2, 0, 'new', { rule: TYPE })], before = reviewOf(look({ round: round(items) }))
    const part = [line(before[0].prints.slice(0, 2), { deliveryId: 'S3' })], whole = [line(before[0].prints, { deliveryId: 'S3' })]
    expect(reviewOf(look({ round: round(items), decisions: part })).map((x) => [x.id, !!x.done])).toEqual([[before[0].id, false], [before[1].id, false]])
    const after = reviewOf(look({ round: round(items), decisions: whole }))
    expect([brief(after), after[0].done, after[1].done]).toEqual([brief(before), { what: 'accept', at: whole[0].at, by: 'Ana', decision: whole[0].id }, undefined])
    // Taken back, it is to be decided again.
    const undo = line([], { what: 'undo', of: whole[0].id, why: undefined, deliveryId: 'S3' })
    expect(reviewOf(look({ round: round(items), decisions: [...whole, undo] }))[0].done).toBeUndefined()
  })
  it('put off until this version: it comes first', () => {
    const items = [...many(2, 0, 'same', { severity: 'info' }), ...many(9, 0, 'new', { rule: TYPE })]
    expect(brief(reviewOf(look({ round: round(items), decisions: [line(printsOf(items.slice(0, 2)), { what: 'later', why: undefined })] })))).toEqual([[`rule:${NAME}`, 'back', 2], [`rule:${TYPE}`, 'new', 9]])
  })
  it('somebody has it: not here. An issue made in this very version marks it', () => {
    const issue = (d: string): Issue => newIssue({ title: 'x', projectId: 'p', elements: many(2).map((x) => ({ g: x.el!.g })), origin: { deliveryId: d, label: '', rule: NAME, checkKey: 'k', stream: 'S' } }, 1, 'Ana', '2026-12-05T00:00:00.000Z')!
    expect(reviewOf(look({ round: round(many(2)), issues: [issue('S2')] }))).toEqual([])
    expect(reviewOf(look({ round: round(many(2)), issues: [issue('S3')] }))[0].done).toMatchObject({ what: 'assign' })
    expect(reviewOf(look({ round: round(many(3)), issues: [issue('S2')] }))[0].prints).toHaveLength(1)
    // Marked as done before this version came, it is asked again; after, it is seen as done, and only the rest is asked.
    const shut = (at: string, n = 2) => reviewOf(look({ round: round(many(n)), issues: [patchIssue(issue('S2'), { status: 'closed' }, 'x', at)!] })).map((x) => [x.size, x.done?.what])
    expect([shut('2026-12-02T12:00:00.000Z'), shut('2026-12-06T00:00:00.000Z'), shut('2026-12-06T00:00:00.000Z', 3)]).toEqual([[[2, undefined]], [[2, 'close']], [[1, undefined]]])
  })
  it('what could not be told goes last, and never looks like an empty list', () => {
    const items = [...many(2, 0, 'unknown', { old: true, why: 'not-run' }), ...many(1, 9, 'new', { rule: TYPE }), { ...item('', 'unknown', { rule: 'RULE_X', el: null, m: '', why: 'list-cut' }), count: { before: 0, after: 300 } }]
    const { items: l, checked } = lookOver(look({ round: round(items) }))
    expect(brief(l)).toEqual([[`rule:${TYPE}`, 'new', 1], ['rule:RULE_X', 'unknown', 300], [`rule:${NAME}`, 'unknown', 2]])
    expect([l[2].proof, l[2].actions]).toEqual([{ kind: 'unknown', why: 'not-run' }, ['later']])
    expect(checked).toMatchObject({ problems: { unseen: 300, unknown: 2 }, sure: false })
  })
  it('nothing to decide is one thing, and not having looked is another', () => {
    const ok = checkedOf(look({ clashes: run([]), trend: trend([]) }))
    expect([ok.sure, ok.clashes.state]).toEqual([true, 'searched'])
    expect(checkedOf(look({}))).toMatchObject({ sure: false, clashes: { state: 'not-searched' } })
    const side = { deliveryId: 'M1', stream: 'M', label: 'v1', fileName: '' }
    expect(checkedOf(look({ clashes: run([], [], { notChecked: [{ side, why: 'no-file' }] }), trend: trend([]) }))).toMatchObject({ sure: false, clashes: { state: 'partial' } })
    const stale = lookOver(look({ round: round(many(3), { fromId: 'S1' }) }))
    expect([stale.items, stale.checked.problems.state, stale.checked.sure]).toEqual([[], 'stale', false])
  })
  it('the proof of a value says the value, and does not invent the one of before', () => {
    const m = (v: string): string => `IfcBuildingStorey shares elevation ${v} m`, was = item('g', 'same', { m: m('3.20') })
    expect(reviewOf(look({ round: round([{ ...was, m: m('3.45') }]), decisions: [line(printsOf([was]))] }))[0].proof).toMatchObject({ kind: 'value', before: '3.20', after: '3.45' })
    expect(reviewOf(look({ round: round(many(1)) }))[0].proof).toEqual({ kind: 'value', field: 'Name', before: null, after: null, unsure: true })
  })
})

describe('the clashes', () => {
  const fifty = Array.from({ length: 50 }, (_, k) => clash(k)), r50 = run(fifty)
  const accepted = [line(fifty.map((_, k) => printOfClash(r50, k)), { group: { kind: 'cause', family: familyOf(r50.causes[0], r50), cause: 'same-pair' } })]
  it('50 accepted and 3 more in the same cause: only the 3', () => {
    const now = run([...fifty, clash(50), clash(51), clash(52)]), [x, ...rest] = reviewOf(look({ clashes: now, trend: trend(now.clashes.map((_, k) => (k < 50 ? { state: 'same', was: k } : { state: 'new' }))), decisions: accepted }))
    expect([x.id, x.group, x.size, x.was, rest]).toEqual(['cause:c0', 'changed', 3, { by: accepted[0], diff: { what: 'more', from: 50, to: 53, stay: 50 }, back: 0, added: 3 }, []])
    expect(x.els.slice(0, 2).map((e) => e.g)).toEqual(['w50', 'b50'])
  })
  it('2 cm to 9 cm: one comes back, with the two measures', () => {
    const now = run([...fifty.slice(1), clash(0, 0.09)]), l = lookOver(look({ clashes: now, trend: trend(now.clashes.map((_, k) => ({ state: 'same', was: k }))), decisions: accepted }))
    expect(l.items).toHaveLength(1)
    expect(l.items[0]).toMatchObject({ group: 'changed', size: 1, was: { back: 1, added: 0, diff: { what: 'deeper', from: 0.02, to: 0.09 } }, proof: { kind: 'clash', clash: 49 } })
    expect(l.checked.clashes).toMatchObject({ now: 50, accepted: 49 })
  })
  it('a cause of the same family, when all the accepted ones are solved, is still more of the same', () => {
    const now = run([clash(60)]), [x] = reviewOf(look({ clashes: now, trend: trend([{ state: 'new' }]), decisions: accepted }))
    expect(x.was).toMatchObject({ back: 0, added: 1, diff: { from: 50, to: 1, stay: 0 } })
  })
  it('accepted ones that were given to somebody later, or that this search could not see, are not told as gone', () => {
    const now = run([clash(60)]), was = (o: Partial<ReviewInput>) => reviewOf(look({ clashes: now, trend: trend([{ state: 'new' }]), decisions: accepted, ...o }))[0].was?.diff
    expect(was({ decisions: [...accepted, { ...line(accepted[0].prints), what: 'assign', issue: 'i1', group: accepted[0].group }] })).toBeUndefined()
    expect(was({ trend: { ...trend([{ state: 'new' }]), untold: Array.from({ length: 8 }, (_, i) => `A|w${i}~S|b${i}`) } })).toMatchObject({ from: 50, stay: 0, lost: 8 })
    expect(was({ clashes: { ...now, cut: true } })).toMatchObject({ lost: 50 })
  })
  it('the first search is all new, and one from before that nobody decided about has its place by its depth', () => {
    const two = run([clash(1), clash(2)], [[0], [1]]), t = trend([{ state: 'same', was: 0 }, { state: 'new' }])
    expect(reviewOf(look({ clashes: two, trend: { ...t, fromId: null } })).map((x) => x.group)).toEqual(['new', 'new'])
    expect(reviewOf(look({ clashes: two, trend: t, decisions: accepted.map((d) => ({ ...d, prints: d.prints.slice(9) })) })).map((x) => x.cause)).toEqual([1, 0])
    const beam = run([clash(1, 0.3), clash(2, 0.02)], [[0], [1]])
    expect(reviewOf(look({ clashes: beam, trend: t, round: round(many(383, 0, 'new', { rule: 'RULE_DUPLICATE_NAME', severity: 'warning' })) })).map((x) => x.id)).toEqual(['cause:c0', 'cause:c1', 'rule:RULE_DUPLICATE_NAME'])
  })
  it('the deepest first, and not the group with the most: two that cross by 14 cm before ten that touch by 1', () => {
    const deep = run([...Array.from({ length: 10 }, (_, k) => clash(k + 1, 0.01)), clash(20, 0.14), clash(21, 0.12)], [Array.from({ length: 10 }, (_, k) => k), [10, 11]])
    expect(reviewOf(look({ clashes: deep, trend: trend(deep.clashes.map(() => ({ state: 'new' }))) })).map((x) => x.size)).toEqual([2, 10])
  })
  it('what somebody decided about others, in this discipline or in another, hides none: what nobody was asked is asked', () => {
    const two = run([clash(1), clash(2)], [[0, 1]]), t = trend([{ state: 'same', was: 0 }, { state: 'new' }]), other = (o: Partial<Decision>) => accepted.map((d) => ({ ...d, prints: d.prints.slice(9), ...o }))
    for (const o of [{ stream: 'A', deliveryId: 'A1' }, {}]) {
      const [x] = reviewOf(look({ clashes: two, trend: t, decisions: other(o) }))
      expect([x.size, x.old, x.fresh, x.settled]).toEqual([2, 1, 1, undefined])
    }
  })
  it('two of three were given to somebody from another list of this version: only the third is asked', () => {
    const now = run([clash(1), clash(2), clash(3)]), t = trend(now.clashes.map(() => ({ state: 'new' }))), given = (n: number): Issue => ({ ...newIssue({ title: 'x', projectId: 'p', assignee: 'Paco', clash: { cause: 'af', pairs: pairsOf(now, { ...now.causes[0], clashes: [0, 1, 2].slice(0, n) }), versions: { A: 'A1', S: 'S3' } } }, 1, 'Ana', '2026-12-24T09:00:00.000Z')! })
    const of = (n: number) => reviewOf(look({ clashes: now, trend: t, issues: [given(n)] })).map((x) => [x.size, x.settled, x.done?.what])
    expect([of(2), of(3)]).toEqual([[[1, 2, undefined]], [[3, undefined, 'assign']]])
    // The deepest of the ones asked about, and not of the one that Paco has already.
    const deep = run([clash(1, 0.108), clash(2, 0.098), clash(3, 0.078)]); expect(reviewOf(look({ clashes: deep, trend: t, issues: [given(1)] })).map((x) => [x.size, x.most])).toEqual([[2, 0.098]])
  })
  it('put off in one discipline: it comes back there, and not in the other one too, unless it changed', () => {
    const p = { ...P, deliveries: [dl('A', 1), dl('S', 1), dl('S', 2), dl('A', 2), dl('S', 3)] } as unknown as Project, now = run([clash(1)]), t = trend([{ state: 'same', was: 0 }]), off = [line([printOfClash(now, 0)], { what: 'later', why: undefined, stream: 'A', deliveryId: 'A1', label: 'v1' })]
    const seen = (id: string, r: ClashRun = now): unknown => { const d = p.deliveries.find((x) => x.id === id)!; return brief(reviewOf(look({ project: p, delivery: d, round: round([], { id, stream: d.stream }), clashes: r, trend: t, decisions: off }))) }
    expect([seen('A2'), seen('S3')]).toEqual([[['cause:c0', 'back', 1]], []])
    expect(seen('S3', run([clash(1, 0.09)]))).toEqual([['cause:c0', 'back', 1]])
    // Nobody would ask about it there any more.
    const alone = { ...p, deliveries: p.deliveries.filter((x) => x.stream !== 'A') } as Project
    expect(brief(reviewOf(look({ project: alone, delivery: alone.deliveries[2], clashes: now, trend: t, decisions: off })))).toEqual([['cause:c0', 'back', 1]])
  })
  it('what somebody settled and still counts is told, whatever version it was said in', () => {
    const now = run([clash(1), clash(2), clash(3)], [[0], [1], [2]]), was = line([printOfClash(now, 0)], { deliveryId: 'S2' }), here = line([printOfClash(now, 1)], { what: 'later', why: undefined, deliveryId: 'S3', label: 'v3' }), gone = line([{ ...printOfClash(now, 0), a: { s: 'A', g: 'zz', n: '', c: '' } }])
    const { held, items } = lookOver(look({ clashes: now, trend: trend([0, 1, 2].map((was) => ({ state: 'same', was }))), decisions: [was, here, gone] }))
    expect(held.map((h) => [h.what, h.line?.id, h.clashes])).toEqual([['accept', was.id, [0]], ['later', here.id, [1]]])
    expect(items.map((x) => [x.id, x.done?.what])).toEqual([['cause:c1', 'later'], ['cause:c2', undefined]])
  })
  it('each thing that can be done has its place, and what changes is the one that is proposed', () => {
    const all = lookOver(look({ clashes: run([clash(1)]), trend: trend([{ state: 'new' }]), round: round([...many(2), ...many(1, 9, 'new', { rule: TYPE, severity: 'info' })]) })).items
    expect(new Set(all.map((x) => x.actions.join()))).toEqual(new Set(['assign,accept,later']))
    expect(all.map((x) => x.propose)).toEqual(['assign', 'assign', 'accept'])
  })
  it('its issue was marked as done and the clash is there: it is asked, and it says who marked it', () => {
    const r = run([clash(1), clash(2)]), made = newIssue({ title: 'x', projectId: 'p', assignee: 'Ana', clash: { cause: 'c', pairs: pairsOf(r, r.causes[0]).slice(0, 1), versions: { S: 'S3' } } as never }, 3, 'Marta'), shut = patchIssue(made!, { status: 'closed' }, 'Ana', '2026-12-02T10:00:00.000Z')
    const [x] = reviewOf(look({ clashes: r, issues: [shut] })); expect([x.size, x.shut]).toEqual([2, { guid: made!.guid, n: 3, by: 'Ana' }])
    expect(reviewOf(look({ clashes: r, issues: [] }))[0].shut).toBeUndefined()
  })
  it('marked as done after the file came: finishing something never leaves more to decide, and the next version asks again', () => {
    const r = run([clash(1), clash(2)], [[0], [1]]), made = newIssue({ title: 'x', projectId: 'p', assignee: 'Ana', clash: { cause: 'c', pairs: pairsOf(r, r.causes[0]), versions: { S: 'S3' } } as never }, 3, 'Marta', '2026-12-04T00:00:00.000Z')!, shut = patchIssue(made, { status: 'closed' }, 'Ana', '2026-12-05T00:00:00.000Z')!
    const of = (issues: Issue[], o: Partial<ReviewInput> = {}) => { const { items, checked, held } = lookOver(look({ clashes: r, issues, ...o })); return [items.map((x) => [x.id, x.done?.what, x.shut?.n]), checked.clashes.assigned, checked.clashes.told ?? 0, held.length] }
    expect(of([made])).toEqual([[['cause:c0', 'assign', undefined], ['cause:c1', undefined, undefined]], 1, 0, 1])
    expect(of([shut])).toEqual([[['cause:c0', 'close', undefined], ['cause:c1', undefined, undefined]], 0, 1, 0])
    // Another file, and it is still there: it is asked, with who marked it.
    const v4 = { ...dl('S', 4), at: '2026-12-06T00:00:00.000Z' }
    expect(of([shut], { project: { ...P, deliveries: [...P.deliveries, v4] } as Project, delivery: v4, round: round([], { id: 'S4', fromId: 'S3' }) })[0]).toEqual([['cause:c0', undefined, 3], ['cause:c1', undefined, undefined]])
    // The same with what is missing in the file.
    const bad = { ...newIssue({ title: 'y', projectId: 'p', assignee: 'Ana' }, 4, 'Marta', '2026-12-04T00:00:00.000Z')!, origin: { deliveryId: 'S3', checkKey: 'k', rule: NAME, stream: 'S' }, elements: [{ g: 'g0', n: 'g0', c: 'IfcBeam' }] } as unknown as Issue, data = (l: Issue[]) => reviewOf(look({ round: round(many(1)), issues: l })).map((x) => [x.done?.what, x.done?.by])
    expect([data([bad]), data([patchIssue(bad, { status: 'closed' }, 'Ana', '2026-12-05T00:00:00.000Z')!])]).toEqual([[['assign', 'Marta']], [['close', 'Ana']]])
  })
  it('one that is in an issue is not asked about', () => {
    const issue = newIssue({ title: 'x', projectId: 'p', clash: { cause: 'c', pairs: ['A|w1~S|b1'], versions: { A: 'A1', S: 'S2' } } }, 1, 'Ana', '2026-12-02T00:00:00.000Z')!
    expect(reviewOf(look({ clashes: run([clash(1)]), trend: trend([{ state: 'same', was: 0 }]), issues: [issue] }))).toEqual([])
  })
})

it('20,000 problems and 5,000 decisions: under half a second, and twice as many take about twice', () => {
  // The work of the processor, and not the clock: with the computer busy the clock counts the others too.
  const time = (n: number, lines: number): number => {
    const items = Array.from({ length: n }, (_, k) => item(`g${k}`, k % 3 ? 'same' : 'new', { rule: `RULE_${k % 40}` })), prints = printsOf(items)
    const log = Array.from({ length: lines }, (_, k) => line([prints[(k * 7) % n]], { why: `Because ${k}` }))
    let best = Infinity
    for (let i = 0; i < 5; i++) { const l = [...log], t = process.cpuUsage(); const r = lookOver(look({ round: round(items), decisions: l })); best = Math.min(best, process.cpuUsage(t).user / 1000); expect(r.checked.problems.accepted).toBe(lines) }
    return best
  }
  time(2000, 500)
  const small = time(20_000, 5000), big = time(40_000, 10_000)
  console.info(`reviewOf: ${small.toFixed(0)} ms with 20,000 and 5,000; ${big.toFixed(0)} ms with 40,000 and 10,000`)
  // About 150 ms with the computer calm (25 Dec 2026; 70 ms before each line said what it still accepts). The room left is for a busy one.
  expect(small).toBeLessThan(500)
  expect(big).toBeLessThan(small * 4)
})

it('an issue whose element was deleted says since when: in this version, before it, or in the other discipline', () => {
  const pair = ['A|w1~S|b1'], x = newIssue({ title: 'x', projectId: 'p', clash: { cause: 'c', pairs: pair, versions: { A: 'A1', S: 'S1' } } }, 1, 'Ana', '2026-12-02T00:00:00.000Z')!
  const at = (now: string[], removed: string[] = [], gone = 1, of = 1): unknown => {
    const q = { guid: x.guid, n: 1, title: 'x', assignee: '', suggest: 'ask', left: 0, of, gone, unknown: 0, now, before: ['b1'], clash: { with: { A: 'A1', S: 'S3' } } }
    const [i] = reviewOf(look({ issues: [x], round: round([], { proposals: [q], model: { failure: null, guidRegenerated: false, changes: removed.map((g) => ({ kind: 'removed', kinds: ['removed'], el: { g, n: '', c: '' }, summary: { key: '', params: {} } })) } } as unknown as Partial<Round>) }))
    return [i.group, i.gone, i.size, (i.proof as { where?: string }).where]
  }
  expect([at([], ['b1']), at([]), at(['b1'])]).toEqual([['unknown', 1, 1, 'here'], ['unknown', 1, 1, 'earlier'], ['unknown', 1, 1, 'other']])
})

describe('handing out what is left', () => {
  const log = [line(printsOf(many(10)), { group: { kind: 'rule', rule: NAME } })], items = [...many(13), ...many(2, 0, 'new', { rule: TYPE })], open = undecided({ project: P, delivery: P.deliveries[3], round: round(items), issues: [], decisions: log, today: '2026-12-24' })
  const lines = (r: Round): unknown[] => toAssign({ project: P, round: r, issues: [] }).map((x) => [x.rule, x.items.length])
  it('what was accepted is not offered as an issue; what came after it is', () => {
    expect(lines(round(items))).toEqual([[NAME, 13], [TYPE, 2]])
    expect([lines(open.round), open.settled]).toEqual([[[NAME, 3], [TYPE, 2]], 10])
  })
  it('the issue that is made has only the three that nobody accepted', () => {
    const findings = items.map((x) => ({ r: x.rule, s: 'error' as const, g: x.el!.g, c: 'IfcBeam', n: x.el!.n, m: x.m })), of = (settled?: typeof open.has): string[] => assign({ project: P, delivery: P.deliveries[3], findings, round: open.round, issues: [], rule: NAME, who: 'Marta', title: 't', ...(settled ? { settled } : {}) }).elements!.map((e) => e.g)
    expect([of(open.has), of().length]).toEqual([['g10', 'g11', 'g12'], 13])
  })
  it('with no decision the round is the same one', () => { const r = round(items); expect(undecided({ project: P, delivery: P.deliveries[3], round: r, issues: [], decisions: [], today: '2026-12-24' }).round).toBe(r) })
})
