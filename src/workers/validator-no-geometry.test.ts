// @vitest-environment node
// RULE_NO_GEOMETRY on small hand-written files through the real web-ifc reader.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI, IFCRELAGGREGATES } from 'web-ifc'
import { ruleNoGeometry } from './validator-no-geometry'
import { calculateQualityScore, explainQualityScore } from '../lib/quality-score'
import { DEFAULT_RULES, VALIDATION_PROFILES } from '../types'
import type { ValidationIssue } from '../types'

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

type Schema = 'IFC2X3' | 'IFC4' | 'IFC4X3_ADD2'
const SCHEMAS: Schema[] = ['IFC2X3', 'IFC4', 'IFC4X3_ADD2']

/** One representation of each kind; elements point at the IfcProductDefinitionShape (#11x). */
const SHAPES = [
  '#90=IFCDIRECTION((0.,0.,1.));',
  '#91=IFCCARTESIANPOINT((0.,0.,0.));', '#92=IFCCARTESIANPOINT((1.,0.,0.));',
  '#93=IFCAXIS2PLACEMENT3D(#91,$,$);',
  '#94=IFCPOLYLINE((#91,#92));',
  '#95=IFCRECTANGLEPROFILEDEF(.AREA.,$,$,1.,1.);',
  '#96=IFCEXTRUDEDAREASOLID(#95,#93,#90,3.);',
  '#97=IFCGEOMETRICREPRESENTATIONCONTEXT($,\'Model\',3,1.E-5,#93,$);',
  "#100=IFCSHAPEREPRESENTATION(#97,'Body','SweptSolid',(#96));",
  "#101=IFCSHAPEREPRESENTATION(#97,'Axis','Curve2D',(#94));",
  "#102=IFCSHAPEREPRESENTATION(#97,'FootPrint','Curve2D',(#94));",
  "#103=IFCSHAPEREPRESENTATION(#97,$,'SweptSolid',(#96));",
  "#104=IFCSHAPEREPRESENTATION(#97,$,'Curve2D',(#94));",
  '#105=IFCREPRESENTATIONMAP(#93,#100);',
  '#106=IFCCARTESIANTRANSFORMATIONOPERATOR3D($,$,#91,1.,$);',
  '#107=IFCMAPPEDITEM(#105,#106);',
  "#108=IFCSHAPEREPRESENTATION(#97,$,'MappedRepresentation',(#107));",
  '#110=IFCPRODUCTDEFINITIONSHAPE($,$,(#100));',
  '#111=IFCPRODUCTDEFINITIONSHAPE($,$,(#101));',
  '#112=IFCPRODUCTDEFINITIONSHAPE($,$,(#102,#101));',
  '#113=IFCPRODUCTDEFINITIONSHAPE($,$,(#103));',
  '#114=IFCPRODUCTDEFINITIONSHAPE($,$,(#104));',
  '#118=IFCPRODUCTDEFINITIONSHAPE($,$,(#101,#108));',
]
const BODY = '#110', AXIS = '#111', FOOTPRINT = '#112', UNNAMED_SOLID = '#113', UNNAMED_CURVE = '#114', MAPPED = '#118'

const guid = (id: number) => `1${String(id).padStart(21, '0')}`
/** An element line; `tail` is what the class adds after Tag. */
const el = (id: number, cls: string, shape = '$', tail = '') =>
  `#${id}=${cls}('${guid(id)}',$,'E${id}',$,$,$,${shape},$${tail});`
const wall = (schema: Schema, id: number, shape = '$') => el(id, 'IFCWALL', shape, schema === 'IFC2X3' ? '' : ',$')
const aggregates = (id: number, whole: number, parts: number[]) =>
  `#${id}=IFCRELAGGREGATES('${guid(id)}',$,$,$,#${whole},(${parts.map((p) => `#${p}`)}));`

