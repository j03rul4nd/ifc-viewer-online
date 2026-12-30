// What was accepted, and whether it is still that. Every answer is known beforehand.
import { describe, expect, it } from 'vitest'
import type { ClashCause, ClashElement, ClashRun, RoundClash } from '../round-clash/types'
import type { RoundItem } from '../round/types'
import { liveOf, partsOf, readDecision } from './line'
import { familyOf, printOf, printOfClash, printsOf, sentence, standing, standings, storyOf, type Ctx } from './print'
import type { ClashPrint, Decision, Print, ProblemPrint } from './types'

let seq = 0
const at = (n: number): string => `2026-12-24T10:${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}.000Z`
const line = (prints: Print[], o: Partial<Decision> = {}): Decision => { const n = ++seq; return { v: 1, id: `l${String(n).padStart(4, '0')}`, projectId: 'p', stream: 'S', deliveryId: 'd1', label: 'v1', at: at(n), by: 'Ana', what: 'accept', why: 'It is like that on site', prints, ...o } }
const undo = (of: Decision, o: Partial<Decision> = {}): Decision => line([], { what: 'undo', of: of.id, why: undefined, ...o })
/** Seen from v3 (d3), of S, with these new ids. */
const ctx = (names: Record<string, string | null> = {}, o: Partial<Ctx> = {}): Ctx => ({ rename: (g) => (g in names ? names[g] : g), today: '2026-12-24', deliveryId: 'd3', stream: 'S', after: (id) => id === 'd1' || id === 'd2', ...o })
const item = (g: string | null, m = 'Element has no Name', o: Partial<RoundItem> = {}): RoundItem => ({ id: `RULE_EMPTY_NAME|${g}`, state: 'same', rule: 'RULE_EMPTY_NAME', severity: 'error', el: g === null ? null : { g, n: 'Beam', c: 'IfcBeam' }, m, ...o })
const problem = (g: string | null, m?: string, o?: Partial<RoundItem>): ProblemPrint => printOf(item(g, m, o))

const end = (d: number, g: string, o: Partial<ClashElement> = {}): ClashElement => ({ d, g, n: g || 'loose', c: d ? 'IFCBEAM' : 'IFCWALL', ...o })
const clash = (a: string, b: string, o: Partial<RoundClash> = {}): RoundClash => ({ a: end(0, a), b: end(1, b), kind: 'hard', depth: 0.02, at: [0, 0, 0], rel: [1, 2, 3], ...o })
const run = (clashes: RoundClash[], streams = ['A', 'S']): ClashRun => ({ sides: streams.map((s, i) => ({ deliveryId: `${s}${i}`, stream: s, label: 'v1', fileName: s })), clashes }) as unknown as ClashRun
const one = (c: RoundClash, streams?: string[]): ClashPrint => printOfClash(run([c], streams), 0)

