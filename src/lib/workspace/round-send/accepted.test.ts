// What was left as it is, on its way to the client: with its reason, never as solved.
import { describe, expect, it } from 'vitest'
import { printOf, printOfClash, type Ctx } from '../decide/print'
import type { Decision } from '../decide/types'
import type { Delivery, Project } from '../projects/model'
import type { ClashRun, RoundClash } from '../round-clash/types'
import type { Round, RoundItem } from '../round/types'
import { acceptedIn } from './accepted'
import { minutesData, minutesText } from './minutes'
import { trFor } from './strings'
import { tradeIn } from './trade'

const item = (g: string, o: Partial<RoundItem> = {}): RoundItem => ({ id: g, state: 'same', rule: 'RULE_EMPTY_NAME', severity: 'error', el: { g, n: 'Beam', c: 'IfcBeam' }, m: 'Element has no Name', ...o })
const clash = (depth: number): RoundClash => ({ a: { d: 0, g: 'a', n: 'a', c: 'IFCWALL' }, b: { d: 1, g: 'b', n: 'b', c: 'IFCBEAM' }, kind: 'hard', depth, at: [0, 0, 0], rel: [1, 2, 3] })
const run = (depth: number): ClashRun => ({ sides: ['', 'S'].map((stream, k) => ({ deliveryId: `d${k}`, stream, label: 'v1', fileName: stream })), clashes: [clash(depth)], causes: [{ clashes: [0] }], missing: [], tolerance: 0 }) as unknown as ClashRun
let seq = 0
const line = (prints: Decision['prints'], o: Partial<Decision> = {}): Decision => ({ v: 1, id: `l${++seq}`, projectId: 'p', stream: '', deliveryId: 'd1', label: 'v1', at: `2026-12-24T10:00:${String(seq).padStart(2, '0')}.000Z`, by: 'Ana', what: 'accept', why: 'It is like that on site.', prints, ...o })
const ctx: Ctx = { rename: (g) => g, today: '2026-12-24', deliveryId: 'd2', stream: '', after: (id) => id === 'd1' }
const of = (items: RoundItem[], log: Decision[], r: ClashRun | null = null) => acceptedIn({ round: { items } as unknown as Round, run: r, log, ctx })

describe('what was accepted', () => {
  it('one line for each decision, with its reason, who and when; what is fixed or undone is not in it', () => {
    const [a, b, c, gone] = [item('a'), item('b'), item('c'), item('d', { state: 'fixed' })], l = line([a, b, gone].map((x) => printOf(x))), one = line([printOf(c)], { why: 'Asked by the client', by: 'Pau' })
    expect(of([a, b, c, gone], [l, one])).toMatchObject([{ rule: 'RULE_EMPTY_NAME', n: 1, why: 'Asked by the client', by: 'Pau', at: one.at }, { rule: 'RULE_EMPTY_NAME', n: 2, why: l.why, by: 'Ana', at: l.at }])
    expect(of([a, b], [l, line([], { what: 'undo', of: l.id, why: undefined })])).toEqual([])
    expect(of([a], [])).toEqual([])
  })
  it('a clash that is deeper now is not accepted any more', () => {
    const l = line([printOfClash(run(0.02), 0)])
    expect(of([], [l], run(0.021))).toEqual([{ cause: 0, n: 1, why: l.why, by: 'Ana', at: l.at }])
    expect(of([], [l], run(0.09))).toEqual([])
  })
  it('in the minutes it is always counted apart; its reason and its name only when it is asked for', () => {
    const d = { id: 'd2', label: 'v2', at: '2026-12-24T09:00:00.000Z', fileName: 'x.ifc', byRule: {}, total: 1, checkKey: 'profile:quality' } as unknown as Delivery, p = { id: 'p', name: 'Casa', deliveries: [d], discipline: '', client: '', check: { kind: 'profile', id: 'quality' } } as unknown as Project, a = item('a'), l = line([printOf(a)])
    const round = { id: 'd2', fromId: null, model: {}, projectId: 'p', items: [a], counts: { new: 0, same: 1, fixed: 0, gone: 0, unknown: 0 }, changes: [], timings: { total: 0 } } as unknown as Round
    const says = (accepted: ReturnType<typeof of>, withReasons = false, r = round, withPeople = false): string => minutesText(minutesData({ project: p, delivery: { ...d, total: r.items.length }, from: null, round: r, issues: [], clashes: null, accepted, withReasons, withPeople }), trFor('es'), 'es')
    const two = { ...round, items: [a, item('b')], counts: { ...round.counts, same: 2 } } as Round
    expect(says([])).not.toMatch(/aceptad/i)
    const quiet = says(of([a, item('b')], [l]), false, two)
    expect(quiet).toContain('- Elementos sin nombre: Encontrados 2 · De ellos, aceptados 1'); expect(quiet).not.toMatch(/Motivo|Ana|on site/)
    const t = says(of([a], [l]), true, round, true)
    expect(t).toContain('ACEPTADO COMO ESTÁ'); expect(t).toMatch(/Motivo: It is like that on site\. Lo aceptó Ana el 24 de diciembre de 2026\./)
    expect(t).toContain('Encontrados 1 · De ellos, aceptados 1')
    // Whose it is, only with the switch of the names.
    expect(says(of([a], [l]), true)).toMatch(/on site\. Aceptado el 24/)
  })
})