function check(schema: Schema, lines: string[]): ValidationIssue[] {
  const text = [
    'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('','',(),(),'','','');",
    `FILE_SCHEMA(('${schema}'));`, 'ENDSEC;', 'DATA;', ...SHAPES, ...lines, 'ENDSEC;', 'END-ISO-10303-21;', '',
  ].join('\n')
  return run(new TextEncoder().encode(text))
}
function run(bytes: Uint8Array): ValidationIssue[] {
  const id = api.OpenModel(bytes)
  const aggChildren = new Map<number, number[]>()
  const rels = api.GetLineIDsWithType(id, IFCRELAGGREGATES)
  for (let i = 0; i < rels.size(); i++) {
    const r = api.GetLine(id, rels.get(i)) as { RelatingObject: { value: number }; RelatedObjects: { value: number }[] }
    aggChildren.set(r.RelatingObject.value, [...(aggChildren.get(r.RelatingObject.value) ?? []), ...r.RelatedObjects.map((o) => o.value)])
  }
  try { return ruleNoGeometry(api, id, { aggChildren, pathOf: () => ['Level 1'], onUnreadable: () => { throw new Error('unreadable') } }) }
  finally { api.CloseModel(id) }
}

describe.each(SCHEMAS)('RULE_NO_GEOMETRY in %s', (schema) => {
  it('says nothing when every element has a shape, named, unnamed or mapped', () => {
    expect(check(schema, [wall(schema, 1, BODY), wall(schema, 2, UNNAMED_SOLID), wall(schema, 3, MAPPED)])).toEqual([])
  })

  it('no element with a shape is one error about the file', () => {
    const found = check(schema, [wall(schema, 1), wall(schema, 2), wall(schema, 3)])
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ ruleId: 'RULE_NO_GEOMETRY', severity: 'error', globalId: null, expressId: 0 })
    expect(found[0].message).toContain('(3 checked)')
    expect(found[0].message).toMatch(/ignore this if the file is meant to carry data only/)
  })

  it('some elements without a shape are warnings that can be selected, with the count', () => {
    const found = check(schema, [wall(schema, 1, BODY), wall(schema, 2), wall(schema, 3), wall(schema, 4, BODY)])
    expect(found.map((i) => [i.expressId, i.severity, i.globalId, i.elementName])).toEqual([[2, 'warning', guid(2), 'E2'], [3, 'warning', guid(3), 'E3']])
    expect(found[0].message).toContain('2 of 4 elements have no 3D shape: 2 IfcWall.')
    expect(found[0].path).toEqual(['Level 1'])
  })

  it('an axis, a footprint or bare curves are not a 3D shape', () => {
    const found = check(schema, [wall(schema, 1, BODY), wall(schema, 2, AXIS), wall(schema, 3, FOOTPRINT), wall(schema, 4, UNNAMED_CURVE)])
    expect(found.map((i) => i.expressId)).toEqual([2, 3, 4])
  })

  it('a whole whose parts have a shape is fine, at any depth; one without is not', () => {
    const lines = [
      el(1, 'IFCCURTAINWALL', '$', schema === 'IFC2X3' ? '' : ',$'), wall(schema, 2), wall(schema, 3, BODY),
      aggregates(20, 1, [2]), aggregates(21, 2, [3]),
      el(4, 'IFCCURTAINWALL', '$', schema === 'IFC2X3' ? '' : ',$'), wall(schema, 5), aggregates(22, 4, [5]),
    ]
    expect(check(schema, lines).map((i) => i.expressId).sort()).toEqual([4, 5])
  })

  it('assemblies, openings and virtual elements need no shape, nor do spaces and ports', () => {
    const lines = [
      wall(schema, 1, BODY),
      el(2, 'IFCELEMENTASSEMBLY', '$', ',$,$'),
      el(3, 'IFCOPENINGELEMENT', '$', schema === 'IFC2X3' ? '' : ',$'),
      el(4, 'IFCVIRTUALELEMENT', '$', schema === 'IFC4X3_ADD2' ? ',$' : ''),
      `#5=IFCSPACE('${guid(5)}',$,'Room',$,$,$,$,$,.ELEMENT.,.INTERNAL.,$);`,
      `#6=IFCDISTRIBUTIONPORT('${guid(6)}',$,'Port',$,$,$,$,.SOURCE.${schema === 'IFC2X3' ? '' : ',$,$'});`,
    ]
    expect(check(schema, lines)).toEqual([])
  })

  it('a file whose only shape is an opening still has nothing to draw', () => {
    const found = check(schema, [wall(schema, 1), el(3, 'IFCOPENINGELEMENT', BODY, schema === 'IFC2X3' ? '' : ',$')])
    expect(found.map((i) => i.severity)).toEqual(['error'])
  })

  it('bolts and other fasteners are neither reported nor counted', () => {
    const tail = { IFC2X3: ',$,$', IFC4: ',$,$,$', IFC4X3_ADD2: ',$,$,$' }[schema]
    const bolts = [el(8, 'IFCMECHANICALFASTENER', '$', tail), el(9, 'IFCFASTENER', '$', schema === 'IFC2X3' ? '' : ',$')]
    expect(check(schema, bolts), 'only fasteners').toEqual([])
    expect(check(schema, [wall(schema, 1, BODY), ...bolts])).toEqual([])
    expect(check(schema, [wall(schema, 1), wall(schema, 2), ...bolts])[0].message).toContain('(2 checked)')
    // A bolt with a shape is something to draw: the file is not empty.
    const drawn = el(8, 'IFCMECHANICALFASTENER', BODY, tail)
    expect(check(schema, [wall(schema, 1), drawn]).map((i) => [i.expressId, i.severity])).toEqual([[1, 'warning']])
  })

  it('a file without physical elements gets no finding', () => {
    expect(check(schema, [el(2, 'IFCELEMENTASSEMBLY', '$', ',$,$')])).toEqual([])
  })
})

