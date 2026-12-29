// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { ModelSnapshot, SnapElement } from '../../compare/types'
import type { Delivery, Project } from '../projects/model'
import { dataIn, dataNamed, dataOfCheck, dataOfRule, mentionsIn, wellKnown, type About } from './about'
import { dataFrom, readFrom } from './read'
import { dataSentence } from './words'

const el = (globalId: string, o: Partial<SnapElement> = {}): SnapElement => ({ expressId: 1, ifcClass: 'IFCWALL', globalId, name: 'W', attributes: { Tag: '77' }, psets: {}, ...o })
const snap = (...elements: SnapElement[]): ModelSnapshot => ({ id: 's', fileName: 'a.ifc', schema: 'IFC4', projectGid: null, capturedAt: 0, sourceBytes: 1, geometry: true, unreadable: 0, elements })
const project = { id: 'p' } as Project, delivery = { id: 'd' } as Delivery, of = (n: string): About => ({ kind: 'element', project, delivery, el: { g: n, n, c: 'IfcWall' } })

describe('what the file says of an element', () => {
  it('says what is written and only that', () => {
    const r = readFrom(snap(el('a', { typeName: 'Brick', materials: ['Clay', ' ', 'Clay'], storey: 'L1', psets: { Pset_WallCommon: { FireRating: 'EI 60', IsExternal: ' ' }, Empty: {} }, classifications: [{ system: 'Uniclass', value: 'EF_25' }] })), 'a')
    expect(r).toMatchObject({ is: 'here', twins: 0, type: 'Brick', materials: ['Clay'], storey: 'L1', tag: '77', count: 2, classes: ['EF_25 · Uniclass'], size: null })
    expect(r.is === 'here' && r.groups).toEqual([{ set: 'Pset_WallCommon', rows: [{ name: 'FireRating', value: 'EI 60' }, { name: 'IsExternal', value: null }] }])
  })
  it('one that is not there is gone, and one whose code is on several says so', () => { expect(readFrom(snap(el('a')), 'b')).toEqual({ is: 'gone' }); expect(readFrom(snap(el('a'), el('a')), 'a')).toMatchObject({ twins: 1 }) })
  it('measures on the plan only what stands straight: the box of the others is not their size', () => {
    const size = (x?: [number, number, number]) => { const r = readFrom(snap(el('a', { geo: { h: '', c: [0, 0, 0], s: [0.2, 3, 5], ...(x ? { x } : {}) } })), 'a'); return r.is === 'here' ? r.size : null }
    expect(size()).toEqual({ plan: { long: 5, short: 0.2 }, tall: 3 }); expect(size([0, 0, -1])).toEqual({ plan: { long: 5, short: 0.2 }, tall: 3 }); expect(size([0.7, 0, 0.7])).toEqual({ plan: null, tall: 3 })
  })
})
describe('a piece of data', () => {
  const P = (v: string | null | undefined): Pick<SnapElement, 'psets'> => ({ psets: { Pset_WallCommon: v === undefined ? {} : { FireRating: v } } }), s = snap(el('a', P(null)), el('b', P('EI 60')), el('c', P('EI 60')), el('d', P('EI 90')), el('e', P(undefined)), el('f', { ifcClass: 'IFCDOOR', ...P('EI 30') }))
  it('empty is not the same as not there, and the others are the ones of its class', () => {
    expect(dataFrom(s, 'a', 'FireRating', 'Pset_WallCommon')).toEqual({ is: 'here', here: { state: 'empty', set: 'Pset_WallCommon' }, others: { n: 4, without: 1, top: [{ value: 'EI 60', n: 2 }, { value: 'EI 90', n: 1 }] } })
    expect(dataFrom(s, 'e', 'firerating')).toMatchObject({ here: { state: 'missing' } }); expect(dataFrom(s, 'b', 'FireRating')).toMatchObject({ here: { state: 'value', value: 'EI 60', set: 'Pset_WallCommon' } }); expect(dataFrom(s, 'z', 'x')).toEqual({ is: 'gone' })
  })
  it('the name of the element is a datum too', () => { expect(dataFrom(s, 'a', 'Name')).toMatchObject({ here: { state: 'value', value: 'W' } }); expect(dataFrom(s, 'a', 'Material')).toMatchObject({ here: { state: 'empty' } }) })
  it('is told from its group', () => { expect(dataNamed('Pset_WallCommon.FireRating')).toEqual({ set: 'Pset_WallCommon', name: 'FireRating' }); expect(dataNamed('Name')).toEqual({ name: 'Name' }); expect(dataNamed('No. of doors')).toEqual({ name: 'No. of doors' }) })
})
describe('the things that a sentence names', () => {
  it('each one once, whole words, the longest first', () => {
    const l = mentionsIn('Pilar 30 is over Pilar 3 and Pilar 3', [['Pilar 3', of('3')], ['Pilar 30', of('30')]])
    expect(l.map((b) => (typeof b === 'string' ? b : `[${b.text}]`)).join('')).toBe('[Pilar 30] is over [Pilar 3] and Pilar 3')
  })
  it('with nothing to press it is the same sentence', () => { expect(mentionsIn('Nothing here', [['x', of('x')], ['Thing', of('t')]])).toEqual(['Nothing here']); expect(mentionsIn('', [])).toEqual(['']) })
  it('in a language without spaces it is found too', () => { expect(mentionsIn('壁W1が梁と', [['壁W1', of('w')]])).toHaveLength(2) })
})

describe('the data that a sentence names', () => {
  it('finds the ones of the standard, and only whole words', () => {
    expect(dataIn('3 doors have no FireRating').map((x) => x[0])).toEqual(['FireRating']); expect(dataIn('MyFireRating2 and LongNames')).toEqual([]); expect(dataIn('Pset_WallCommon.IsExternal is empty')[0][1]).toMatchObject({ kind: 'data', name: 'IsExternal', set: 'Pset_WallCommon' })
  })
  it('takes the ones that whoever wrote it knows, and the set when there is only one', () => {
    expect(dataIn('“No. of doors” is empty', undefined, ['No. of doors', 'Other'])).toEqual([['No. of doors', { kind: 'data', name: 'No. of doors' }]]); expect(dataIn('FireRating in Pset_DoorCommon')[0][1]).toMatchObject({ set: 'Pset_DoorCommon' })
  })
  it('every well-known name has its sentence', () => { for (const n of wellKnown) expect(dataSentence('en', n), n).toBeTruthy() })
})
it('a rule says which piece of data it asks for, and one of an element or a classification none', () => {
  expect(dataOfRule({ type: 'requiredProperty', property: 'IsExternal', pset: 'Pset_WallCommon' })).toEqual({ kind: 'data', name: 'IsExternal', set: 'Pset_WallCommon' }); expect(dataOfRule({ type: 'entityExists' })).toBeNull()
})
it('what a check looks at has its sentence', () => { for (const id of ['RULE_MISSING_MATERIAL', 'RULE_MISSING_TYPE', 'RULE_MISSING_CLASSIFICATION', 'RULE_DUPLICATE_GUID', 'RULE_EMPTY_LONGNAME']) expect(dataSentence('en', dataOfCheck(id)!.name), id).toBeTruthy(); expect(dataOfCheck('RULE_EMPTY_NAME')).toBeNull() })