describe('a clash', () => {
  const was = one(clash('a', 'b')), log = [line([was])]
  const now = (o: Partial<RoundClash>, c = ctx()): ReturnType<typeof standing> => standing(one(clash('a', 'b', o)), log, c)
  it('stays accepted up to 1 cm deeper and 5 cm further, and when it is less deep', () => {
    for (const o of [{}, { depth: 0.03 }, { depth: 0.001 }, { rel: [1, 2, 3.05] as [number, number, number] }]) expect(now(o)).toEqual({ state: 'accepted', by: log[0] })
  })
  it('2 cm to 9 cm comes back, and says both', () => { expect(now({ depth: 0.09 })).toEqual({ state: 'changed', by: log[0], diff: { what: 'deeper', from: 0.02, to: 0.09 } }) })
  it('ten versions of 4 mm are measured from what was accepted', () => {
    const states = Array.from({ length: 10 }, (_, k) => now({ depth: 0.02 + 0.004 * (k + 1) }).state)
    expect(states).toEqual(['accepted', 'accepted', ...Array(8).fill('changed')])
  })
  it('one of the two moved: how far. The whole building moved: nothing', () => {
    expect(now({ rel: [1.03, 2.04, 3.2] })).toMatchObject({ state: 'changed', diff: { what: 'moved', by: 0.206 } })
    expect(now({ at: [5000, 200, 0] }).state).toBe('accepted')
  })
  it('as deep and in its place, and the beam is three times taller: it comes back with both sizes', () => {
    const l = [line([one(clash('a', 'b', { size: [0.4, 0.4, 0.3] }))])], is = (o: Partial<RoundClash>): ReturnType<typeof standing> => standing(one(clash('a', 'b', o)), l, ctx())
    expect(is({ size: [1.2, 0.4, 0.3] })).toMatchObject({ state: 'changed', diff: { what: 'bigger', from: 0.4, to: 1.2 } })
    for (const o of [{ size: [0.44, 0.4, 0.3] }, { size: [0.3, 0.3, 0.3] }, {}] as Array<Partial<RoundClash>>) expect(is(o).state).toBe('accepted')
    // One that was accepted before the size was kept says nothing about it.
    expect(now({ size: [9, 9, 9] }).state).toBe('accepted')
  })
  it('empty data: the ones that were accepted, one by one, and not how many', () => {
    const E = 'RULE_EMPTY_PROPERTY_VALUE', f = (ids: string[] | undefined, n = ids?.length ?? 0): ProblemPrint => printOf({ id: 'x', state: 'same', rule: E, severity: 'info', el: null, m: `Property "Fire" in Pset "P" has an empty or null value (${n} elements).`, count: { before: n, after: n }, ...(ids ? { ids } : {}) })
    const l = [line([f(['a', 'b', 'c'])])]
    expect(standing(f(['a', 'c']), l, ctx()).state).toBe('accepted')
    expect(standing(f(['x', 'y']), l, ctx()).state).toBe('open')
    expect(standing(f(['a', 'x', 'y']), l, ctx())).toMatchObject({ state: 'changed', diff: { what: 'more', from: 3, to: 3, stay: 1 } })
    expect(standing(f(['new-a', 'c']), l, ctx({ a: 'new-a' })).state).toBe('accepted')
    // Two people, a part each.
    expect(standing(f(['a', 'x']), [...l, line([f(['x'])])], ctx()).state).toBe('accepted')
    // Now nobody knows which they are; and what was accepted by its number is still judged by it.
    expect(standing(f(undefined, 2), l, ctx())).toMatchObject({ state: 'open', why: 'no-snapshot' })
    expect(standing(f(['a', 'b']), [line([f(undefined, 2)])], ctx()).state).toBe('accepted')
  })
  const all = (rels: Array<[number, number, number]>): ClashPrint[] => rels.map((rel, k) => one(clash(`a${k}`, `b${k}`, { rel })))
  it('the whole building turned: nothing changed inside it, so what was accepted holds, and it says that it turned', () => {
    const rels: Array<[number, number, number]> = [[2, 0, 0.1], [0, 3, 0], [-1, 1, 1], [0, 0, 1]], l = [line(all(rels))]
    const turned = standings(all(rels.map(([x, y, z]) => [-y, x, z])), l, ctx())
    expect(turned.map((s) => [s.state, s.turned])).toEqual([['accepted', 90], ['accepted', 90], ['accepted', 90], ['accepted', undefined]])
    // One of them moved as well: that one comes back.
    const four: Array<[number, number, number]> = [...Array.from({ length: 10 }, (_, k): [number, number, number] => [Math.cos(k), Math.sin(k), 0]), [2, 0, 0]]
    const some = standings(all(four.map(([x, y, z], k) => (k === 10 ? [-y, x + 0.3, z] : [-y, x, z]))), [line(all(four))], ctx())
    expect(some.map((s) => s.state)).toEqual([...Array(10).fill('accepted'), 'changed'])
    // Nor by moving it: where one is from the other is the same.
    expect(standings(all(rels), l, ctx()).every((s) => s.state === 'accepted')).toBe(true)
  })
  it('it is not said to have turned when it slid, when only some did, or when there are two', () => {
    const says = (was: Array<[number, number, number]>, is: Array<[number, number, number]>): unknown[] => standings(all(is), [line(all(was))], ctx()).map((s) => [s.state, s.turned !== undefined])
    const row = Array.from({ length: 6 }, (): [number, number, number] => [2, 0, 0])
    expect(says(row, row.map(() => [1.99, 0.2, 0]))).toEqual(row.map(() => ['changed', false]))
    const cross: Array<[number, number, number]> = [[2, 0, 0], [0, 2, 0], [-2, 0, 0], [0, -2, 0], [2, 2, 0]]
    expect(says(cross, cross.map(([x, y, z], k) => (k < 3 ? [-y, x, z] : [x, y, z]))).map((x) => (x as unknown[])[1])).toEqual(cross.map(() => false))
    expect(says(cross.slice(0, 2), [[0, 2, 0], [-2, 0, 0]])).toEqual([['changed', false], ['changed', false]])
  })
  it('without a measure, now or then, nobody can say it did not get worse', () => {
    expect(now({ depth: undefined })).toMatchObject({ state: 'changed', diff: { what: 'not-measured' } })
    expect(now({ rel: undefined })).toMatchObject({ diff: { what: 'not-measured' } })
    const bare = [line([one(clash('a', 'b', { depth: undefined }))])]
    for (const depth of [0.01, undefined]) expect(standing(one(clash('a', 'b', { depth })), bare, ctx()).diff).toEqual({ what: 'not-measured' })
    // In the search it was accepted in, it is that one.
    expect(standing(one(clash('a', 'b', { depth: undefined })), bare, ctx({}, { deliveryId: 'd1' })).state).toBe('accepted')
    // Copies never have a depth.
    const copy = one(clash('a', 'b', { kind: 'duplicate', depth: undefined, a: end(1, 'a') }))
    expect(standing(copy, [line([copy])], ctx()).state).toBe('accepted')
  })
  it('the disciplines in another order, and an option in the place of the current one, are the same pair', () => {
    const back: RoundClash = { ...clash('b', 'a'), rel: [-1, -2, -3] }
    expect(printOfClash(run([back], ['S', 'A']), 0)).toMatchObject({ a: { s: 'A', g: 'a' }, b: { s: 'S', g: 'b' }, rel: [1, 2, 3] })
    expect(standing(one(back, ['S', 'A']), log, ctx()).state).toBe('accepted')
    expect(one(clash('a', 'b'), ['A', 'S~oB']).b.s).toBe('S')
  })
  it('follows new ids of both, also when they change which of the two goes first', () => {
    expect(standing(one(clash('a9', 'b9')), log, ctx({ a: 'a9', b: 'b9' })).state).toBe('accepted')
    expect(standing(one(clash('a9', 'b')), log, ctx()).state).toBe('open')
    const same = { ...clash('a', 'b'), a: end(1, 'a') }, turned = { ...clash('a1', 'z9', { rel: [-1, -2, -3] }), a: end(1, 'a1') }
    expect(standing(one(turned), [line([one(same)])], ctx({ a: 'z9', b: 'a1' })).state).toBe('accepted')
  })
  it('a way that was lost is not accepted, and says why', () => {
    const c = ctx({ a: null }, { why: (g) => (g === 'a' ? 'no-snapshot' : null) }), x = one({ ...clash('a9', 'b'), a: end(0, 'a9', { n: 'a' }) })
    expect(standing(x, log, c)).toEqual({ state: 'open', why: 'no-snapshot' })
    // Something else has no doubt.
    expect(standing(one(clash('x', 'y')), log, c)).toEqual({ state: 'open' })
  })
  it('without a GlobalId it is only known in the search it was seen in', () => {
    const p = one(clash('', 'b')), l = [line([p])]
    expect(standing(p, l, ctx({}, { deliveryId: 'd1' })).state).toBe('accepted')
    expect(standing(p, l, ctx())).toEqual({ state: 'open', why: 'not-recognised' })
  })
  it('one accepted while looking at another discipline holds in this one', () => {
    expect(standing(was, [line([was], { stream: 'A', deliveryId: 'a1' })], ctx({}, { after: () => false })).state).toBe('accepted')
  })
})

