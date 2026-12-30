import { describe, expect, it } from 'vitest'
import { checkSpec } from './ids-engine'
import { exceptComment, exceptOfComment, readExcept } from './ids-except'
import { parseIds } from './ids-parser'
import { writeIds } from './ids-writer'
import { sayer } from './ids-say'
import { IdsDocumentSchema } from '../worker-schemas'
import type { IdsElement, IdsExceptCondition, IdsSpecification } from './ids-types'

const is = (simpleValue: string) => ({ simpleValue })
const door = (n: number, storey: string | null, psets: IdsElement['psets'] = {}): IdsElement => ({ expressId: n, ifcClass: 'IFCDOOR', name: `D${n}`, globalId: `g${n}`, attributes: { Name: `D${n}`, GlobalId: `g${n}` }, psets, storey })
const spec = (except?: IdsExceptCondition[][]): IdsSpecification => ({
  name: 'Fire', cardinality: 'required', applicability: [{ kind: 'entity', name: is('IFCDOOR') }],
  requirements: [{ facet: { kind: 'property', propertySet: is('Pset_DoorCommon'), baseName: is('FireRating') }, cardinality: 'required' }], ...(except ? { except } : {}),
})
const rated = { Pset_DoorCommon: { FireRating: 'EI30' } }
const all = [door(1, 'Basement'), door(2, 'Basement', rated), door(3, 'Ground', rated), door(4, 'Ground')]
const basement: IdsExceptCondition = { kind: 'storey', name: is('Basement') }

describe('that there has to be one', () => {
  it('is said with what is asked of them, and only when it is required', () => {
    const say = sayer('es')
    expect(say(spec())).toMatchObject({ least: 'Tiene que haber al menos uno' }); expect(say(spec()).must.join()).not.toContain('al menos')
    expect(say({ ...spec(), cardinality: 'optional' }).least).toBeUndefined()
    // Asked for nothing else, it is what it asks.
    expect(say({ ...spec(), requirements: [] })).toMatchObject({ must: ['Tiene que haber al menos uno'] }); expect(say({ ...spec(), requirements: [] }).least).toBeUndefined()
  })
})

describe('exceptions', () => {
  it('leave out what they name, which neither passes nor fails, and say how many', () => {
    expect(checkSpec(spec(), all)).toMatchObject({ applicableCount: 4, passedCount: 2, failedCount: 2 })
    expect(checkSpec(spec(), all)).not.toHaveProperty('leftOut')
    expect(checkSpec(spec([[basement]]), all)).toMatchObject({ status: 'fail', applicableCount: 2, passedCount: 1, failedCount: 1, leftOut: 2 })
  })
  it('a group asks for all its conditions, and any group is enough', () => {
    const named: IdsExceptCondition = { kind: 'attribute', name: is('GlobalId'), value: { restriction: { enumeration: ['g1', 'g4'] } } }
    expect(checkSpec(spec([[basement, named]]), all).leftOut).toBe(1)
    expect(checkSpec(spec([[basement], [named]]), all)).toMatchObject({ leftOut: 3, status: 'pass', passedCount: 1 })
  })
  it('an element without a known storey is still checked', () => {
    expect(checkSpec(spec([[basement]]), [door(9, null)])).toMatchObject({ status: 'fail', failedCount: 1 })
    expect(checkSpec(spec([[{ kind: 'storey', name: { restriction: { pattern: '.*' } } }]]), [door(9, null)]).leftOut).toBeUndefined()
  })
  it('all left out: nothing to check, and not "the model has none"', () => {
    expect(checkSpec(spec([[basement]]), [door(1, 'Basement')])).toMatchObject({ status: 'na', leftOut: 1, failedCount: 0 })
    expect(checkSpec(spec([[basement]]), [])).toMatchObject({ status: 'fail', failedCount: 1 })
  })
  it('also work for what must not be in the model', () => {
    const none: IdsSpecification = { ...spec([[basement]]), cardinality: 'prohibited', requirements: [] }
    expect(checkSpec(none, all)).toMatchObject({ failedCount: 2, leftOut: 2 })
  })
  it('an empty group leaves nobody out', () => { expect(checkSpec(spec([[]]), all).leftOut).toBeUndefined() })
})

describe('in the file', () => {
  // Hyphens, quotes, angle brackets and a negative number: what could break a comment or its content.
  const hard: IdsExceptCondition[][] = [[{ kind: 'storey', name: is('P--1 -> "<b>" --- &') }, { kind: 'property', propertySet: is('A'), baseName: is('H'), value: { restriction: { base: 'xs:double', minInclusive: -5, maxExclusive: 1.5 } } }]]
  it('comes back the same', () => {
    expect(exceptComment(hard).slice(4, -3)).not.toContain('--')
    const xml = writeIds({ title: 't', specifications: [spec(hard), spec()] })
    const back = parseIds(xml).specifications
    expect(back[0].except).toEqual(hard)
    expect(back[1]).not.toHaveProperty('except')
  })
  it('reaches the worker whole', () => {
    expect(IdsDocumentSchema.parse({ specifications: [spec(hard)] }).specifications[0].except).toEqual(hard)
  })
  it('one not understood leaves nobody out', () => {
    expect(exceptOfComment(' just a note ')).toBeNull()
    expect(exceptOfComment(' ifc-viewer-online except [[{"kind":"storey"}]] ')).toEqual([])
    expect(exceptOfComment(' ifc-viewer-online except [[ ')).toEqual([])
    // Half of it cannot be read: leaving out by the other half would leave out more.
    expect(readExcept([[basement, { kind: 'room', name: is('x') }]])).toBeNull()
    expect(readExcept([[{ kind: 'property', propertySet: is('A'), baseName: is('B'), value: { restriction: { pattern: 3 } } }]])).toBeNull()
  })
  it('is said in the sentence of the rule', () => {
    expect(sayer('es')(spec([[basement]])).who).toBe('Puertas, salvo Planta: Basement')
    expect(sayer('de')(spec([[basement]])).who).toContain('außer Geschoss')
  })
})
