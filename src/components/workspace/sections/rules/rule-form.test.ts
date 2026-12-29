import { describe, expect, it } from 'vitest'
import type { EirRule } from '../../../../lib/eir/eir-types'
import type { IdsSpecification } from '../../../../lib/ids/ids-types'
import { IDS_EXAMPLES } from '../../../../lib/ids/ids-examples'
import { parseIds } from '../../../../lib/ids/ids-parser'
import { ASKS, askSpecs } from '../../../../lib/requirements/asks/asks'
import { ready, SOURCES } from '../../../../lib/requirements/asks/sources'
import { emptyForm, emptyRow, formOf, missingIn, numberOf, ruleOf, staleTitle } from './rule-form'
import { ruleOfSpec, TEMPLATES } from './rules-lib'
import { isWhole, specOf } from './whole-rule'

const is = (simpleValue: string) => ({ simpleValue })
/** What is checked: everything but the severity mark that travels in the number. */
const checks = (r: EirRule): unknown => { const { identifier: _, ...s } = specOf(r)!; return s }
const opened = (r: EirRule): EirRule => ruleOf(formOf(r), r)!

describe('opening a rule and saving it changes nothing', () => {
  it('the templates', () => { for (const t of TEMPLATES) for (const r of t.profile.rules) expect(checks(opened(r))).toEqual(checks(r)) })
  it('the examples and what clients usually ask', () => {
    const specs = [...IDS_EXAMPLES.flatMap((e) => parseIds(e.xml).specifications), ...ASKS.flatMap((a) => askSpecs(a, 'IFC4', { set: 'X', properties: 'a,b', system: 'Uniclass 2015', example: 'P01', values: 'EI30,EI60' }, a.id)), ...SOURCES.filter(ready).flatMap((s) => s.make?.('IFC4') ?? [])]
    expect(specs.length).toBeGreaterThan(25)
    for (const s of specs) { const r = ruleOfSpec(s); expect(checks(opened(r))).toEqual(checks(r)); expect(opened(r).id).toBe(r.id) }
  })
  it('what the form cannot show, and what we could not read', () => {
    const s: IdsSpecification = {
      name: 'Odd', cardinality: 'required', ifcVersions: ['IFC4'], identifier: 'A-7', unread: { applicability: [], requirements: ['geometry'] },
      applicability: [{ kind: 'entity', name: { restriction: { pattern: 'IFC.*WALL.*' } } }, { kind: 'partOf', relation: 'IFCRELAGGREGATES' }],
      requirements: [{ facet: { kind: 'property', propertySet: is('A'), baseName: is('B'), dataType: 'IFCLABEL', value: { restriction: { base: 'xs:string', minLength: 3, maxLength: 9 } } }, cardinality: 'optional' }],
    }
    const r = { ...ruleOfSpec(s), except: [[{ kind: 'storey', name: is('P1') }]], tags: ['x'], note: 'why', quote: { file: 'a.pdf', page: 3, text: 'must' } } as EirRule
    expect(opened(r)).toEqual(r)
    expect(formOf(r)).toMatchObject({ classes: [], about: { kind: 'entity' }, when: [{ kind: 'raw' }], need: [{ kind: 'raw', how: 'optional' }] })
  })
})