describe('a problem', () => {
  it('the same sentence is the same, whatever the STEP numbers', () => {
    const log = [line([problem('g', 'IfcWall "W #7" (#12) clashes with IfcBeam "B" (#90)')])]
    expect(standing(problem('g', 'IfcWall "W #7" (#4512) clashes with IfcBeam "B" (#3)'), log, ctx()).state).toBe('accepted')
    expect(standing(problem('g', 'IfcWall "W #8" (#4512) clashes with IfcBeam "B" (#3)'), log, ctx()).state).toBe('changed')
  })
  it('another value comes back, with the two', () => {
    const log = [line([problem('g', 'IfcBuildingStorey shares elevation 3.20 m with another storey')])]
    expect(standing(problem('g', 'IfcBuildingStorey shares elevation 3.45 m with another storey'), log, ctx())).toMatchObject({ state: 'changed', diff: { what: 'value', from: '3.20', to: '3.45' } })
  })
  it('the share of proxies of the whole model is not about this one', () => {
    expect(sentence('RULE_PROXY_OVERUSE', 'Proxy (12% of model)')).toBe(sentence('RULE_PROXY_OVERUSE', 'Proxy (13% of model)'))
  })
  it('new ids version by version; not recognised, not accepted, and why', () => {
    const log = [line([problem('g1')])]
    expect(standing(problem('g3'), log, ctx({ g1: 'g3' })).state).toBe('accepted')
    expect(standing(problem('g3'), log, ctx({ g1: null }))).toEqual({ state: 'open', why: 'not-recognised' })
    // Deleted for certain: there is no doubt that the new one is another.
    expect(standing(problem('g3'), log, ctx({ g1: null }, { why: () => null }))).toEqual({ state: 'open' })
  })
  it('one property set more on the same element is another problem, and never "the accepted one changed"', () => {
    const set = (n: string): ProblemPrint => ({ ...problem('g', `Missing required property set "${n}"`), rule: 'RULE_MISSING_PROPERTY_SET', key: 'RULE_MISSING_PROPERTY_SET|g' }), log = [line([set('Pset_A')])]
    expect(standings([set('Pset_A'), set('Pset_B')], log, ctx()).map((s) => s.state)).toEqual(['accepted', 'open'])
    const two = [problem('g', 'Says one thing'), problem('g', 'And quite another')]
    expect(standings(two, [line([two[0]])], ctx()).map((s) => s.state)).toEqual(['accepted', 'open'])
  })
  it('two clashes of the check on one element are two: by the other element, which has no name', () => {
    const pair = (h: string): ProblemPrint => printOf({ ...item('g', 'IfcWall "" (#1) clashes with IfcBeam "" (#2)'), rule: 'RULE_ELEMENT_CLASH', id: `RULE_ELEMENT_CLASH|g~${h}` }), log = [line([pair('h1')])]
    expect([standing(pair('h1'), log, ctx()).state, standing(pair('h2'), log, ctx()).state, standing(pair('h9'), log, ctx({ h1: 'h9' })).state]).toEqual(['accepted', 'open', 'accepted'])
  })
  it('a line that speaks for many: the same or fewer', () => {
    const prop = (n: number): ProblemPrint => printOf({ ...item(null, `Property "Fire" in Pset "P" has an empty or null value${n > 1 ? ` (${n} elements)` : ''}.`), rule: 'RULE_EMPTY_PROPERTY_VALUE', count: { before: null, after: n } }), log = [line([prop(3)])]
    expect(prop(3)).toMatchObject({ key: 'RULE_EMPTY_PROPERTY_VALUE|Property "Fire" in Pset "P"', g: null, count: 3 })
    expect([1, 2, 3].map((n) => standing(prop(n), log, ctx()).state)).toEqual(['accepted', 'accepted', 'accepted'])
    expect(standing(prop(4), log, ctx())).toMatchObject({ state: 'changed', diff: { what: 'more', from: 3, to: 4 } })
    const none = (n: number): ProblemPrint => printOf({ ...item(null, `The model has ${n} distribution elements but no IfcSystem`), rule: 'RULE_MEP_SYSTEM_MISSING', count: { before: null, after: n } })
    expect([standing(none(40), [line([none(45)])], ctx()).state, standing(none(46), [line([none(45)])], ctx()).diff]).toEqual(['accepted', { what: 'more', from: 45, to: 46 }])
  })
  it('the ones nobody can tell apart are counted', () => {
    const nameless = (n: number): ProblemPrint[] => printsOf(Array.from({ length: n }, (_, k) => item('', 'Element has no Name', { id: `x|${k}` }))), log = [line(nameless(3))]
    expect(standings(nameless(3), log, ctx()).map((s) => s.state)).toEqual(['accepted', 'accepted', 'accepted'])
    expect(standings(nameless(4), log, ctx())[0]).toMatchObject({ state: 'changed', diff: { what: 'more', from: 3, to: 4 } })
  })
  it('what was counted and not kept is never accepted', () => {
    const rest = printOf({ ...item(null, ''), count: { before: null, after: 400 } })
    expect(standing(rest, [line([rest])], ctx()).state).toBe('open')
  })
})

