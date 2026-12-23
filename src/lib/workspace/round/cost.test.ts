import { describe, expect, it } from 'vitest'
import { quantityDeltas, type QuantityRow } from '../../compare/quantity-deltas'
import type { ModelSnapshot } from '../../compare/types'
import { createProject, readProjects, setPrices } from '../projects/model'
import { costOf, isCurrency, parsePrice, readPrices, roundCost, moneyText, roughly } from './cost'
import type { PriceList } from './cost-types'
import { emptyModel } from './elements'

const el = (g: string, ifcClass: string, v?: number) => ({ globalId: g, ifcClass, name: null, expressId: 1, attributes: {}, psets: {}, geo: v == null ? null : { h: 'x', c: [0, 0, 0], v } })
const rows = (a: unknown[], b: unknown[]): QuantityRow[] => { const s = (elements: unknown[]): ModelSnapshot[] => [{ id: 's', fileName: 'a.ifc', elements } as unknown as ModelSnapshot]; return quantityDeltas(s(a), s(b)) }
const list = (prices: PriceList['prices'], currency = 'EUR'): PriceList => ({ currency, prices, updated: '' })
const m3 = (price: number) => ({ unit: 'm3' as const, price }), each = (price: number) => ({ unit: 'unit' as const, price })

describe('the cost of a version', () => {
  it('by volume and by unit, and it adds up', () => {
    const c = costOf(rows([el('1', 'IfcWall', 2), el('2', 'IfcWall', 3), el('d', 'IfcDoor')], [el('1', 'IfcWall', 2), el('2', 'IfcWall', 3.333), el('d', 'IfcDoor'), el('e', 'IfcDoor')]), list({ IFCWALL: m3(120.5), IFCDOOR: each(340) }))
    expect(c.lines.map((l) => [l.ifcClass, l.amount, l.why])).toEqual([['IfcDoor', 340, undefined], ['IfcWall', 40.13, undefined]])
    expect([c.total, c.left, c.currency]).toEqual([380.13, 0, 'EUR'])
    expect(costOf(rows([el('1', 'IfcWall', 2)], []), list({ IFCWALL: m3(100) })).total).toBe(-200)
  })
  it('without a price there is no amount, and it is counted', () => {
    const q = rows([el('1', 'IfcWall', 2), el('s', 'IfcSlab', 1)], [el('1', 'IfcWall', 3), el('s', 'IfcSlab', 1)])
    expect(costOf(q, undefined)).toMatchObject({ currency: '', total: null, left: 1, lines: [{ why: 'no-price', amount: null }, { why: 'no-price' }] })
    expect(costOf(q, list({ IFCSLAB: m3(1) }))).toMatchObject({ total: 0, left: 1 })
  })
  it('a volume read in one version and not in the other is not a saving', () => {
    const c = costOf(rows([el('1', 'IfcWall', 2), el('2', 'IfcWall', 8)], [el('1', 'IfcWall', 2), el('2', 'IfcWall')]), list({ IFCWALL: m3(100) }))
    expect(c).toMatchObject({ total: null, left: 1, lines: [{ amount: null, why: 'partly', missing: { before: 0, after: 1 } }] })
    // As many without a volume, but others.
    expect(costOf(rows([el('1', 'IfcWall', 2), el('2', 'IfcWall')], [el('1', 'IfcWall'), el('2', 'IfcWall', 9)]), list({ IFCWALL: m3(100) })).lines[0]).toMatchObject({ amount: null, why: 'partly', missing: { before: 1, after: 1 } })
    // The same one in both: what is said is of the rest.
    expect(costOf(rows([el('1', 'IfcWall', 2), el('2', 'IfcWall')], [el('1', 'IfcWall', 3), el('2', 'IfcWall')]), list({ IFCWALL: m3(100) }))).toMatchObject({ total: 100, left: 0, lines: [{ amount: 100, why: 'partly', missing: { before: 1, after: 1 } }] })
    expect(costOf(rows([el('1', 'IfcWall')], [el('1', 'IfcWall'), el('2', 'IfcWall')]), list({ IFCWALL: m3(100) }))).toMatchObject({ total: null, left: 1, lines: [{ why: 'not-measured' }] })
    // Counted one by one, the volume does not matter.
    expect(costOf(rows([el('1', 'IfcWall')], [el('1', 'IfcWall'), el('2', 'IfcWall', 1)]), list({ IFCWALL: each(5) })).total).toBe(5)
  })
  it('a row saved before the count per version gives no amount when it is partial', () => {
    const old = { ifcClass: 'IfcWall', countBefore: 2, countAfter: 2, volumeBefore: 4, volumeAfter: 2, volumeTotal: 4 }
    expect(costOf([{ ...old, volumeMeasured: 3 }], list({ IFCWALL: m3(10) })).lines[0]).toMatchObject({ amount: null, why: 'partly' })
    expect(costOf([{ ...old, volumeMeasured: 4 }], list({ IFCWALL: m3(10) })).total).toBe(-20)
  })
  it('the same wall written as a standard case is the same wall', () => {
    const c = costOf(rows([el('1', 'IfcWallStandardCase', 2)], [el('1', 'IfcWall', 2)]), list({ IFCWALLSTANDARDCASE: m3(100) }))
    expect(c.lines).toMatchObject([{ ifcClass: 'IfcWall', countBefore: 1, countAfter: 1, amount: 0 }])
  })
  it('rounds as money: half up, no minus zero, no cents in yens', () => {
    const w = (v: number, p: number, cur?: string): number | null => costOf(rows([el('1', 'IfcWall', 3)], [el('1', 'IfcWall', 3 + v)]), list({ IFCWALL: m3(p) }, cur)).total
    expect([w(1, 1.005), w(-1, 1.005), w(0.001, 1), w(1, 1234.5, 'JPY')]).toEqual([1.01, -1.01, 0, 1235])
    expect(Object.is(w(0, 5), 0)).toBe(true)
  })
  it('new ids and a moved origin do not matter; lines that were not read do', () => {
    const q = rows([el('1', 'IfcWall', 2)], [el('9', 'IfcWall', 3)]), model = { ...emptyModel(null), guidRegenerated: true, originShift: [10, 0, 0] as [number, number, number], byKind: { type_changed: 2 } }, p = list({ IFCWALL: m3(10) })
    expect(roundCost({ model, quantities: q }, p)).toMatchObject({ cost: { total: 10 }, why: null, retyped: 2 })
    expect(roundCost({ model: { ...model, notCompared: { ...model.notCompared, unreadable: 1 } }, quantities: q }, p)).toMatchObject({ cost: null, why: 'unreadable' })
    expect(roundCost({ model: emptyModel('other-model'), quantities: q }, p)).toMatchObject({ cost: null, why: 'no-model' })
    expect(roundCost({ model, quantities: null }, p)).toMatchObject({ cost: null, why: 'no-model' })
  })
})