describe('changing one', () => {
  const rule = ruleOfSpec({ name: 'Fire', cardinality: 'optional', applicability: [{ kind: 'entity', name: is('IFCDOOR') }], requirements: [{ facet: { kind: 'property', propertySet: is('Pset_DoorCommon'), baseName: is('FireRating') }, cardinality: 'required' }] })
  it('an exception and a tag stay with it', () => {
    const f = formOf(rule)
    const r = ruleOf({ ...f, except: [[{ ...emptyRow('storey'), values: ['Basement'] }]], tags: [' fire ', 'FIRE'], note: ' car park ' }, rule)!
    expect(r).toMatchObject({ id: rule.id, except: [[{ kind: 'storey', name: is('Basement') }]], tags: ['fire'], note: 'car park' })
    expect(specOf(r)!.except).toHaveLength(1)
    // And they can be taken out again.
    expect(ruleOf({ ...formOf(r), except: [], tags: [], note: '' }, r)).toEqual(rule)
  })
  it('several classes, several values and a number with a comma', () => {
    const f = { ...formOf(rule), classes: ['IfcDoor', 'IfcWindow'], need: [{ ...emptyRow(), how: 'required' as const, set: 'Pset_X', name: 'U', test: 'max' as const, values: ['1,4'] }] }
    const r = ruleOf(f, rule)!
    expect(isWhole(r)).toBe(true)
    expect(specOf(r)).toMatchObject({ applicability: [{ name: { restriction: { enumeration: ['IFCDOOR', 'IFCWINDOW'] } } }], requirements: [{ facet: { value: { restriction: { maxInclusive: 1.4 } } } }] })
    expect(checks(opened(r))).toEqual(checks(r))
  })
  it('a muted rule stays muted', () => { const m = { ...rule, severity: 'ignored' } as EirRule; expect(ruleOf(formOf(m), m)!.severity).toBe('ignored') })
  it('"there must be none" asks for nothing else', () => {
    expect(specOf(ruleOf({ ...formOf(rule), count: 'prohibited' }, rule)!)).toMatchObject({ cardinality: 'prohibited', requirements: [] })
  })
})

describe('the name in the reports', () => {
  const form = (title: string, value: string) => ({ ...emptyForm(), title, classes: ['IfcWall'], need: [{ ...emptyRow(), how: 'required' as const, set: 'Pset_WallCommon', name: 'FireRating', test: 'is' as const, values: [value] }] })
  it('does not go on saying the old value', () => {
    const was = form('Walls → Fire resistance: EI60', 'EI60'); expect(staleTitle(was, { ...was, need: form('', 'REI60').need })).toBe(true)
    // Somebody named it, with the value in it: it is not true any more either.
    const named = form('Fire EI60 of the client', 'EI60'); expect(staleTitle(named, { ...named, need: form('', 'REI60').need })).toBe(true)
    // REI60 is not EI60.
    const other = form('Fire REI60', 'EI60'); expect(staleTitle(other, { ...other, need: form('', 'EI90').need })).toBe(false)
  })
  it('stays when it is still true, and when only a tag changes', () => {
    const named = form('Fire of the client', 'EI60'); expect(staleTitle(named, { ...named, need: form('', 'REI60').need })).toBe(false)
    const auto = form('Walls → Fire resistance: EI60', 'EI60'); expect(staleTitle(auto, { ...auto, tags: ['fire'], note: 'x' })).toBe(false)
    expect(staleTitle(auto, { ...auto, classes: ['IfcWall', 'IfcSlab'] })).toBe(true)
  })
})

describe('a new one', () => {
  it('says what is missing, one thing at a time', () => {
    const f = emptyForm()
    expect(missingIn(f)).toBe('about')
    f.classes = ['IfcWall']; expect(missingIn(f)).toBe('need')
    f.need[0].name = 'IsExternal'; expect(missingIn(f)).toBeNull()
    f.when = [{ ...emptyRow(), name: 'H', test: 'min', values: ['tall'] }]; expect(missingIn(f)).toBe('when')
    f.when = []; f.except = [[]]; expect(missingIn(f)).toBe('except')
    f.except = []; f.need = []; expect(missingIn(f)).toBe('need')
    f.count = 'required'; expect(missingIn(f)).toBeNull()
    expect(ruleOf(emptyForm())).toBeNull()
  })
  it('numbers as people write them', () => {
    expect([numberOf('0,35'), numberOf('-2.5'), numberOf(' 7 '), numberOf('1.200,5'), numberOf('x'), numberOf('')]).toEqual([0.35, -2.5, 7, null, null, null])
  })
})