describe('the log', () => {
  const p = problem('g')
  it('accepted, gone and back the same: still accepted', () => { expect(standing(p, [line([p])], ctx()).state).toBe('accepted') })
  it('undo, and undo of the undo', () => {
    const a = line([p]), u = undo(a), v = undo(u), w = undo(v)
    expect([[a], [a, u], [a, u, v], [a, u, v, w]].map((l) => standing(p, l, ctx()).state)).toEqual(['accepted', 'open', 'accepted', 'open'])
    expect(storyOf(p, [a, u], ctx())).toEqual([{ d: a, undone: u }])
    // The order they are read in does not matter.
    expect(standing(p, [v, a, u], ctx()).state).toBe('accepted')
  })
  it('two at the same instant: every browser says the same one, and both stay', () => {
    const x = line([p], { id: 'aa', at: at(1) }), y = line([p], { id: 'bb', at: at(1), what: 'later', why: undefined, day: '2027-01-01' })
    for (const l of [[x, y], [y, x]]) { expect(standing(p, l, ctx()).by!.id).toBe('bb'); expect(storyOf(p, l, ctx())).toHaveLength(2) }
  })
  it('the newest holds, and taking it back leaves the one before', () => {
    const now = one(clash('a', 'b', { depth: 0.09 })), a = line([one(clash('a', 'b'))]), b = line([now], { deliveryId: 'd2' })
    expect(standing(now, [a, b], ctx()).by).toBe(b)
    expect(standing(now, [a, b, undo(b)], ctx())).toMatchObject({ state: 'changed', by: a })
  })
  it('put off: until the next version, until a day, or until it gets worse', () => {
    const next = line([p], { what: 'later', why: undefined, deliveryId: 'd3' })
    expect(standing(p, [next], ctx()).state).toBe('later')
    expect(standing(p, [{ ...next, deliveryId: 'd2' }], ctx()).state).toBe('due')
    for (const [day, s] of [['2026-12-24', 'due'], ['2026-12-25', 'later']]) expect(standing(p, [line([p], { what: 'later', why: undefined, day })], ctx()).state).toBe(s)
    expect(standing(one(clash('a', 'b', { depth: 0.09 })), [line([one(clash('a', 'b'))], { what: 'later', why: undefined, day: '2027-02-01' })], ctx())).toMatchObject({ state: 'due', diff: { what: 'deeper' } })
  })
  it('assigned while its issue is open', () => {
    const l = [line([p], { what: 'assign', why: undefined, issue: 'i1' })]
    expect([standing(p, l, ctx({}, { open: () => true })).state, standing(p, l, ctx({}, { open: () => false })).state]).toEqual(['assigned', 'open'])
  })
  it('an option never answers for the current version; the current one answers for the option', () => {
    const inOption = [line([p], { stream: 'S~oB' })], official = [line([p])], option = ctx({}, { stream: 'S~oB' }), c = one(clash('a', 'b'))
    expect([standing(p, inOption, ctx()).state, standing(p, inOption, option).state, standing(p, official, option).state]).toEqual(['open', 'accepted', 'accepted'])
    expect(standing(c, [line([c], { stream: 'S~oB' })], ctx()).state).toBe('open')
    // Another discipline has its own rules: the same id there is another thing.
    expect(standing(p, [line([p], { stream: 'A' })], ctx()).state).toBe('open')
  })
  it('one of a version after the one on screen says nothing of how this one changed', () => {
    const later = [line([one(clash('a', 'b'))], { deliveryId: 'd4' })]
    expect(standing(one(clash('a', 'b')), later, ctx()).state).toBe('accepted')
    expect(standing(one(clash('a', 'b', { depth: 0.09 })), later, ctx()).state).toBe('open')
  })
  it('a line is read whole or not trusted, and a circle settles nothing', () => {
    const good = line([p])
    expect(readDecision(good)).toBe(good)
    for (const bad of [null, 'x', { ...good, v: 2 }, { ...good, at: 'yesterday' }, { ...good, at: '9999-12-31T23:59:59.999Z' }, { ...good, what: 'maybe' }, { ...good, why: '  ' }, { ...good, why: 'x'.repeat(501) }, { ...good, prints: [] }, { ...good, prints: [p, { k: 'problem' }] }, { ...good, prints: [{ ...one(clash('a', 'b')), depth: '2' }] }, { ...good, group: {} }, { ...undo(good), of: '' }]) expect(readDecision(bad)).toBeNull()
    const a = undo({ id: 'b' } as Decision, { id: 'a' }), b = undo({ id: 'a' } as Decision, { id: 'b' })
    expect(liveOf([good, a, b])).toEqual([good])
    expect(partsOf('k.2-3')).toEqual(['k.1-3', 'k.2-3', 'k.3-3'])
  })
})

