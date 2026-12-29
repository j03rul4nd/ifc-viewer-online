// @vitest-environment node
// The answers a round must never get wrong. The snapshots are the real ones of
// the revision fixtures; what fails in each version is written here, so every
// answer is known beforehand.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ModelSnapshot } from '../../compare/types'
import { createProject, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { checkAgainst, fromRule, newIssue, patchIssue, type Issue } from '../issues/model'
import { buildRound, sameQuestion, type RoundInput, type RoundSide } from './compute'
import { autoReopen, byRound, carryDecisions, decide, markDone, withoutVersion } from './issues'
import { snapshotOf } from './test-kit'
import { MAX_ITEMS, ROUND_STATES, type Round, type RoundState } from './types'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

interface Expected { counts: Record<string, number>; changes: Array<{ globalIdA?: string; globalIdB?: string; kind: string }>; guidMap?: Record<string, string>; originShift?: number[] }
const IDS = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F9', 'F10', 'F11', 'F12', 'A1', 'A3'] as const
const snaps = new Map<string, { a: ModelSnapshot; b: ModelSnapshot; want: Expected }>()
const path = (id: string, f: string): string => join(process.cwd(), 'tests/fixtures/revision', id, f)
const text = (id: string, f: 'a' | 'b'): string => readFileSync(path(id, `${f}.ifc`), 'latin1')
const snap = (t: string, name = 'a.ifc'): Promise<ModelSnapshot> => snapshotOf(Uint8Array.from(Buffer.from(t, 'latin1')), name)
beforeAll(async () => { for (const id of IDS) snaps.set(id, { a: await snap(text(id, 'a'), 'v1.ifc'), b: await snap(text(id, 'b'), 'v2.ifc'), want: JSON.parse(readFileSync(path(id, 'expected.json'), 'utf8')) as Expected }) }, 60_000)

const NAME = 'RULE_EMPTY_NAME', WALL = '3CRjRC0nPVKgXvAR3Evmu0', KEY = 'profile:quality'
const fail = (g: string | null, r = NAME, o: Partial<StoredIssue> = {}): StoredIssue => ({ r, s: 'error', g, c: 'IfcWall', n: '(unnamed)', m: 'Element has no name', ...o })
let seq = 0
const side = (findings: StoredIssue[] | null, snapshot: ModelSnapshot | null, o: Partial<Delivery> = {}): RoundSide => {
  const byRule: Record<string, number> = {}
  for (const f of findings ?? []) if (!f.r.startsWith('ids:')) byRule[f.r] = (byRule[f.r] ?? 0) + 1
  const id = `d${++seq}`
  return { findings, snapshot, delivery: { id, label: id, at: `2026-12-0${(seq % 9) + 1}T00:00:00Z`, fileName: `${id}.ifc`, size: 1, sha256: id, score: 1, total: 0, errors: 0, warnings: 0, byRule, newIssues: 0, fixedIssues: 0, checkKey: KEY, ...o } }
}
const projectOf = (...d: RoundSide[]): Project => ({ ...createProject([], { name: 'Hall', check: { kind: 'profile', id: 'quality' } })[1]!, id: 'p', deliveries: d.map((x) => x.delivery) })
/** Checks what is true of every round, whatever is in it. */
const round = (from: RoundSide | null, to: RoundSide, more: Partial<RoundInput> = {}): Round => {
  const r = buildRound({ project: projectOf(...(from ? [from] : []), to), from, to, issues: [], timings: { total: 0 }, ...more })
  if (!r.cut) for (const s of ROUND_STATES) expect(r.items.filter((i) => i.state === s).length).toBe(r.counts[s])
  expect(new Set(r.items.map((i) => i.id)).size).toBe(r.items.length)
  for (const i of r.items) expect([i.id, i.state === 'unknown', !!i.why]).toEqual([i.id, i.state === 'unknown', i.state === 'unknown'])
  return r
}
const states = (r: Round): Partial<Record<RoundState, number>> => Object.fromEntries(Object.entries(r.counts).filter(([, n]) => n))
const HOLE = /^IFCOPENING/i
/** Every element that can be recognised. */
const all = (s: ModelSnapshot): string[] => s.elements.filter((e) => e.globalId && !HOLE.test(e.ifcClass)).map((e) => e.globalId!)
const again = (t: string, map: (g: string, n: number) => string): string => { let n = 0; return t.replace(/(=\s*IFC(?!PROJECT\()\w+\s*\(\s*')([0-9A-Za-z_$]{22})(')/g, (_, a: string, g: string, c: string) => a + map(g, n++) + c) }
const newIds = (t: string): string => again(t, (_, n) => `1ZzRonda${String(n).padStart(14, '0')}`)

describe('every fixture, with a problem on every element', () => {
  for (const id of IDS) it(`${id}: still failing is "same", solved is "fixed", deleted is "gone"`, () => {
    const { a, b, want } = snaps.get(id)!, before = side(all(a).map((g) => fail(g)), a), out = want.counts.removed ?? 0, added = want.counts.added ?? 0
    // F10 is one slab made into two: both are the old one.
    const split = id === 'F10' ? 1 : 0
    const r = round(before, side(all(b).map((g) => fail(g)), b))
    expect(states(r)).toEqual({ same: all(a).length - out, ...(out ? { gone: out } : {}), ...(added + split ? { new: added + split } : {}) })
    const f = round(before, side([], b))
    expect(states(f)).toEqual({ fixed: all(a).length - out, ...(out ? { gone: out } : {}) })
    expect(states(round(side([], a), side(all(b).map((g) => fail(g)), b)))).toEqual({ new: all(b).length })
    const { unchanged: _u, ...kinds } = f.model.byKind
    expect(kinds).toEqual(want.counts)
    expect(f.model.failure).toBeNull()
    // Each one by its own identity, and the one it had.
    if (want.guidMap) {
      expect(f.model.guidRegenerated).toBe(true)
      for (const i of f.items) expect([i.el!.was, i.el!.g]).toEqual([i.el!.was, want.guidMap[i.el!.was!]])
    }
    if (want.originShift) expect(f.model.originShift!.map(Math.round)).toEqual(want.originShift)
  })
  it('says how the element of the problem changed', () => {
    const { a, b } = snaps.get('F2')!
    expect(round(side([fail(WALL)], a), side([], b)).items[0]).toMatchObject({ state: 'fixed', changed: 'moved', el: { g: WALL, n: 'Tunnel Wall South', c: 'IfcWall' } })
  })
})

it('says the number the program gave to each element, when the file has it', () => {
  const { b } = snaps.get('F1')!, g = all(b)[0], of = (tag: string | null): unknown => { const s = { ...b, elements: b.elements.map((e) => (e.globalId === g ? { ...e, attributes: { ...e.attributes, Tag: tag } } : e)) } as ModelSnapshot; return round(null, side([fail(g)], s)).items[0].el }
  expect(of('139347')).toMatchObject({ g, tag: '139347' }); expect(of(null)).not.toHaveProperty('tag')
})

describe('the identifiers were made again', () => {
  it('and the model moved 10 m: never "all fixed", never "all gone"', async () => {
    const { a } = snaps.get('F7')!, b = await snap(newIds(text('F7', 'b')))
    const r = round(side(all(a).map((g) => fail(g)), a), side(all(b).map((g) => fail(g)), b))
    expect([r.counts.fixed, r.counts.gone, r.counts.same + r.counts.unknown > 0]).toEqual([0, 0, true])
    expect(r.model.failure).toBeNull()
    // Nothing fails any more: only what was recognised is fixed.
    const f = round(side(all(a).map((g) => fail(g)), a), side([], b))
    expect([f.counts.gone, f.counts.fixed + f.counts.unknown]).toEqual([0, all(a).length])
    expect(f.items.filter((i) => i.state === 'fixed').every((i) => i.el!.was && i.el!.was !== i.el!.g)).toBe(true)
  })
  it('without geometry nothing is recognised: all is unknown', async () => {
    const { a } = snaps.get('F9')!, bare = (s: ModelSnapshot): ModelSnapshot => ({ ...s, elements: s.elements.map((e) => ({ ...e, geo: undefined, name: null, tag: null }) as typeof e) })
    // The only site and the only building are the same ones without a name or a shape.
    const b = await snap(newIds(text('F9', 'a'))), only = new Set(a.elements.filter((e) => /^IFC(SITE|BUILDING)$/i.test(e.ifcClass)).map((e) => e.globalId)), g = all(a).filter((x) => !only.has(x))
    const r = round(side(g.map((x) => fail(x)), bare(a)), side([], bare(b)))
    expect([r.counts.fixed, r.counts.gone]).toEqual([0, 0])
    expect(r.counts.unknown).toBe(g.length)
  })
  it('the project id alone does not make every element new', async () => {
    const { a } = snaps.get('F9')!, b = await snap(newIds(text('F9', 'a')))
    expect(states(round(side([fail(WALL)], a), side(all(b).filter((g) => b.elements.find((e) => e.globalId === g)?.name === 'Tunnel Wall South').map((g) => fail(g)), b)))).toEqual({ same: 1 })
  })
})

describe('what cannot be known is said', () => {
  const two = () => { const { a, b } = snaps.get('F1')!; return { a, b } }
  it('a rule that did not run, on either side', () => {
    const { a, b } = two()
    expect(round(side([fail(WALL)], a), side([], b, { notRun: [NAME] })).items).toMatchObject([{ state: 'unknown', why: 'not-run' }])
    expect(round(side([], a, { notRun: [NAME] }), side([fail(WALL)], b)).items).toMatchObject([{ state: 'unknown', why: 'not-run' }])
    // Another rule that failed changes nothing.
    expect(states(round(side([fail(WALL)], a), side([], b, { notRun: ['RULE_X'] })))).toEqual({ fixed: 1 })
  })
  it('checked against something else', () => {
    const { a, b } = two(), ids = { checkKey: 'ids:1:a' }
    expect(round(side([fail(WALL)], a), side([], b, ids)).items).toMatchObject([{ state: 'unknown', why: 'other-check' }])
    expect(round(side([], a, ids), side([fail(WALL)], b)).items).toMatchObject([{ state: 'unknown', why: 'other-check' }])
    // The same rule with the same settings in both profiles is the same question; two requirements never are.
    expect(sameQuestion('profile:basic', 'profile:quality', 'RULE_DUPLICATE_GUID')).toBe(true)
    expect(sameQuestion('profile:basic', 'profile:quality', NAME)).toBe(false)
    expect(sameQuestion('ids:1:a', 'ids:1:b', 'ids:Walls')).toBe(false)
    expect(sameQuestion('profile:nope', 'profile:quality', NAME)).toBe(false)
  })
  it('one that was deleted is gone whatever was asked', () => {
    const { a } = snaps.get('F5')!, without = { ...a, elements: a.elements.filter((e) => e.globalId !== WALL) }
    expect(round(side([fail(WALL)], a), side([], without, { notRun: [NAME], checkKey: 'ids:1:a' })).items).toMatchObject([{ state: 'gone', el: { g: WALL } }])
  })
  it('a list cut: the rule counted more than what is kept', () => {
    const { a, b } = two(), g = all(a), cut = { byRule: { [NAME]: 50 } }
    const r = round(side([fail(g[2]), fail(g[3])], a), side([fail(g[3])], b, cut))
    expect(r.items.filter((i) => i.el)).toMatchObject([{ state: 'same', el: { g: g[3] } }, { state: 'unknown', why: 'list-cut', el: { g: g[2] } }])
    expect(r.items.find((i) => !i.el)).toMatchObject({ state: 'unknown', why: 'list-cut', count: { before: 0, after: 49 } })
    expect(round(side([], a, cut), side([fail(g[3])], b)).items.some((i) => i.state === 'new')).toBe(false)
  })
  it('the caps of each rule: optional ones, clashes and IDS', () => {
    const { a, b } = two(), many = (n: number, r: string, o: (i: number) => Partial<StoredIssue> = () => ({})): StoredIssue[] => Array.from({ length: n }, (_, i) => fail(`2AAAAAAAAAAAAAAAAA${String(i).padStart(4, '0')}`, r, o(i)))
    const why = (r: string, n: number): unknown[] => { const x = round(side([fail(WALL, r)], a), side(many(n, r), b)).items.find((i) => i.el?.g === WALL)!; return [x.state, x.why] }
    expect([why('RULE_EMPTY_PSET', 499), why('RULE_EMPTY_PSET', 500)]).toEqual([['fixed', undefined], ['unknown', 'list-cut']])
    expect([why('RULE_ELEMENT_CLASH', 99), why('RULE_ELEMENT_CLASH', 100)]).toEqual([['fixed', undefined], ['unknown', 'list-cut']])
    const W = b.elements.find((e) => e.globalId === WALL)!, full = { ...b, elements: [...b.elements, ...Array.from({ length: 800 }, (_, i) => ({ ...W, expressId: 90_000 + i, globalId: `3BBBBBBBBBBBBBBBBB${String(i).padStart(4, '0')}` }))] }
    expect(round(side([fail(WALL, 'RULE_ELEMENT_CLASH')], a), side([], full)).items).toMatchObject([{ state: 'unknown', why: 'list-cut' }])
    const spec = 'ids:Walls have fire rating', out = (failed: number, name = 'Walls have fire rating') => ({ checkKey: 'ids:1:a', ids: { passed: 0, failed: 1, total: 1, failing: failed ? [{ name, failed }] : [] } })
    const before = side([fail(WALL, spec)], a, out(1))
    expect(round(before, side(many(200, spec), b, out(350))).items.find((i) => i.el?.g === WALL)).toMatchObject({ state: 'unknown', why: 'list-cut' })
    expect(round(before, side([], b, { ...out(0), ids: { passed: 1, failed: 0, total: 1, failing: [] } })).items).toMatchObject([{ state: 'unknown', why: 'not-asked', rule: spec }]) // Without its requirements at hand; with them, below.
    // 51 fail and 50 are listed: this one may be the other.
    expect(round(before, side([], b, { checkKey: 'ids:1:a', ids: { passed: 0, failed: 51, total: 51, failing: Array.from({ length: 50 }, (_, i) => ({ name: `s${i}`, failed: 1 })) } })).items.find((i) => i.rule === spec && i.el)).toMatchObject({ state: 'unknown', why: 'list-cut' })
  })
  it('its problems are not on this device', () => {
    const { a, b } = two()
    expect(round(side(null, a, { byRule: { [NAME]: 3 } }), side([fail(WALL)], b)).items.map((i) => [i.state, i.why, i.count?.before])).toEqual([['unknown', 'no-findings', undefined], ['unknown', 'no-findings', 3]])
  })
  it('without the elements of the new version, an absence proves nothing', () => {
    const { a, b } = two(), g = all(a)
    const r = round(side([fail(g[2]), fail(g[3])], a), side([fail(g[3])], null), { failure: 'too-big', detail: 'memory' })
    expect(r.items).toMatchObject([{ state: 'same' }, { state: 'unknown', why: 'no-snapshot' }])
    expect(r.model).toMatchObject({ failure: 'too-big', detail: 'memory', changes: [] })
    expect(round(side([fail(g[2])], null), side([], b), { failure: 'no-file' }).items).toMatchObject([{ state: 'fixed' }])
  })
  it('part of the file could not be read: what is missing is not "deleted"', () => {
    const { a, b } = two(), part = { ...b, elements: b.elements.filter((e) => e.globalId !== WALL), unreadable: 3 }
    const r = round(side([fail(WALL)], a), side([], part))
    expect(r.items).toMatchObject([{ state: 'unknown', why: 'no-snapshot' }])
    expect([r.model.byKind.removed, r.model.notCompared.unreadable, r.model.notCompared.notRecognised]).toEqual([undefined, 3, { before: 1, after: 0 }])
  })
  it('another model: nothing is fixed, nothing is gone, nothing is new', async () => {
    const { a } = snaps.get('F9')!, b = await snap(newIds(text('F12', 'a')).replace(/(IFCPROJECT\s*\(\s*')[^']{22}/, '$1' + '3'.repeat(22)))
    const r = round(side([fail(WALL)], a), side(all(b).slice(0, 5).map((g) => fail(g)), b))
    expect([r.model.failure, r.model.changes, r.quantities]).toEqual(['other-model', [], null])
    expect(states(r)).toEqual({ unknown: 6 })
  })
  it('an identifier on several elements', () => {
    const { a, b } = two(), twice = { ...b, elements: [...b.elements, { ...b.elements.find((e) => e.globalId === WALL)!, expressId: 9999 }] }
    const r = round(side([fail(WALL)], a), side([fail(WALL)], twice))
    expect(r.items).toMatchObject([{ state: 'unknown', why: 'repeated-id' }])
    expect(r.model.notCompared.noIdentity).toBe(2)
    expect(round(side([fail(WALL)], a), side([], twice)).items).toMatchObject([{ state: 'unknown', why: 'repeated-id' }])
  })
  it('shapes missing on one side, elements without identity and other meshes are counted', () => {
    const { a, b } = two()
    const odd = { ...b, elements: b.elements.map((e, i) => (e.globalId === WALL ? { ...e, geo: undefined } : e.name === 'Tunnel Floor' ? { ...e, geo: { ...e.geo!, h: 'other' } } : i === b.elements.length - 1 ? { ...e, globalId: null } : e)) as ModelSnapshot['elements'] }
    expect(round(side([], a), side([], odd)).model.notCompared).toMatchObject({ noGeometry: 1, meshOnly: 1, noIdentity: 1 })
    expect(round(side([], a), side([], b)).model.notCompared).toEqual({ noIdentity: 0, unreadable: 0, noGeometry: 0, meshOnly: 0 })
    // Where two pipes meet is not a thing: it never has a shape, and nothing is missing.
    const port = (s: ModelSnapshot): ModelSnapshot => ({ ...s, elements: [...s.elements, { ...s.elements.find((e) => e.globalId === WALL)!, globalId: '1PortBetweenTwoPipes00', expressId: 99_999, ifcClass: 'IFCDISTRIBUTIONPORT', geo: undefined }] })
    expect(round(side([], port(a)), side([], port(b))).model.notCompared.noGeometry).toBe(0)
  })
})

describe('problems that are not of one element', () => {
  const PROP = 'RULE_EMPTY_PROPERTY_VALUE', prop = (n: number, g: string, name = 'FireRating'): StoredIssue => fail(g, PROP, { s: 'info', n: n > 1 ? `(${n} elements)` : 'x', m: `Property "${name}" in Pset "Pset_WallCommon" has an empty or null value${n > 1 ? ` in ${n} elements` : ''}` })
  const withProp = (s: ModelSnapshot, v: unknown, only = [WALL]): ModelSnapshot => ({ ...s, elements: s.elements.map((e) => (only.includes(e.globalId ?? '') ? { ...e, psets: { ...e.psets, Pset_WallCommon: { FireRating: v } } } : e)) as ModelSnapshot['elements'] })
  it('an empty property is judged by the property, with how many before and now', () => {
    const { a, b } = snaps.get('F1')!, g = all(a)
    expect(round(side([prop(8, g[2])], a), side([prop(3, g[4])], b)).items).toMatchObject([{ state: 'same', count: { before: 8, after: 3 } }])
    expect(round(side([prop(1, WALL)], withProp(a, null)), side([], withProp(b, 'EI60'))).items).toMatchObject([{ state: 'fixed', count: { before: 1, after: 0 } }])
    expect(round(side([], a), side([prop(3, g[4])], b)).items).toMatchObject([{ state: 'new', count: { before: 0, after: 3 } }])
  })
  it('a dash is not a name nor a value: it is not said to be fixed', () => {
    const { a, b } = snaps.get('F1')!, named = (s: ModelSnapshot, name: string): ModelSnapshot => ({ ...s, elements: s.elements.map((e) => (e.globalId === WALL ? { ...e, name } : e)) }), was = side([fail(WALL, 'RULE_EMPTY_NAME', { m: 'Element has no Name' })], named(a, ''))
    for (const v of ['-', ' ? ', '…']) expect(round(was, side([], named(b, v))).items, v).toMatchObject([{ state: 'unknown', why: 'says-nothing' }])
    for (const v of ['W-1', '壁', '7']) expect(round(was, side([], named(b, v))).items, v).toMatchObject([{ state: 'fixed' }])
    expect(round(side([prop(1, WALL)], withProp(a, null)), side([], withProp(b, '-'))).items).toMatchObject([{ state: 'unknown', why: 'says-nothing', count: { before: 1, after: null } }])
  })
  it('and it is gone only when everything that had it is', () => {
    const { a, b } = snaps.get('F1')!, less = { ...b, elements: b.elements.filter((e) => e.globalId !== WALL) }
    expect(round(side([prop(1, WALL)], withProp(a, null)), side([], less)).items).toMatchObject([{ state: 'gone' }])
    const floor = a.elements.find((e) => e.name === 'Tunnel Floor')!.globalId!
    // The floor has no such field any more: nobody filled it in.
    expect(round(side([prop(2, WALL)], withProp(a, null, [WALL, floor])), side([], less)).items).toMatchObject([{ state: 'unknown', why: 'field-gone', count: { before: 1, after: null } }])
    expect(round(side([prop(2, WALL)], withProp(a, null, [WALL, floor])), side([], withProp(less, 'EI60', [floor]))).items).toMatchObject([{ state: 'fixed', count: { before: 1, after: 0 } }])
  })
  it('two filled in and two new ones are not "the same four"', () => {
    const { a, b } = snaps.get('F1')!, [w, x, y, z, ...rest] = all(a).filter((g) => all(b).includes(g)); expect(rest.length).toBeGreaterThan(0)
    const filled = (s: ModelSnapshot, empty: string[], has: string[]): ModelSnapshot => withProp(withProp(s, 'EI60', has), null, empty)
    const r = round(side([prop(3, w)], filled(a, [w, x, y], [])), side([prop(3, w)], filled(b, [w, z, rest[0]], [x, y])))
    expect(r.items.map((i) => [i.state, i.count?.before, i.count?.after, i.ids])).toEqual([['new', 0, 2, expect.arrayContaining([z, rest[0]])], ['same', 3, 1, [w]], ['fixed', 2, 0, undefined]])
    expect(r.items[0].some!.map((e) => e.g).sort()).toEqual([z, rest[0]].sort())
  })
  it('what cannot be read one by one is not "fixed"', () => {
    const { b } = snaps.get('F1')!
    expect(round(side([prop(2, WALL)], null), side([fail(WALL)], b)).items.filter((i) => i.rule === PROP)).toMatchObject([{ state: 'unknown' }])
  })
  it('over 50 properties the list is cut', () => {
    const { a, b } = snaps.get('F1')!, more = fail(null, PROP, { c: '', n: '', m: '12 more distinct empty property fields' })
    const r = round(side([prop(2, WALL)], withProp(a, null)), side([prop(2, WALL, 'Other'), more], b))
    expect(r.items.filter((i) => i.state === 'fixed')).toEqual([])
    expect(r.items.filter((i) => i.state === 'unknown').every((i) => i.why === 'list-cut')).toBe(true)
  })
  it('the file itself: the text can carry another number', () => {
    const { a, b } = snaps.get('F1')!, R = 'RULE_COORDINATE_OFFSET', f = (n: number): StoredIssue => fail(null, R, { c: '', n: '(model)', m: `Model is ${n} m away from the origin` })
    expect(round(side([f(1000)], a), side([f(1200)], b)).items).toMatchObject([{ state: 'same', el: null }])
    expect(round(side([f(1000)], a), side([], b)).items).toMatchObject([{ state: 'fixed', el: null }])
    expect(round(side([], a), side([f(1000)], b)).items).toMatchObject([{ state: 'new', el: null }])
  })
  it('an element without a GlobalId is never called fixed', () => {
    const { a, b } = snaps.get('F1')!, f = fail(null, NAME, { n: 'Rail', c: 'IfcRailing' })
    expect(round(side([f], a), side([], b)).items).toMatchObject([{ state: 'unknown', why: 'not-recognised', el: { g: '', n: 'Rail' } }])
    expect(round(side([f], a), side([f], b)).items).toMatchObject([{ state: 'same' }])
  })
  it('two missing sets on one wall are two problems', () => {
    const { a, b } = snaps.get('F1')!, R = 'RULE_MISSING_PROPERTY_SET', f = (s: string): StoredIssue => fail(WALL, R, { m: `Missing required property set ${s}` })
    expect(states(round(side([f('Pset_A'), f('Pset_B')], a), side([f('Pset_B'), f('Pset_C')], b)))).toEqual({ fixed: 1, same: 1, new: 1 })
  })
  it('a clash is of both: the pair is followed with new ids too', () => {
    const { a, b, want } = snaps.get('F9')!, R = 'RULE_ELEMENT_CLASH', FLOOR = a.elements.find((e) => e.name === 'Tunnel Floor')!.globalId!
    const clash = (s: ModelSnapshot, x: string, y: string): StoredIssue => { const n = (g: string): number => s.elements.find((e) => e.globalId === g)!.expressId; return fail(x, R, { m: `Wall (#${n(x)}) and Slab (#${n(y)}) overlap by 12 cm` }) }
    const m = want.guidMap!
    expect(states(round(side([clash(a, WALL, FLOOR)], a), side([clash(b, m[FLOOR], m[WALL])], b)))).toEqual({ same: 1 })
    expect(states(round(side([clash(a, WALL, FLOOR)], a), side([], b)))).toEqual({ fixed: 1 })
    const less = { ...a, elements: a.elements.filter((e) => e.globalId !== FLOOR) }
    expect(states(round(side([clash(a, WALL, FLOOR)], a), side([], less)))).toEqual({ gone: 1 })
  })
})

it('the counts are of all, also when the list is cut', () => {
  const { a, b } = snaps.get('F1')!, many = Array.from({ length: MAX_ITEMS + 500 }, (_, i) => fail(WALL, NAME, { m: `x${String.fromCharCode(97 + (i % 26))}` }))
  const r = round(side([], a), side(many, b))
  expect([r.items.length, r.cut, r.counts.new]).toEqual([MAX_ITEMS, true, MAX_ITEMS + 500])
})

describe('the issues', () => {
  const setup = (o: { before: string[]; after: string[]; gone?: string[]; issue?: (i: Issue) => Issue; to?: Partial<Delivery>; fixture?: (typeof IDS)[number] }) => {
    const { a, b } = snaps.get(o.fixture ?? 'F1')!, from = side(o.before.map((g) => fail(g)), a), to = side(o.after.map((g) => fail(g)), o.gone ? { ...b, elements: b.elements.filter((e) => !o.gone!.includes(e.globalId ?? '')) } : b, { at: '2026-12-20T00:00:00Z', ...o.to })
    from.delivery.at = '2026-12-10T00:00:00Z'
    const project = projectOf(from, to), base = newIssue({ title: 'Names', assignee: 'Ana', ...fromRule(project, from.delivery, NAME, from.findings!) }, 7, 'me', '2026-12-11T00:00:00Z')!
    const issue = (o.issue ?? ((i) => i))(base)
    return { r: round(from, to, { project, issues: [issue] }), issue, from, to, project }
  }
  const g = (): string[] => all(snaps.get('F1')!.a).slice(2, 5)
  it('resolve only when every element is right', () => {
    const [x, y, z] = g()
    expect(setup({ before: [x, y, z], after: [] }).r.proposals).toMatchObject([{ n: 7, title: 'Names', assignee: 'Ana', suggest: 'resolve', left: 0, of: 3, gone: 0, unknown: 0 }])
    expect(setup({ before: [x, y, z], after: [y] }).r.proposals).toEqual([])
    expect(setup({ before: [x, y, z], after: [], gone: [z] }).r.proposals).toMatchObject([{ suggest: 'ask', gone: 1, left: 0, of: 3 }])
    expect(setup({ before: [x, y, z], after: [y], gone: [z] }).r.proposals).toEqual([]) // one still fails: it is open, nothing to decide
    expect(setup({ before: [x], after: [], to: { notRun: [NAME] } }).r.proposals).toMatchObject([{ suggest: 'ask', unknown: 1 }])
    expect(setup({ before: [x], after: [], to: { byRule: { [NAME]: 9 } } }).r.proposals).toMatchObject([{ suggest: 'ask', unknown: 1 }])
  })
  it('back after it was resolved: suggested again, and done alone only when a round had resolved it', () => {
    const [x] = g(), at = '2026-12-12T00:00:00Z'
    const mine = setup({ before: [x], after: [x], issue: (i) => patchIssue(i, { status: 'resolved' }, 'Ana', at) })
    expect(mine.r.proposals).toMatchObject([{ suggest: 'reopen', left: 1 }])
    expect(autoReopen([mine.issue], mine.r, 'v2')).toEqual({ issues: [mine.issue], reopened: [] })
    const own = setup({ before: [x], after: [x], issue: (i) => patchIssue(i, { status: 'resolved' }, 'v1', at, 'round') }), back = autoReopen([own.issue], own.r, 'v2', '2026-12-20T00:00:00Z')
    expect([back.reopened, back.issues[0].status, back.issues[0].comments]).toEqual([[own.issue.guid], 'open', []])
    expect(back.issues[0].events.slice(-1)).toEqual([{ at: '2026-12-20T00:00:00Z', by: 'v2', what: 'status', to: 'open', via: 'round' }])
    // A person closed again what the round had opened: it is theirs now.
    const later = patchIssue(patchIssue(own.issue, { status: 'open' }, 'Ana', at), { status: 'resolved' }, 'Ana', at)
    expect([byRound(own.issue), byRound(later)]).toEqual([true, false])
  })
  it('a version that is deleted takes with it what it opened, and nothing a person did after', () => {
    const [x] = g(), at = '2026-12-20T00:00:00Z', own = setup({ before: [x], after: [x], issue: (i) => patchIssue(i, { status: 'resolved' }, 'v1', at, 'round') }), v2 = own.project.deliveries[1]
    const opened = patchIssue(own.issue, { status: 'open' }, v2.label, v2.at, 'round'), back = withoutVersion([opened], own.project, v2, 'v1', '2030-01-01T00:00:00Z')[0]
    expect([opened.status, back.status, byRound(back), back.events.length - opened.events.length]).toEqual(['open', 'resolved', true, 1])
    const theirs = patchIssue(opened, { status: 'in_progress' }, 'Ana', v2.at), other = { ...opened, projectId: 'other' }
    expect(withoutVersion([theirs, other], own.project, v2, 'v1')).toEqual([theirs, other])
  })
  it('closed ones, other projects, other chains and other checks are left alone', () => {
    const [x] = g(), none = (issue: (i: Issue) => Issue): void => expect(setup({ before: [x], after: [], issue }).r.proposals).toEqual([])
    none((i) => patchIssue(i, { status: 'closed' }, 'Ana'))
    none((i) => ({ ...i, projectId: 'other' }))
    none((i) => ({ ...i, origin: { ...i.origin!, stream: 'S' } }))
    none((i) => ({ ...i, origin: { ...i.origin!, checkKey: 'profile:basic' } }))
    none((i) => ({ ...i, origin: undefined }))
  })
  it('an old delivery says nothing about an issue of today', () => {
    const [x] = g(), s = setup({ before: [x], after: [] }), newer = side([], null)
    expect(round(s.from, s.to, { project: { ...s.project, deliveries: [...s.project.deliveries, newer.delivery] }, issues: [s.issue] }).proposals).toEqual([])
  })
  it('its elements are followed by their new ids', () => {
    const { want } = snaps.get('F9')!, map = want.guidMap!
    expect(setup({ fixture: 'F9', before: [WALL], after: [] }).r).toMatchObject({ proposals: [{ suggest: 'resolve', now: [map[WALL]], before: [WALL] }], renamed: { [WALL]: map[WALL] } })
    expect(setup({ fixture: 'F9', before: [WALL], after: [map[WALL]], issue: (i) => patchIssue(i, { status: 'resolved' }, 'v1', '2026-12-12T00:00:00Z', 'round') }).r.proposals).toMatchObject([{ suggest: 'reopen', now: [map[WALL]] }])
  })
  it('a decision is written once, with no comment, and "keep" writes nothing', () => {
    const [x] = g(), { r, issue } = setup({ before: [x], after: [] }), [p] = r.proposals
    const done = decide(issue, p, 'resolved', 'Ana', 'v2', '2026-12-21T00:00:00Z')
    expect([done.status, done.comments, done.events.slice(-1)]).toEqual(['resolved', [], [{ at: '2026-12-21T00:00:00Z', by: 'Ana', what: 'status', to: 'resolved', via: 'round' }]])
    expect(decide(issue, p, 'kept', 'Ana', 'v2')).toBe(issue)
    expect(decide(done, p, 'resolved', 'Ana', 'v2')).toBe(done)
    const closed = patchIssue(issue, { status: 'closed' }, 'Ana')
    expect(decide(closed, p, 'reopened', 'Ana', 'v2')).toBe(closed)
    // Made again, the round remembers it, also when there is nothing left to suggest.
    const kept = markDone(r, [issue.guid], 'kept', 'Ana', 'now')
    expect(carryDecisions(kept, r).proposals[0].done).toEqual({ what: 'kept', at: 'now', by: 'Ana' })
    expect(carryDecisions(kept, { ...r, proposals: [] }).proposals).toHaveLength(1)
    expect(carryDecisions(r, { ...r, proposals: [] }).proposals).toEqual([])
  })
})

describe('a check that does not look at the element any more has not seen it fixed', () => {
  it('an issue of three: one still fails and another changed class. The one that is not asked about is in doubt, and not right', () => {
    const { a, b } = snaps.get('F1')!, MAT = 'RULE_MISSING_MATERIAL', three = all(b).filter((g) => all(a).includes(g)).slice(0, 3), as = (s: ModelSnapshot, c: (g: string) => string): ModelSnapshot => ({ ...s, elements: s.elements.map((e) => (three.includes(e.globalId ?? '') ? { ...e, materials: undefined, ifcClass: c(e.globalId!) } : e)) }) as ModelSnapshot
    const from = side(three.map((g) => fail(g, MAT)), as(a, () => 'IFCWALL')), to = side([fail(three[0], MAT)], as(b, (g) => (g === three[1] ? 'IFCBUILDINGELEMENTPROXY' : 'IFCWALL'))), project = projectOf(from, to)
    const issue = newIssue({ title: 'x', ...fromRule(project, from.delivery, MAT, from.findings!) }, 1, 'Ana', '2026-12-01T01:00:00Z')!, r = round(from, to, { project, issues: [issue] })
    expect([r.proposals, r.doubts]).toEqual([[], { [issue.guid]: 1 }])
    expect(checkAgainst(issue, project, to.findings, r)).toMatchObject({ state: 'still', left: 1, of: 3, unsure: 1 })
  })
  const MAT = 'RULE_MISSING_MATERIAL', bare = (s: ModelSnapshot, o: Partial<ModelSnapshot['elements'][number]>): ModelSnapshot => ({ ...s, elements: s.elements.map((e) => (e.globalId === WALL ? { ...e, materials: undefined, ...o } : e)) }) as ModelSnapshot
  it('exported as a generic element, with the same thing missing', () => {
    const { a, b } = snaps.get('F1')!, before = side([fail(WALL, MAT)], bare(a, {}))
    expect(round(before, side([], bare(b, { ifcClass: 'IFCBUILDINGELEMENTPROXY' }))).items).toMatchObject([{ state: 'unknown', why: 'not-asked' }])
    // It is there to see, or it is still of a class that is looked at.
    expect(round(before, side([], bare(b, { ifcClass: 'IFCBUILDINGELEMENTPROXY', materials: ['Concrete'] }))).items).toMatchObject([{ state: 'fixed' }])
    expect(round(before, side([], bare(b, { ifcClass: 'IFCWALLSTANDARDCASE' }))).items).toMatchObject([{ state: 'fixed' }])
    // There the class was what was wrong.
    expect(round(side([fail(WALL, 'RULE_PROXY_OVERUSE', { c: 'IfcBuildingElementProxy' })], bare(a, { ifcClass: 'IFCBUILDINGELEMENTPROXY' })), side([], bare(b, {}))).items).toMatchObject([{ state: 'fixed' }])
  })
  it('the issue about it is asked, now and in the version after', () => {
    const { a, b } = snaps.get('F1')!, v1 = side([fail(WALL, MAT)], bare(a, {})), v2 = side([], bare(b, { ifcClass: 'IFCBUILDINGELEMENTPROXY' })), v3 = side([], bare(b, { ifcClass: 'IFCBUILDINGELEMENTPROXY' })), p = projectOf(v1, v2, v3)
    const issue: Issue = { ...newIssue({ title: 'x', assignee: 'Marta', ...fromRule(p, v1.delivery, MAT, v1.findings!) }, 7, 'me', '2026-12-11T00:00:00Z')! }
    expect(round(v1, v2, { project: projectOf(v1, v2), issues: [issue] }).proposals).toMatchObject([{ suggest: 'ask', unknown: 1 }])
    expect(round(v2, v3, { project: p, issues: [issue] }).proposals).toMatchObject([{ suggest: 'ask', unknown: 1 }])
  })
  it('a requirement: it stopped being one of those it is about', async () => {
    const jsdom = 'jsdom', { JSDOM } = (await import(/* @vite-ignore */ jsdom)) as { JSDOM: new (t: string) => { window: { DOMParser: unknown } } }
    vi.stubGlobal('DOMParser', new JSDOM('').window.DOMParser)
    const { a, b } = snaps.get('F1')!, R = 'ids:Fire', xml = `<ids xmlns="http://standards.buildingsmart.org/IDS" xmlns:xs="http://www.w3.org/2001/XMLSchema"><info><title>t</title></info><specifications><specification name="Fire" ifcVersion="IFC4"><applicability minOccurs="0" maxOccurs="unbounded"><entity><name><simpleValue>IFCWALL</simpleValue></name></entity><property><propertySet><simpleValue>Pset_WallCommon</simpleValue></propertySet><baseName><simpleValue>LoadBearing</simpleValue></baseName><value><simpleValue>true</simpleValue></value></property></applicability><requirements><property><propertySet><simpleValue>Pset_WallCommon</simpleValue></propertySet><baseName><simpleValue>FireRating</simpleValue></baseName></property></requirements></specification></specifications></ids>`
    const bears = (s: ModelSnapshot, v: boolean): ModelSnapshot => bare(s, { psets: { Pset_WallCommon: { LoadBearing: v } } }), key = { checkKey: 'ids:1:a' }
    const go = (now: ModelSnapshot): Round => { const from = side([fail(WALL, R, { m: 'x' })], bears(a, true), { ...key, ids: { passed: 0, failed: 1, total: 1, failing: [{ name: 'Fire', failed: 1 }] } } as Partial<Delivery>), to = side([], now, { ...key, ids: { passed: 1, failed: 0, total: 1, failing: [] } } as Partial<Delivery>); return round(from, to, { project: { ...projectOf(from, to), check: { kind: 'ids', name: 'x', xml } } }) }
    expect(go(bears(b, false)).items).toMatchObject([{ state: 'unknown', why: 'not-asked' }])
    expect(go(bears(b, true)).items).toMatchObject([{ state: 'fixed' }])
    vi.unstubAllGlobals()
  })
})

describe('what the breaker found', () => {
  it('fixed in one version and failing again in the next is not "new" without more', () => {
    const { a, b } = snaps.get('F1')!, v1 = side([fail(WALL)], a), v2 = side([], b), v3 = side([fail(WALL)], b)
    const two = round(v1, v2); expect([two.items[0].state, two.solved]).toEqual(['fixed', [two.items[0].id]])
    const three = round(v2, v3, { solved: two.solved }); expect(three.items).toMatchObject([{ state: 'new', again: true }]); expect(three.solved).toBeUndefined()
    // Nothing happened in between: it is still remembered.
    expect(round(v2, side([], b), { solved: two.solved }).solved).toEqual(two.solved)
    expect(round(v2, v3).items[0].again).toBeUndefined()
  })
  it('half a file does not show what was fixed', () => {
    const { a } = snaps.get('F1')!
    expect(round(side([fail(WALL), fail(WALL, 'RULE_X')], a), side([fail(WALL, 'RULE_X')], null), { failure: 'unreadable', detail: 'cut-short' }).items.map((i) => i.state).sort()).toEqual(['same', 'unknown'])
  })
  it('the same building a thousand times smaller is said', () => {
    const { a, b } = snaps.get('F1')!, times = (s: ModelSnapshot, k: number): ModelSnapshot => ({ ...s, elements: s.elements.map((e) => ({ ...e, geo: { h: 'x', v: 1, c: [0, 0, 0], ...e.geo, s: [4 * k, 0.2 * k, 3 * k] } })) }) as ModelSnapshot
    expect(round(side([], times(a, 1)), side([], times(b, 0.001))).model.scale).toBeCloseTo(0.001)
    expect(round(side([], times(a, 1)), side([], times(b, 1.5))).model.scale).toBeUndefined()
    // The next version puts it right: that one is not the wrong one.
    expect(round(side([], times(a, 0.001)), side([], times(b, 1))).model.scale).toBeUndefined()
  })
  it('the other one with that name is of another class now: the name is still repeated', () => {
    const { a, b } = snaps.get('F1')!, D = 'RULE_DUPLICATE_NAME', other = all(b).find((g) => g !== WALL && all(a).includes(g))!
    const same = (s: ModelSnapshot, c: string): ModelSnapshot => ({ ...s, elements: s.elements.map((e) => (e.globalId === WALL || e.globalId === other ? { ...e, name: 'Twin', storey: 'L1', ifcClass: e.globalId === other ? c : 'IFCWALL' } : e)) }) as ModelSnapshot
    expect(round(side([fail(WALL, D)], same(a, 'IFCWALL')), side([], same(b, 'IFCBUILDINGELEMENTPROXY'))).items).toMatchObject([{ state: 'unknown', why: 'not-asked' }])
  })
})
