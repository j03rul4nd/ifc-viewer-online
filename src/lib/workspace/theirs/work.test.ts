import { describe, expect, it } from 'vitest'
import { alike, columns, COLS, counts, filterEntries, isLate, NO_FILTER, type Entry } from '../work/work-all'
import type { Row } from '../../evidence/rows'
import { arranged, asItWas, moved, sayOrder } from './arrange'
import { countable, everyField, fieldsOf, idle, ownedIn, ownText, ownValue, putAway, sayField, typed, type Field } from './fields'
import { lanesOf, laneOf, OURS, saySteps, stepsOf, toLane, type Step } from './steps'
import { joinCells, type Cells, type Changes } from './store'
import { FIELDS, STEPS } from './truth'

const put = (c: Cells, x: Changes, at = 1): Cells => joinCells(c, Object.fromEntries(Object.entries(x).map(([k, v]) => [k, [v, at]])))
const STEPS5: Step[] = STEPS.map((s, i) => ({ id: `s${i}`, name: s.name, of: s.of }))
const job = (n: number, over: Partial<Entry> = {}): Entry => ({ key: `t-${n}`, kind: 'task', n, title: `Tarea ${n}`, who: n % 3 ? ['Marta'] : ['m1'], by: 'm1', col: COLS[n % 4]!, due: `2026-01-${String(10 + (n % 15)).padStart(2, '0')}`, start: '', hours: n % 5, projectId: 'p1', project: 'Obra inventada', labels: [], high: n % 7 === 0, after: [], rank: n, created: '2026-01-01T08:00:00.000Z', updated: '2026-01-02T08:00:00.000Z', ended: n % 4 === 3 ? '2026-01-09T08:00:00.000Z' : '', talk: 0, of: { work: {} as never }, ...over })

describe('the same job with our steps and with theirs', () => {
  const cells = put({}, saySteps({}, STEPS5)), { steps, from } = stepsOf(cells), lanes = lanesOf(steps)
  const plain = Array.from({ length: 60 }, (_, i) => job(i)), stepped = plain.map((e) => ({ ...e, ...(e.col === 'doing' && e.n! % 8 === 1 ? { step: 's2' } : {}) }))
  it('their five columns, in their order', () => { expect(from).toBe('company'); expect(lanes.map((l) => l.name)).toEqual(['Por hacer', 'En obra', 'Esperando a la DF', 'Revisado', 'Cerrado']) })
  it('no count, no delay, no load and no hour changes', () => {
    const facts = (l: Entry[]): unknown => ({ cols: Object.fromEntries(COLS.map((c) => [c, columns(l)[c].map((e) => e.key)])), late: l.filter((e) => isLate(e, '2026-01-20')).length, hours: l.reduce((s, e) => s + e.hours, 0), load: l.filter((e) => counts(e) && e.col !== 'done').reduce((m: Record<string, number>, e) => { for (const w of e.who) m[w] = (m[w] ?? 0) + e.hours; return m }, {}), open: filterEntries(l, NO_FILTER, '2026-01-20').length })
    expect(facts(stepped)).toEqual(facts(plain))
    // Each column of ours is the sum of the ones of theirs that are of it.
    for (const c of COLS) expect(lanes.filter((x) => x.col === c).reduce((n, x) => n + stepped.filter((e) => laneOf(e, lanes).id === x.id).length, 0)).toBe(plain.filter((e) => e.col === c).length)
  })
  it('a step of another column, or one that was taken away, does not hide the thing', () => {
    expect(laneOf({ col: 'done', step: 's2' }, lanes).id).toBe('s4'); expect(laneOf({ col: 'doing', step: 'gone' }, lanes).id).toBe('s1')
    const less = stepsOf(put(cells, saySteps(cells, STEPS5.filter((s) => s.id !== 's3')), 2)).steps, l = lanesOf(less)
    expect(l.map((x) => x.id)).toEqual(['s0', 's1', 's2', 'review', 's4'])
  })
  it('what is written is only what changes', () => {
    expect(toLane({ col: 'doing' }, lanes[2]!, lanes)).toEqual({ step: 's2' }); expect(toLane({ col: 'doing', step: 's2' }, lanes[3]!, lanes)).toEqual({ col: 'review', step: 's3' })
    expect(toLane({ col: 'doing' }, lanes[1]!, lanes)).toBeNull(); expect(toLane({ col: 'todo' }, OURS[1]!, OURS)).toEqual({ col: 'doing', step: '' })
    expect(saySteps(cells, STEPS5)).toEqual({})
  })
  it('a project has its own, or none, and goes back to the ones of the company', () => {
    const own = put(cells, saySteps(cells, [{ id: 'x', name: 'Pedido', of: 'todo' }], 'p1'), 2)
    expect(stepsOf(own, 'p1')).toEqual({ steps: [{ id: 'x', name: 'Pedido', of: 'todo' }], from: 'project' }); expect(stepsOf(own, 'p2').from).toBe('company')
    expect(stepsOf(put(own, { 'p/p1/steps': 'ours' }, 3), 'p1').steps).toEqual([])
    expect(stepsOf(put(own, saySteps(own, [], 'p1'), 3), 'p1').from).toBe('company')
  })
  it('a card that changed only its step is drawn again', () => expect(alike(plain[1]!, { ...plain[1]!, step: 's2' })).toBe(false))
})