it('a cause keeps its family when crossings are added, and not when it is another', () => {
  const many = (n: number): RoundClash[] => Array.from({ length: n }, (_, k) => clash(`a${k}`, 'b'))
  const cause = (n: number, o: Partial<ClashCause> = {}): ClashCause => ({ id: 'x', kind: n > 1 ? 'same-pair' : 'single', clashes: many(n).map((_, k) => k), classes: ['IFCWALL', 'IFCBEAM'], storeys: ['L1'], params: {}, show: n - 1, ...o })
  const f = (n: number, o?: Partial<ClashCause>, streams?: string[]): string => familyOf(cause(n, o), run(many(n), streams))
  expect(f(1)).toBe(f(7)); expect(f(3, { storeys: ['L2'] })).not.toBe(f(3)); expect(f(3, {}, ['A', 'M'])).not.toBe(f(3))
  const main = { kind: 'one-element' as const, main: end(1, 'b') }
  expect(f(4, main)).toBe(f(9, main)); expect(f(4, { ...main, main: end(1, 'c') })).not.toBe(f(4, main))
  const rep = { kind: 'repeated' as const, params: { where: 'height', height: 2.4, storeys: 3 } }
  expect(f(4, rep)).toBe(f(9, { ...rep, params: { where: 'height', height: 2.42, storeys: 5 } }))
})

