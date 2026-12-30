import { describe, expect, it } from 'vitest'
import { drawn } from './drawn'
import { fileLinks } from './blocks'
import { marksOf, seenIn, type Seen } from './marks'
import type { Annex } from './open-annex'

const bold = (seen: Seen[], text: string, page = 1): string[] => marksOf(seen, text, page).map((m) => text.slice(m.from, m.to))

describe('what was found is in bold where it is', () => {
  it('through a cut word, another line and another cell', () => {
    expect(bold([{ page: 1, hit: 'código de clasificación', what: 'code' }], 'Llevará el código de clasifi-\ncación siempre')).toEqual(['código de clasifi-\ncación'])
    expect(bold([{ page: 1, hit: '1 mes', before: '…Plan BIM ', what: 'date' }], 'Otro 1 mes\n1\u2003Plan BIM\u20031 mes')).toEqual(['1 mes'])
  })
  it('of two that are the same, the one with the same words before', () => {
    const t = 'La fianza, 15 días. El modelo, 15 días.'
    expect(marksOf([{ page: 1, hit: '15 días', before: 'El modelo, ', what: 'date' }], t, 1)[0].from).toBe(t.lastIndexOf('15'))
  })
  it('not on another page, nor inside a longer word or name', () => {
    expect(bold([{ page: 2, hit: 'Area', what: 'data' }], 'Area')).toEqual([])
    expect(bold([{ page: 1, hit: 'Area', what: 'data' }], 'Areas, Area_Util y Area')).toEqual(['Area'])
  })
  it('takes the dates, the groups of data and the tables, not only the sentences', () => {
    const a = { kind: 'pdf', title: '', marks: [], loose: [], unread: 0, said: [], dates: [{ page: 1, before: 'en ', hit: '30 días', after: '' }], sets: [{ name: '01_XX_IDENT', properties: ['01_01_OBRA'], page: 2 }], found: [{ from: { sheet: '3', row: 1 }, spec: { name: '', cardinality: 'optional', applicability: [{ kind: 'entity', name: { simpleValue: 'IFCDOOR' } }], requirements: [{ cardinality: 'required', facet: { kind: 'property', propertySet: { simpleValue: 'Pset_DoorCommon' }, baseName: { simpleValue: 'FireExit' } } }] } }] } as unknown as Annex, s = seenIn(a)
    expect([bold(s, 'en 30 días', 1), bold(s, '01_XX_IDENT\n01_01_OBRA\u2003texto', 2), bold(s, 'IfcDoor\u2003Pset_DoorCommon\u2003FireExit', 3)]).toEqual([['30 días'], ['01_XX_IDENT', '01_01_OBRA'], ['IfcDoor', 'Pset_DoorCommon', 'FireExit']])
  })
})

describe('what it could not read', () => {
  const OPS = { save: 1, restore: 2, transform: 3, paintImageXObject: 4, constructPath: 5, paintFormXObjectBegin: 6, paintFormXObjectEnd: 7 }, page = 600 * 800
  const paint = (...l: Array<[number, unknown]>): { fnArray: number[]; argsArray: unknown[] } => ({ fnArray: l.map((x) => x[0]), argsArray: l.map((x) => x[1]) })
  it('a scan is a picture; a logo and the back of a sheet are not', () => {
    expect(drawn(paint([3, [600, 0, 0, 800, 0, 0]], [4, null]), page, OPS)).toBe(true)
    expect(drawn(paint([1, null], [3, [600, 0, 0, 800, 0, 0]], [2, null], [3, [80, 0, 0, 40, 0, 0]], [4, null]), page, OPS)).toBe(false)
    expect(drawn(paint(), page, OPS)).toBe(false)
    expect(drawn(paint(...Array.from({ length: 300 }, (): [number, unknown] => [5, null])), page, OPS)).toBe(true)
  })
  it('fields for links to files, once and without their number', () => {
    expect(fileLinks([{ name: '7', rows: [['', 'EQ_Manual_1', 'URL'], ['', 'EQ_Manual_2', 'URL'], ['', 'EQ_Manual_N…', 'Enlace'], ['', 'EQ_Peso_1', 'Número'], ['', 'EQ_Web', 'URL']] }])).toEqual([{ name: 'EQ_Manual', page: 7 }])
  })
})
