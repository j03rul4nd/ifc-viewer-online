import { describe, expect, it } from 'vitest'
import type { Row } from '../../evidence/rows'
import { dataOf, EMPTY, groupsOf, hasTerm, pass, properNames, readFilter, sorted, tradeIn, without, withTerm, wrote, type Item } from './items'
import { named, nextTint, readOrder, sayLabel } from './order'

const item = (id: string, x: Partial<Item> = {}): Item => ({ id, name: `${id}.pdf`, file: `${id}.pdf`, added: `2026-01-0${id.length}`, by: 'Ana', bytes: 1, shape: 'pdf', data: { money: '' }, folder: '', labels: [], pin: '', tint: '', sign: '', star: false, places: [], old: false, trade: '', ...x })
const note = (supplier: string, number: string, day: string, total?: number): Item['data'] => ({ supplier: { v: supplier, by: 'paper' }, number: { v: number, by: 'paper' }, day: { v: day, by: 'paper' }, ...(total === undefined ? {} : { total: { v: total, by: 'paper' as const } }), money: 'EUR' })
const line = (at: string, set: object, more: object = {}): object => ({ id: at + JSON.stringify(set), at, by: 'Ana', from: 'person', set, ...more })
const row = (id: string, kind: string, ...said: object[]): Row => ({ v: 1, id, projectId: 'p', kind, said }) as unknown as Row

describe('what is said of the papers', () => {
  it('two that put a label at once lose none, and the last name counts', () => {
    const rows = [row('paperlabel:a', 'paperlabel', line('1', { name: 'Paid', tint: 'green' })), row('paperlabel:b', 'paperlabel', line('1', { name: 'Wrong', tint: 'red' })), row('paperlabel:c', 'paperlabel', line('1', { name: 'Old', tint: 'red' }), line('2', { gone: true })),
      row('paper:x', 'paper', line('1', { 'l:paperlabel:a': true }), line('1b', { 'l:paperlabel:b': true, 'l:paperlabel:c': true }), line('2', { name: 'One.pdf' }), line('3', { name: 'Two.pdf' }), line('4', { name: 'Three.pdf' }, { undone: '5' }), line('6', { folder: 'paperfolder:gone' }))]
    const o = readOrder(rows, 'Ana'); expect(o.of('x')).toMatchObject({ name: 'Two.pdf', labels: ['paperlabel:a', 'paperlabel:b'], folder: '' }); expect(o.labels.map((l) => l.name)).toEqual(['Paid', 'Wrong'])
    expect(sayLabel(['x'], 'paperlabel:a', false)).toEqual([{ id: 'paper:x', kind: 'paper', set: { 'l:paperlabel:a': false } }]); expect(nextTint([{ tint: 'blue' }])).toBe('teal')
  })
  it('a star is of who put it', () => { const rows = [row('paperstar:Ana:x', 'paperstar', line('1', { who: 'Ana', paper: 'x', on: true })), row('paperstar:Pau:y', 'paperstar', line('1', { who: 'Pau', paper: 'y', on: true }))]; expect([...readOrder(rows, 'Ana').stars]).toEqual(['x']) })
  it('a name keeps the ending of its file', () => { expect([named('Factura', 'a.pdf'), named(' Factura.PDF ', 'a.pdf'), named('  ', 'a.pdf'), named('a/b', 'x.pdf'), named('.pdf', 'x.pdf')]).toEqual(['Factura.pdf', 'Factura.pdf', '', 'a-b.pdf', '']) })
})
describe('looking for them', () => {
  const l = [item('a', { data: note('Áridos Montcau, S.L.', 'A-1', '2026-03-04', 60.48), labels: ['L1'] }), item('bb', { data: note('ÁRIDOS MONTCAU, S.L.', 'A-2', '2026-05-01'), star: true }), item('ccc', { name: 'plano.dwg', shape: 'other', places: ['Task 1'], by: 'Pau' })], names = new Map([['L1', 'Pagado']])
  const go = (f: Parameters<typeof pass>[1]): string[] => l.filter((i) => pass(i, f, 'Ana', names)).map((i) => i.id)
  it('by a word, an amount, a day, a label; of one kind any, of several all', () => {
    expect(go({ text: 'montcau', terms: [] })).toEqual(['a', 'bb']); expect(go({ text: '60,48', terms: [] })).toEqual(['a']); expect(go({ text: '04/03/2026', terms: [] })).toEqual(['a']); expect(go({ text: 'pagado', terms: [] })).toEqual(['a'])
    expect(go({ text: '', terms: [{ k: 'kind', v: 'pdf' }, { k: 'kind', v: 'other' }] })).toEqual(['a', 'bb', 'ccc']); expect(go({ text: '', terms: [{ k: 'supplier', v: 'Áridos Montcau S.L.' }, { k: 'from', v: '2026-04-01' }] })).toEqual(['bb']); expect(go({ text: '', terms: [{ k: 'supplier', v: '' }] })).toEqual(['ccc'])
    expect(go({ text: '', terms: [{ k: 'loose' }] })).toEqual(['a', 'bb']); expect(go({ text: '', terms: [{ k: 'mine' }] })).toEqual(['a', 'bb']); expect(go({ text: '', terms: [{ k: 'min', v: 10 }] })).toEqual(['a'])
  })
  it('a filter is one of each limit, and what is kept of it comes back', () => { const f = withTerm(withTerm(EMPTY, { k: 'from', v: '1' }), { k: 'from', v: '2' }); expect(f.terms).toEqual([{ k: 'from', v: '2' }]); expect(readFilter(wrote(f))).toEqual(f); expect(readFilter('x')).toBeNull(); expect(hasTerm(without(f, { k: 'from', v: '2' }), { k: 'from', v: '2' })).toBe(false) })
  it('folders make themselves, one for each supplier however it is written, and what is not known goes last', () => { expect(groupsOf(l, 'supplier', { folders: [] })).toMatchObject([{ name: 'Áridos Montcau, S.L.', n: 2 }, { v: '', n: 1 }]); expect(groupsOf(l, 'month', { folders: [] }).map((g) => g.v)).toEqual(['2026-05', '2026-03', '']); expect(sorted(l, 'day').map((i) => i.id)).toEqual(['bb', 'a', 'ccc']) })
  it('a discipline only when a word says it', () => { expect(['Puertas y ventanas.xlsx', 'HV-ARQ-ZZ-M3-S-001.pdf', 'Planta estructura.pdf', 'A.pdf', 'Instalación eléctrica.pdf'].map(tradeIn)).toEqual(['', 'S', 'S', '', 'E']) })
  it('puts the names in order, each one once, and leaves the ones that say too little', () => {
    const m = [item('a', { data: note('Áridos Montcau, S.L.', 'A/1', '2026-03-04') }), item('bb', { data: note('Áridos Montcau, S.L.', 'A/1', '2026-03-04') }), item('ccc')]
    expect(properNames(m, m).map((x) => x.to)).toEqual(['2026-03-04 Áridos Montcau A-1.pdf', '2026-03-04 Áridos Montcau A-1 (2).pdf'])
  })
  it('a person goes over the paper, and where it was read is still known', () => {
    const read = { is: 'note' as const, number: { v: '1', sure: true, page: 1, box: [0, 0, 1, 1] as [number, number, number, number] } }
    expect(dataOf({}, read).number).toMatchObject({ v: '1', by: 'paper' }); expect(dataOf({ number: '2' }, read).number).toMatchObject({ v: '2', by: 'person', from: { v: '1' } }); expect(dataOf({ number: '' }, read).number).toBeUndefined()
  })
})
