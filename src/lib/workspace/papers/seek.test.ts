import { describe, expect, it } from 'vitest'
import { plainAmount, ready, seek, wantsOf, type Texts } from './seek'
import { dataOf, EMPTY, leftOut, pass, sorted, type Item } from './items'
import { textWith, TEXT_PAGES } from './texts'

const text = (...pages: string[]): Texts => ({ pages: pages.map((p) => ready(p)), of: pages.length, cut: false })
const find = (t: Texts, q: string) => seek([], t, wantsOf(q))
const one = text('Suministros del Norte\nAlbarán AT-2291  Fecha 04/03/2026\nTOTAL: 1.081,74 €', 'Hormigón HA-25 para la cimentación\nImporte 1 334,00')

describe('finding a paper by what it says', () => {
  it('finds a word without its accents, and says the page and the line', () => {
    expect(find(one, 'hormigon cimentacion')).toMatchObject({ in: ['text'], page: 2, line: 'Hormigón HA-25 para la cimentación' })
    expect(find(one, 'ladrillo')).toBeNull(); expect(find(one, 'hormigon ladrillo')).toBeNull()
  })
  it.each(['1.081,74', '1081,74', '1081.74', '1,081.74', '1081', '1.081', '1081,7'])('finds the amount typed as %s', (q) => { const h = find(one, q); expect(h).toMatchObject({ page: 1 }); expect(h!.line).toContain('1.081,74') })
  it('an amount written another way is found by how it begins, never by its middle', () => { expect(find(one, '81.74')).toBeNull(); expect(find(one, '1082')).toBeNull() })
  it('thousands with a space are one amount', () => { expect(find(one, '1334,00')).toMatchObject({ page: 2 }) })
  it.each(['AT2291', 'at-2291', 'AT 2291', 'at/2291'])('finds the number typed as %s', (q) => { expect(find(one, q)).toMatchObject({ page: 1 }) })
  it('what is known of it goes before its text, and all that is looked for has to be there', () => {
    const f = [{ in: 'supplier' as const, r: ready('Suministros del Norte') }]
    expect(seek(f, one, wantsOf('norte'))).toEqual({ in: ['supplier'] }); expect(seek(f, one, wantsOf('norte cimentacion'))).toMatchObject({ in: ['supplier', 'text'], page: 2 }); expect(seek(f, null, wantsOf('norte cimentacion'))).toBeNull()
  })
  it('gives back how it is written there, to look for it when it is open', () => { expect(find(one, '1081.74')!.as).toBe('1.081,74') })
  it('a sheet says its name', () => { expect(seek([], { pages: [ready('a'), ready('Pilares  12', true)], names: ['Uno', 'Dos'], of: 2, cut: false }, wantsOf('pilares'))).toMatchObject({ sheet: 'Dos' }) })
  it('reads an amount in every way of writing it', () => { expect(['1.081,74', '1,081.74', "1'081.74", '1081', '1.081', '1.234.567', 'x', '1.08'].map(plainAmount)).toEqual(['1081.74', '1081.74', '1081.74', '1081', '1081', '1234567', '', '1.08']) })
  it('says when not all of it was read, and that a picture has no words', () => {
    expect(textWith(Array.from({ length: TEXT_PAGES }, () => 'a'), TEXT_PAGES)).not.toHaveProperty('cut'); expect(textWith(Array.from({ length: TEXT_PAGES }, () => 'a'), 412)).toMatchObject({ cut: true, of: 412 }); expect(textWith(['', ' '], 2)).toMatchObject({ none: 'letters' })
  })
})

const item = (id: string, note: Parameters<typeof dataOf>[1], more: Partial<Item> = {}): Item => ({ id, name: id, file: `${id}.pdf`, added: '2026-01-01', by: '', bytes: 1, shape: 'pdf', data: dataOf({}, note), folder: '', labels: [], pin: '', tint: '', sign: '', star: false, places: [], old: false, trade: '', ...more })
const m = (v: number) => ({ v, money: 'EUR', from: { page: 1, box: [0, 0, 1, 1] as [number, number, number, number], text: '' } })

describe('an amount without taxes is not one with them', () => {
  const all = [item('with', { is: 'note', total: m(500) } as never), item('net', { is: 'note', net: m(1358) } as never), item('none', { is: 'note' } as never), item('credit', { is: 'note', kind: 'credit', total: m(-90) } as never)], names = new Map<string, string>()
  const by = (...terms: never[]) => ({ ...EMPTY, terms })
  it('a filter by amount compares only the ones with taxes, and says how many it leaves out', () => {
    const f = by({ k: 'min', v: 400 } as never); expect(all.filter((i) => pass(i, f, '', names)).map((i) => i.id)).toEqual(['with']); expect(leftOut(all, f, '', names)).toEqual({ bare: 1, net: 1, dayless: 0 })
    expect(all.filter((i) => pass(i, by({ k: 'net' } as never), '', names)).map((i) => i.id)).toEqual(['net']); expect(all.filter((i) => pass(i, by({ k: 'bare' } as never), '', names)).map((i) => i.id)).toEqual(['none'])
  })
  it('in order of amount they go after the others, and the ones without any go last', () => { expect(sorted([...all].reverse(), 'total').map((i) => i.id)).toEqual(['with', 'credit', 'net', 'none']) })
  it('is found by its kind', () => { expect(all.filter((i) => pass(i, by({ k: 'paper', v: 'credit' } as never), '', names)).map((i) => i.id)).toEqual(['credit']) })
})