describe('prices', () => {
  it('as people write them, and never a guess', () => {
    const v = (t: string): unknown => { const p = parsePrice(t); return p.ok ? p.value : p.why }
    for (const [t, want] of Object.entries({
      '1.234,56': 1234.56, '1,234.56': 1234.56, '12,5': 12.5, '12.5': 12.5, '0': 0, '1234': 1234, '1.234.567': 1234567, '1,234,567.8': 1234567.8, '0,125': 0.125, '1234,567': 1234.567, '1 234,56 €': 1234.56, '€ 12.50': 12.5, '12 EUR': 12, "1'234.50": 1234.5, '1\u202f234': 1234, '１２，５': 12.5,
      '1.234': 'ambiguous', '1,234': 'ambiguous', '12.345': 'ambiguous', '': 'empty', ' € ': 'empty',
      '-5': 'not-a-price', 'abc': 'not-a-price', '1e5': 'not-a-price', '12,34,56': 'not-a-price', '1.2.3': 'not-a-price', '1.234,56,7': 'not-a-price', '12 34': 'not-a-price', '5,': 'not-a-price', ',5': 'not-a-price', 'Infinity': 'not-a-price', '1,23.456': 'not-a-price', '999999999999': 'too-big',
    })) expect([t, v(t)]).toEqual([t, want])
  })
  it('only what is a price is kept', () => {
    expect([isCurrency('EUR'), isCurrency('eur'), isCurrency('€'), isCurrency('XQQ')]).toEqual([true, false, false, false])
    expect(readPrices({ currency: 'EUR', updated: 5, prices: { IfcWallStandardCase: { unit: 'm3', price: 5, x: 1 }, IFCDOOR: each(-1), IFCSLAB: m3(NaN), IFCBEAM: m3(1e12), IFCROOF: { unit: 'm2', price: 1 }, constructor: each(1) } })).toEqual({ currency: 'EUR', updated: '', prices: { IFCWALL: m3(5) } })
    for (const bad of [null, 'x', {}, { currency: 'EUR' }, { currency: 'EUR', prices: {} }, { currency: 'nope', prices: { IFCWALL: m3(1) } }]) expect(readPrices(bad)).toBeNull()
  })
  it('live in the project, which reads the same without them', () => {
    const [l, p] = createProject([], { name: 'Hall', check: { kind: 'profile', id: 'basic' } }, 'a'), again = (x: unknown): unknown => JSON.parse(JSON.stringify(readProjects(JSON.parse(JSON.stringify({ projects: x })))))
    expect(again(l)).toEqual(JSON.parse(JSON.stringify(l)))
    expect('prices' in readProjects({ projects: JSON.parse(JSON.stringify(l)) as unknown })[0]).toBe(false)
    const priced = setPrices(l, p!.id, list({ IFCWALL: m3(5) }), 'b')
    expect(priced[0]).toMatchObject({ updated: 'b', prices: { currency: 'EUR', updated: 'b' } })
    expect(again(priced)).toEqual(JSON.parse(JSON.stringify(priced)))
    expect(setPrices(priced, p!.id, null)[0].prices).toBeUndefined()
    expect(readProjects({ projects: [{ ...priced[0], prices: { currency: 'EUR', prices: 'x' } }] })[0]).toMatchObject({ name: 'Hall', prices: undefined })
  })
})

describe('an estimate, as it is said', () => {
  it('has three figures and no cents', () => {
    expect([-1636.14, 250, 85.4, 4.37, 0.4, 0, -12345.6, 1e8].map(roughly)).toEqual([-1640, 250, 85, 4, 0.4, 0, -12300, 1e8])
    expect([moneyText(-1636.14, 'EUR', 'es'), moneyText(250.4, 'EUR', 'es'), moneyText(0, 'EUR', 'es'), moneyText(-1234567, 'JPY', 'en')].map((x) => x.replace(/\u00a0/g, ' '))).toEqual(['−1640 €', '+250 €', '0 €', '−¥1,230,000'])
  })
})
