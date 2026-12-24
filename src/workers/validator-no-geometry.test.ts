// @vitest-environment node
// RULE_NO_GEOMETRY on small hand-written files through the real web-ifc reader.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI, IFCRELAGGREGATES } from 'web-ifc'
import { ruleNoGeometry } from './validator-no-geometry'
import { parseValidationResultMsg, parseValidatorMsg } from '../lib/worker-schemas'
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
    expect(found.filter((i) => i.globalId).map((i) => i.expressId)).toEqual([2, 3, 4])
  })

  it('a whole whose parts have a shape is fine, at any depth; one without is not', () => {
    const lines = [
      el(1, 'IFCCURTAINWALL', '$', schema === 'IFC2X3' ? '' : ',$'), wall(schema, 2), wall(schema, 3, BODY),
      aggregates(20, 1, [2]), aggregates(21, 2, [3]),
      el(4, 'IFCCURTAINWALL', '$', schema === 'IFC2X3' ? '' : ',$'), wall(schema, 5), aggregates(22, 4, [5]),
    ]
    expect(check(schema, lines).map((i) => i.expressId).sort()).toEqual([4, 5])
  })

  describe('parts of an assembly', () => {
    const PARTS = Array.from({ length: 10 }, (_, i) => 30 + i)
    const parts = PARTS.map((id) => wall(schema, id))
    const assembly = (shape: string) => el(20, 'IFCELEMENTASSEMBLY', shape, ',$,$')
    const nests = (id: number, whole: number, part: number) => `#${id}=IFCRELNESTS('${guid(id)}',$,$,$,#${whole},(#${part}));`

    it('a shaped assembly covers its shapeless parts, at any depth and through nests', () => {
      const issues = check(schema, [assembly(BODY), ...parts, aggregates(50, 20, PARTS)])
      expect(issues).toEqual([])
      expect(calculateQualityScore({ issues })).toBe(100)
      const deep = [assembly(BODY), ...parts, aggregates(50, 20, [30]), nests(51, 30, 31), aggregates(52, 31, PARTS.slice(2))]
      expect(check(schema, deep)).toEqual([])
    })
    it('a shapeless assembly covers nothing, and neither does a storey', () => {
      const alone = check(schema, [wall(schema, 1, BODY), assembly('$'), ...parts, aggregates(50, 20, PARTS)])
      expect(alone.filter((i) => i.globalId).map((i) => i.expressId)).toEqual(PARTS)
      expect(alone[0].message).toContain('10 of 11 elements')
      const storey = `#21=IFCBUILDINGSTOREY('${guid(21)}',$,'L1',$,$,$,${BODY},$,.ELEMENT.,0.);`
      expect(check(schema, [wall(schema, 1, BODY), storey, ...parts, aggregates(50, 21, PARTS)]).filter((i) => i.globalId)).toHaveLength(10)
    })
    it('in a mixed file only the uncovered elements are reported and counted', () => {
      const loose = [wall(schema, 1, BODY), wall(schema, 2, BODY), wall(schema, 3)]
      const found = check(schema, [...loose, assembly(BODY), ...parts, aggregates(50, 20, PARTS)])
      expect(found.map((i) => i.expressId)).toEqual([3])
      expect(found[0].message).toContain('1 of 3 elements has no 3D shape')
    })
    it('a cycle in the aggregation ends', () => {
      const cycle = [aggregates(50, 30, [31]), aggregates(51, 31, [30])]
      expect(check(schema, [wall(schema, 1, BODY), wall(schema, 30), wall(schema, 31), ...cycle]).map((i) => i.expressId)).toEqual([30, 31])
      expect(check(schema, [wall(schema, 30, BODY), wall(schema, 31), ...cycle])).toEqual([])
    })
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
    expect(found).toHaveLength(8)
    for (const i of found) expect(i.message).toContain('7 of 8 elements have no 3D shape: 3 IfcDoor, 2 IfcSlab, 1 IfcBeam, ….')
  })
  it('a steel hall whose bolts carry no shape is fine, and the low-score fixture is not an empty file', () => {
    for (const f of ['public/samples/ifc/steel-hall.ifc', 'public/samples/ifc/fault-steel-no-weight.ifc', 'tests/fixtures/pain/low-score.ifc'])
      expect(run(new Uint8Array(readFileSync(f))), f).toEqual([])
  })
  const missing = (n: number, total: number) =>
    check('IFC4', Array.from({ length: total }, (_, i) => wall('IFC4', 1000 + i, i < n ? '$' : BODY)))

  it.each([
    // missing, checked, file errors, warnings, score
    [50, 100, 0, 50, 94],
    [51, 100, 1, 51, 94],
    [75, 100, 1, 75, 70],
    [199, 200, 1, 199, 41],
    [200, 200, 1, 0, 40],
    [1, 3, 0, 1, 99],
    [3, 4, 0, 3, 97],
    [3, 5, 1, 3, 88],
    [4, 4, 1, 0, 40],
  ])('%i of %i without a shape: %i file error, %i warnings, score %i', (n, total, errors, warnings, score) => {
    const issues = missing(n, total)
    expect(issues.filter((i) => i.severity === 'error' && i.globalId === null && i.expressId === 0)).toHaveLength(errors)
    expect(issues.filter((i) => i.severity === 'warning' && i.globalId)).toHaveLength(warnings)
    expect(calculateQualityScore({ issues })).toBe(score)
    if (errors && warnings) expect(issues[0].message).toContain(`${n} of ${total} elements have no 3D shape: ${n} IfcWall.`)
  })
  /** What the app does with a worker's issues: parse each batch, then the merged result. */
  const throughTheApp = (issues: ValidationIssue[]): ValidationIssue[] => {
    const partial = parseValidatorMsg(structuredClone({ type: 'partial', id: 'r', ruleId: 'RULE_NO_GEOMETRY', issues, progress: 50, status: 'ok' }))
    if (!partial.ok || partial.data.type !== 'partial') throw new Error('partial message rejected')
    const merged = parseValidationResultMsg({
      issues: partial.data.issues, stats: { total: issues.length, errors: 0, warnings: 0, info: 0, byRule: {} }, durationMs: 1,
    })
    if (!merged.ok) throw merged.error
    return merged.data.issues as ValidationIssue[]
  }
  it.each([[11, 20, 94], [15, 20, 70], [75, 100, 70], [20, 20, 40]])('%i of %i: the score, %i, survives the parse the app does', (n, total, score) => {
    const issues = missing(n, total)
    const parsed = throughTheApp(issues)
    expect(parsed).toEqual(issues)
    expect(calculateQualityScore({ issues })).toBe(score)
    expect(calculateQualityScore({ issues: parsed })).toBe(score)
  })
  it('a lost share is not read as an empty file, and an empty file stays one', () => {
    const lose = (issues: ValidationIssue[]) => issues.map(({ shapelessShare: _, ...i }) => i as ValidationIssue)
    // An ordinary error (4) plus the 15 warnings.
    expect(calculateQualityScore({ issues: lose(missing(15, 20)) })).toBe(92)
    expect(calculateQualityScore({ issues: lose(missing(20, 20)) })).toBe(40)
  })
  it('a whole made of shaped parts is out of both numbers', () => {
    const walls = Array.from({ length: 20 }, (_, i) => wall('IFC4', 1000 + i))
    const shaped = Array.from({ length: 10 }, (_, i) => wall('IFC4', 2000 + i, BODY))
    const wholes = shaped.flatMap((_, i) => [el(3000 + i, 'IFCSTAIR', '$', ',$'), aggregates(4000 + i, 3000 + i, [2000 + i])])
    const plain = check('IFC4', [...walls, ...shaped]), decomposed = check('IFC4', [...walls, ...shaped, ...wholes])
    for (const issues of [plain, decomposed]) {
      expect(issues[0].message).toContain('20 of 30 elements')
      expect(calculateQualityScore({ issues })).toBe(80)
    }
  })
  it.each([4, 5, 40])('more elements without a shape never raise the score (%i elements)', (total) => {
    let last = 100
    for (let n = 0; n <= total; n++) {
      const score = calculateQualityScore({ issues: missing(n, total) })
      expect(score, `${n} of ${total}`).toBeLessThanOrEqual(last)
      last = score
    }
    expect(last).toBe(40)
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