describe('what a requirement asked for', () => {
  const asks = (rule: string, q: [string, string], g = 'g1'): RoundItem => ({ id: `${rule}|${g}`, rule, state: 'same', severity: 'error', el: { g, n: 'Door', c: 'IfcDoor' }, m: 'wrongValue', v: 'EI30', q } as RoundItem)
  const FIRE = 'property "Pset_DoorCommon.FireRating"', seen: Ctx = ctx()
  const log = [line([printOf(asks('ids:Doors', [FIRE, '"EI60"']))])]
  const now = (i: RoundItem) => standing(printOf(i), log, seen)
  it('holds while it asks for the same, whatever it is called', () => {
    expect(now(asks('ids:Doors', [FIRE, '"EI60"'])).state).toBe('accepted')
    expect(now(asks('ids:Fire doors', [FIRE, '"EI60"'])).state).toBe('accepted')
    // It is written in the log and read again with it.
    expect(readDecision(JSON.parse(JSON.stringify(log[0])))).toEqual(log[0])
  })
  it('comes back when it asks for another thing', () => {
    expect(now(asks('ids:Doors', [FIRE, '"EI90"']))).toMatchObject({ state: 'changed', diff: { what: 'asks', of: FIRE, from: '"EI60"', to: '"EI90"' } })
    expect(now(asks('ids:Fire doors', [FIRE, '"EI90"'])).state).toBe('open')
    expect(now(asks('ids:Fire doors', [FIRE, '"EI60"'], 'g2')).state).toBe('open')
  })
})