describe('their eight fields', () => {
  const made: Field[] = FIELDS.map((f, i) => ({ id: `f${i}`, name: f.name, kind: f.kind, on: [...f.on], ...('unit' in f ? { unit: f.unit } : {}), ...('list' in f ? { options: f.list.map((name, k) => ({ id: `o${k}`, name })) } : {}) }))
  const cells = made.reduce((c, f, n) => put(c, sayField(c, f, n)), {} as Cells), cost = made[0]!, cause = made[1]!
  const row = (id: string, set: Record<string, unknown>, at = '2026-01-02T08:00:00.000Z'): Row => ({ v: 1, id: `m:${id}`, projectId: 'p1', kind: 'own', said: [{ id: at + id, at, by: 'Marta', from: 'person', set }] }) as unknown as Row
  it('come back as they were said', () => expect(fieldsOf(cells)).toEqual(made))
  it('each kind takes what is its own and nothing else', () => {
    expect(['1.234,5', '1,234.5', '12', '-3', '1 200', 'doce'].map((s) => typed(cost, s))).toEqual([1234.5, 1234.5, 12, -3, 1200, undefined])
    expect([typed(cost, '1.234', 'es'), typed(cost, '1.234', 'en'), typed(cost, '1,234', 'en'), typed(cost, '1,234', 'de')]).toEqual([1234, 1.234, 1234, 1.234])
    expect([typed(made[3]!, '2026-02-30x'), typed(made[3]!, '2026-02-03'), typed(made[2]!, 'yes'), typed(cause, 'o1'), typed(cause, 'zz'), typed(made[5]!, ' a\nb '), typed(cost, ' ')]).toEqual([undefined, '2026-02-03', true, 'o1', undefined, 'a b', null])
  })
  it('two people who fill two fields of one thing both count, and undoing one leaves the other', () => {
    const r = { ...row('i-1', { f0: 100 }), said: [...row('i-1', { f0: 100 }).said, ...row('i-1', { f1: 'o1' }, '2026-01-03T08:00:00.000Z').said] } as Row, o = ownedIn([r])
    expect([ownValue(o, cost, 'i-1'), ownValue(o, cause, 'i-1')]).toEqual([100, 'o1']); expect(ownText(cost, 100, 'es', ['Sí', 'No'])).toBe('100 €'); expect(ownText(cause, 'o1', 'es', ['Sí', 'No'])).toBe('Ejecución')
  })
  it('put away and brought back: the values were never touched', () => {
    const away = put(cells, putAway(cost), 2), o = ownedIn([row('i-1', { f0: 100 })])
    expect(fieldsOf(away).some((f) => f.id === 'f0')).toBe(false); expect(everyField(away).some((f) => f.id === 'f0')).toBe(true)
    expect(ownValue(o, fieldsOf(put(away, putAway(cost, false), 3))[0]!, 'i-1')).toBe(100)
  })
  it('a value of a list taken out is still read where it was written', () => {
    const c = put(cells, sayField(cells, { ...cause, options: cause.options!.slice(1) }), 2), f = fieldsOf(c).find((x) => x.id === 'f1')!
    expect(f.options!.find((o) => o.id === 'o0')).toEqual({ id: 'o0', name: 'Proyecto', off: true }); expect(ownText(f, 'o0', 'es', ['Sí', 'No'])).toBe('Proyecto')
  })
  it('a field that changed its kind does not say what it does not understand', () => expect(ownValue(ownedIn([row('i-1', { f0: 'mucho' })]), cost, 'i-1')).toBeNull())
  it('the graphs are told what adds up and what splits', () => expect(countable(cells).slice(0, 4).map((x) => [x.key, x.use, x.unit])).toEqual([['field:f0', 'sum', '€'], ['field:f1', 'group', undefined], ['field:f2', 'group', undefined], ['field:f3', 'day', undefined]]))
  it('says which ones nobody fills', () => { const now = Date.parse('2026-02-01'); expect(idle(made, [row('i-1', { f0: 1, f1: 'o1' })], now).map((f) => f.id)).toEqual(['f2', 'f3', 'f4', 'f5', 'f6', 'f7']) })
  it('a project puts one of the company away for itself, and has one of its own', () => {
    const c = put(put(cells, { 'p/p1/hide/f0': true }, 2), sayField(cells, { id: 'z', name: 'Lote', kind: 'text', on: ['problem'], projectId: 'p1' }, 0), 2)
    expect(fieldsOf(c, 'p1').map((f) => f.id)).toEqual(['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'z']); expect(fieldsOf(c, 'p2')).toEqual(made)
  })
})

describe('the order of Today', () => {
  it('is ours until somebody says another one, and what waits is never put away', () => {
    expect(arranged({}, {}).map((p) => p.id)).toEqual(['asks', 'waits', 'site', 'graphs', 'way', 'week', 'projects'])
    const company = put({}, sayOrder(moved(arranged({}, {}), 'projects', -1))), a = arranged(company, {})
    expect(a.map((p) => p.id)).toEqual(['asks', 'waits', 'site', 'graphs', 'way', 'projects', 'week']); expect(a[0]!.from).toBe('company')
    const mine = put({}, sayOrder(a.map((p) => ({ ...p, away: p.id === 'week' || p.id === 'waits' })))), b = arranged(company, mine)
    expect(b.filter((p) => p.away).map((p) => p.id)).toEqual(['week']); expect(b[0]!.from).toBe('mine')
    expect(arranged(company, put(mine, asItWas(), 2))).toEqual(a); expect(arranged(put(company, asItWas(), 2), {}).every((p) => p.from === 'ours')).toBe(true)
  })
})