it('nested parts count as parts', () => {
  const lines = [wall('IFC4', 1), wall('IFC4', 2, BODY), `#20=IFCRELNESTS('${guid(20)}',$,$,$,#1,(#2));`]
  expect(check('IFC4', lines)).toEqual([])
})

describe('the score', () => {
  const sample = (f: string) => run(new Uint8Array(readFileSync(`public/samples/ifc/${f}`)))
  const file = (): ValidationIssue => check('IFC4', [wall('IFC4', 1)])[0]

  it('the two samples whose elements have no shape score 40, not 100', () => {
    for (const f of ['fault-no-geometry.ifc', 'fault-only-spaces.ifc']) {
      const issues = sample(f)
      expect(issues.map((i) => i.severity), f).toEqual(['error'])
      expect(calculateQualityScore({ issues }), f).toBe(40)
    }
    expect(sample('BCN-IVO-ZZ-XX-M3-A-0001.ifc')).toEqual([])
  })
  it('the message names the three most frequent classes', () => {
    const lines = [wall('IFC4', 1, BODY), wall('IFC4', 2), ...[3, 4, 5].map((i) => el(i, 'IFCDOOR', '$', ',$,$,$,$,$')),
      ...[6, 7].map((i) => el(i, 'IFCSLAB', '$', ',$')), el(8, 'IFCBEAM', '$', ',$')]
    const found = check('IFC4', lines)
    expect(found).toHaveLength(7)
    for (const i of found) expect(i.message).toContain('7 of 8 elements have no 3D shape: 3 IfcDoor, 2 IfcSlab, 1 IfcBeam, ….')
  })
  it('a steel hall whose bolts carry no shape is fine, and the low-score fixture is not an empty file', () => {
    for (const f of ['public/samples/ifc/steel-hall.ifc', 'public/samples/ifc/fault-steel-no-weight.ifc', 'tests/fixtures/pain/low-score.ifc'])
      expect(run(new Uint8Array(readFileSync(f))), f).toEqual([])
  })
  it('199 of 200 elements without a shape cost only 8 points: the usual formula grows with the logarithm', () => {
    const issues = check('IFC4', Array.from({ length: 200 }, (_, i) => wall('IFC4', 1000 + i, i ? '$' : BODY)))
    expect(issues).toHaveLength(199)
    expect(calculateQualityScore({ issues })).toBe(92)
  })
  it('is charged once, also with two such files in the scene', () => {
    expect(explainQualityScore({ issues: [file(), file()] })).toEqual([{ ruleId: 'RULE_NO_GEOMETRY', category: 'spatial', count: 2, penalty: 60 }])
  })
  it('a few elements cost what any warning costs, and an error override does not sink the file', () => {
    const [w] = check('IFC4', [wall('IFC4', 1, BODY), wall('IFC4', 2)])
    expect(calculateQualityScore({ issues: [w] })).toBe(99)
    expect(calculateQualityScore({ issues: [{ ...w, severity: 'error' }] })).toBe(96)
  })
  it('runs by default and in every profile', () => {
    expect(DEFAULT_RULES.RULE_NO_GEOMETRY).toBe(true)
    for (const p of VALIDATION_PROFILES) expect(p.rules.RULE_NO_GEOMETRY, p.id).toBe(true)
  })
})