it('the same data empty in two more elements: the ones accepted are apart, and the two new ones are said', () => {
  const E = 'RULE_EMPTY_PROPERTY_VALUE', f = (state: 'same' | 'new', ids: string[]): RoundItem => ({ id: state, state, rule: E, severity: 'info', el: null, m: `Property "Fire" in Pset "P" has an empty or null value (${ids.length} elements).`, count: { before: 0, after: ids.length }, ids })
  const old = f('same', ['a', 'b', 'c']), two = f('new', ['x', 'y']), d = { id: 'd2', label: 'v2', at: '2026-12-24T09:00:00.000Z', fileName: 'x.ifc', byRule: {}, total: 2, checkKey: 'profile:quality' } as unknown as Delivery, d1 = { ...d, id: 'd1', label: 'v1' }
  const p = { id: 'p', name: 'Casa', deliveries: [d1, d], discipline: '', client: '', check: { kind: 'profile', id: 'quality' } } as unknown as Project, round = { id: 'd2', fromId: 'd1', model: { changes: [], byKind: {}, notCompared: {}, elements: { before: 9, after: 9 }, failure: null }, projectId: 'p', items: [two, old], counts: { new: 1, same: 1, fixed: 0, gone: 0, unknown: 0 }, timings: { total: 0 } } as unknown as Round
  const m = minutesData({ project: p, delivery: d, from: d1, round, issues: [], clashes: null, accepted: of([two, old], [line([printOf(old)])]) })
  expect([m.counts.new, m.counts.same]).toEqual([1, 1]); expect(m.rules).toEqual([{ rule: E, new: 1, same: 1, fixed: 0, accepted: 1 }])
})

it('a part of another discipline is said to be of its own', () => {
  const del = (fileName: string, stream?: string): Delivery => ({ id: fileName, fileName, label: 'v1', at: '', ...(stream ? { stream } : {}) }) as unknown as Delivery, list = [del('BW_STR_PHASE4.ifc'), del('BW_INT_PHASE4.ifc', '~p2'), del('x.ifc', '~p3'), del('y.ifc', 'M')]
  expect(list.map((d) => tradeIn({ deliveries: list } as unknown as Project, d))).toEqual(['S', 'A', 'S', 'M'])
})

it('a version that looks like another building: its own problems are told, never that there are none', () => {
  const f = (id: string, o: Partial<RoundItem> = {}): RoundItem => ({ id, state: 'unknown', why: 'other-model', rule: 'RULE_NO_NAME', severity: 'warning', el: null, m: id, ...o }) as RoundItem
  const d = { id: 'd2', label: 'v2', at: '2026-12-24T09:00:00.000Z', fileName: 'x.ifc', byRule: {}, total: 2, checkKey: 'profile:quality' } as unknown as Delivery, d1 = { ...d, id: 'd1', label: 'v1' }
  const p = { id: 'p', name: 'Casa', deliveries: [d1, d], discipline: '', client: '', check: { kind: 'profile', id: 'quality' } } as unknown as Project
  const round = { id: 'd2', fromId: 'd1', projectId: 'p', model: { changes: [], byKind: {}, notCompared: {}, elements: { before: 9, after: 2 }, failure: 'other-model' }, items: [f('a'), f('b'), f('z', { old: true })], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 3 }, proposals: [] } as unknown as Round
  const m = minutesData({ project: p, delivery: d, from: d1, round, issues: [], clashes: null, accepted: [] }), t = minutesText(m, trFor('es'), 'es')
  expect([m.before, m.counts.new, m.rules]).toEqual([null, 2, [{ rule: 'RULE_NO_NAME', new: 2, same: 0, fixed: 0, accepted: 0 }]])
  expect(t).not.toMatch(/No se han encontrado problemas|primera versión/); expect(t).toMatch(/RULE_NO_NAME: 2/)
})
