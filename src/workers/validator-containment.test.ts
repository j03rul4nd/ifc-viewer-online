// @vitest-environment node
// Containment rules against hand-written IFC files on real web-ifc (Node build).
// Issue #697: a Civil 3D IFC4X3_ADD2 drainage model reported every
// IfcPipeSegment loose on the site as "Wrong container". Containment in
// IfcSite is schema-valid; what is worth saying depends on the model.

import { describe, it, expect, beforeAll, vi } from 'vitest'
import { DEFAULT_RULES } from '../types'
import { onDisk } from '../lib/perf/from-disk'
import type { ValidationIssue, ValidationResult } from '../types'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
// ifc-type-names probes web-ifc for enum names too; on the mocked module a
// missing export throws instead of reading undefined. Resolve codes directly.
vi.mock('../lib/ifc-type-names', async () => {
  const m = await vi.importActual<Record<string, unknown>>('web-ifc')
  const byCode = new Map<number, string>()
  for (const [k, v] of Object.entries(m)) if (k.startsWith('IFC') && typeof v === 'number') byCode.set(v, k)
  return { ifcClassNameFromCode: (c: number) => byCode.get(c) }
})

type Reply = { type: string; id: string; result?: ValidationResult; message?: string }
const replies: Reply[] = []

beforeAll(async () => {
  const g = globalThis as unknown as { self: unknown; postMessage: (m: Reply) => void }
  g.self = globalThis
  g.postMessage = (m) => { replies.push(m) }
  await import('./validator.worker')
})

function ifc(schema: string, lines: string[]): ArrayBuffer {
  const text = [
    'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
    "FILE_NAME('t.ifc','2026-01-01T00:00:00',(''),(''),'','','');",
    `FILE_SCHEMA(('${schema}'));`, 'ENDSEC;', 'DATA;',
    ...lines, 'ENDSEC;', 'END-ISO-10303-21;',
  ].join('\n')
  return new TextEncoder().encode(text).buffer as ArrayBuffer
}

let n = 0
// A copy, as every sender transfers one: the worker empties what it is sent.
async function validate(buffer: ArrayBuffer, extra: Record<string, unknown> = {}): Promise<ValidationIssue[]> {
  const id = `c${n++}`
  const handler = (globalThis as unknown as { onmessage: (e: { data: unknown }) => void }).onmessage
  handler({ data: { type: 'validate', id, buffer: buffer.slice(0), rules: { ...DEFAULT_RULES, RULE_MEP_SYSTEM_MISSING: true, RULE_MISSING_STOREY: true, ...extra }, skipTree: true } })
  for (let i = 0; i < 500; i++) {
    const r = replies.find((m) => m.id === id && (m.type === 'done' || m.type === 'error'))
    if (r?.type === 'error') throw new Error(r.message)
    if (r?.result) return r.result.issues
    await new Promise((res) => setTimeout(res, 20))
  }
  throw new Error(`no reply for ${id}`)
}

const of = (issues: ValidationIssue[], rule: string) => issues.filter((i) => i.ruleId === rule)

const PROJECT = `#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',$,'P',$,$,$,$,$,$);`
const SITE    = `#2=IFCSITE('0YvctVUKr0kugbFTf53O9M',$,'Site',$,$,$,$,$,.ELEMENT.,$,$,$,$,$);`
const AGG_SITE = `#3=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9N',$,$,$,#1,(#2));`
const PIPE    = `#10=IFCPIPESEGMENT('1aaaaaaaaaaaaaaaaaaaaa',$,'b',$,$,$,$,$,$);`

describe('RULE_WRONG_CONTAINER / schema rules on IFC 4.3', () => {
  it('a drainage-only IFC4X3_ADD2 model with pipes on the site reports nothing (issue #697)', async () => {
    const issues = await validate(ifc('IFC4X3_ADD2', [
      PROJECT, SITE, AGG_SITE, PIPE,
      `#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#2);`,
    ]))
    expect(of(issues, 'RULE_WRONG_CONTAINER')).toEqual([])
    expect(of(issues, 'RULE_MISSING_BUILDING')).toEqual([])
    expect(of(issues, 'RULE_ORPHAN_ELEMENT')).toEqual([])
    expect(of(issues, 'RULE_INVALID_IFC_VERSION').filter((i) => i.severity !== 'info' || /Unrecognised/.test(i.message))).toEqual([])
  }, 60000)

  it('with an IfcRoad in the model, a kerb loose on the site gets an info hint naming the road; the drainage does not (issue #1087)', async () => {
    const issues = await validate(ifc('IFC4X3_ADD2', [
      PROJECT, SITE, AGG_SITE, PIPE,
      `#11=IFCKERB('1bbbbbbbbbbbbbbbbbbbbb',$,'K',$,$,$,$,$,$);`,
      `#12=IFCPIPEFITTING('1ccccccccccccccccccccc',$,'F',$,$,$,$,$,$);`,
      `#13=IFCDISTRIBUTIONCHAMBERELEMENT('1ddddddddddddddddddddd',$,'M',$,$,$,$,$,$);`,
      `#4=IFCROAD('0YvctVUKr0kugbFTf53O9O',$,'Main road',$,$,$,$,$,.ELEMENT.,$);`,
      `#5=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9P',$,$,$,#2,(#4));`,
      `#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10,#11,#12,#13),#2);`,
    ]))
    const wc = of(issues, 'RULE_WRONG_CONTAINER')
    expect(wc.map((i) => [i.expressId, i.severity])).toEqual([[11, 'info']])
    expect(wc[0].message).toContain('IfcRoad "Main road"')
    expect(of(issues, 'RULE_SPATIAL_HIERARCHY')).toEqual([])
  }, 60000)

  it('an IfcRoadPart aggregated straight into the site breaks the hierarchy', async () => {
    const issues = await validate(ifc('IFC4X3_ADD2', [
      PROJECT, SITE, AGG_SITE,
      `#4=IFCROADPART('0YvctVUKr0kugbFTf53O9O',$,'Lane',$,$,$,$,$,.ELEMENT.,$,$);`,
      `#5=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9P',$,$,$,#2,(#4));`,
    ]))
    const h = of(issues, 'RULE_SPATIAL_HIERARCHY')
    expect(h).toHaveLength(1)
    expect(h[0].message).toContain('IfcRoadPart')
  }, 60000)
})

describe('RULE_WRONG_CONTAINER on IFC4 building models', () => {
  const BUILDING = [
    PROJECT, SITE, AGG_SITE,
    `#4=IFCBUILDING('0YvctVUKr0kugbFTf53O9O',$,'B',$,$,$,$,$,.ELEMENT.,$,$,$);`,
    `#5=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9P',$,$,$,#2,(#4));`,
  ]

  it('gives a note for a wall on the site and nothing for an external pipe', async () => {
    const issues = await validate(ifc('IFC4', [
      ...BUILDING, PIPE,
      `#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',$,'W',$,$,$,$,$,$);`,
      `#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10,#11),#2);`,
    ]))
    const wc = of(issues, 'RULE_WRONG_CONTAINER')
    expect(wc.map((i) => [i.expressId, i.severity])).toEqual([[11, 'info']])
  }, 60000)
})

describe('RULE_ORPHAN_ELEMENT follows aggregation, nesting and references', () => {
  const STOREY = [
    PROJECT, SITE, AGG_SITE,
    `#4=IFCBUILDING('0YvctVUKr0kugbFTf53O9O',$,'B',$,$,$,$,$,.ELEMENT.,$,$,$);`,
    `#5=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9P',$,$,$,#2,(#4));`,
    `#6=IFCBUILDINGSTOREY('0YvctVUKr0kugbFTf53O9Q',$,'L0',$,$,$,$,$,.ELEMENT.,0.);`,
    `#7=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9R',$,$,$,#4,(#6));`,
  ]

  it('a plate in a contained assembly is placed; one in an uncontained assembly is an orphan', async () => {
    const issues = await validate(ifc('IFC4', [
      ...STOREY,
      `#30=IFCELEMENTASSEMBLY('3aaaaaaaaaaaaaaaaaaaaa',$,'A1',$,$,$,$,$,$,$);`,
      `#31=IFCPLATE('3bbbbbbbbbbbbbbbbbbbbb',$,'P1',$,$,$,$,$,$);`,
      `#32=IFCRELAGGREGATES('3ccccccccccccccccccccc',$,$,$,#30,(#31));`,
      `#33=IFCRELCONTAINEDINSPATIALSTRUCTURE('3ddddddddddddddddddddd',$,$,$,(#30),#6);`,
      `#40=IFCELEMENTASSEMBLY('4aaaaaaaaaaaaaaaaaaaaa',$,'A2',$,$,$,$,$,$,$);`,
      `#41=IFCPLATE('4bbbbbbbbbbbbbbbbbbbbb',$,'P2',$,$,$,$,$,$);`,
      `#42=IFCRELAGGREGATES('4ccccccccccccccccccccc',$,$,$,#40,(#41));`,
    ]))
    const orphans = of(issues, 'RULE_ORPHAN_ELEMENT').map((i) => [i.expressId, i.severity]).sort()
    expect(orphans).toEqual([[40, 'error'], [41, 'error']])
  }, 60000)

  it('an element only referenced in a storey is a warning, not an error', async () => {
    const issues = await validate(ifc('IFC4', [
      ...STOREY, PIPE,
      `#20=IFCRELREFERENCEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#6);`,
    ]))
    const o = of(issues, 'RULE_ORPHAN_ELEMENT')
    expect(o).toHaveLength(1)
    expect(o[0].severity).toBe('warning')
    expect(o[0].message).toContain('only referenced in IfcBuildingStorey')
  }, 60000)
})

describe('Civil / MEP exports without systems, ports or storeys', () => {
  const STOREYED = [
    PROJECT, SITE, AGG_SITE,
    `#4=IFCBUILDING('0YvctVUKr0kugbFTf53O9O',$,'B',$,$,$,$,$,.ELEMENT.,$,$,$);`,
    `#5=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9P',$,$,$,#2,(#4));`,
    `#6=IFCBUILDINGSTOREY('0YvctVUKr0kugbFTf53O9Q',$,'L0',$,$,$,$,$,.ELEMENT.,0.);`,
    `#7=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9R',$,$,$,#4,(#6));`,
  ]
  const PIPES = [
    `#10=IFCPIPESEGMENT('1aaaaaaaaaaaaaaaaaaaaa',$,'a',$,$,$,$,$,$);`,
    `#11=IFCPIPESEGMENT('1bbbbbbbbbbbbbbbbbbbbb',$,'b',$,$,$,$,$,$);`,
    `#12=IFCPIPESEGMENT('1ccccccccccccccccccccc',$,'c',$,$,$,$,$,$);`,
    `#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10,#11,#12),#6);`,
  ]

  it('no system and no port anywhere: one model-level issue each, not one per pipe', async () => {
    const issues = await validate(ifc('IFC4X3_ADD2', [...STOREYED, ...PIPES]))
    const sys = of(issues, 'RULE_MEP_SYSTEM_MISSING')
    const con = of(issues, 'RULE_CONNECTED_MEP')
    expect(sys).toHaveLength(1)
    expect(sys[0].message).toContain('3 distribution elements')
    expect(con).toHaveLength(1)
    expect(con[0].severity).toBe('info')
  }, 60000)

  it('IfcDistributionSystem counts as a system; only the unassigned pipe is reported', async () => {
    const issues = await validate(ifc('IFC4', [
      ...STOREYED, ...PIPES,
      `#30=IFCDISTRIBUTIONSYSTEM('3aaaaaaaaaaaaaaaaaaaaa',$,'Drainage',$,$,$,.DRAINAGE.);`,
      `#31=IFCRELASSIGNSTOGROUP('3bbbbbbbbbbbbbbbbbbbbb',$,$,$,(#10,#11),$,#30);`,
    ]))
    expect(of(issues, 'RULE_MEP_SYSTEM_MISSING').map((i) => i.expressId)).toEqual([12])
  }, 60000)

  it('element in a storey-less building is left to RULE_MISSING_STOREY; with storeys it warns', async () => {
    const noStorey = await validate(ifc('IFC4', [
      PROJECT, SITE, AGG_SITE,
      `#4=IFCBUILDING('0YvctVUKr0kugbFTf53O9O',$,'B',$,$,$,$,$,.ELEMENT.,$,$,$);`,
      `#5=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9P',$,$,$,#2,(#4));`,
      `#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',$,'W',$,$,$,$,$,$);`,
      `#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#11),#4);`,
    ]))
    expect(of(noStorey, 'RULE_ELEMENT_IN_BUILDING')).toEqual([])
    expect(of(noStorey, 'RULE_MISSING_STOREY')).toHaveLength(1)

    const withStorey = await validate(ifc('IFC4', [
      ...STOREYED,
      `#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',$,'W',$,$,$,$,$,$);`,
      `#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#11),#4);`,
    ]))
    const eib = of(withStorey, 'RULE_ELEMENT_IN_BUILDING')
    expect(eib.map((i) => i.severity)).toEqual(['warning'])
  }, 60000)
})

describe('Type inheritance: psets, material and classification on the IfcTypeObject', () => {
  const BASE = [
    PROJECT, SITE, AGG_SITE,
    `#4=IFCBUILDING('0YvctVUKr0kugbFTf53O9O',$,'B',$,$,$,$,$,.ELEMENT.,$,$,$);`,
    `#5=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9P',$,$,$,#2,(#4));`,
    `#6=IFCBUILDINGSTOREY('0YvctVUKr0kugbFTf53O9Q',$,'L0',$,$,$,$,$,.ELEMENT.,0.);`,
    `#7=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9R',$,$,$,#4,(#6));`,
    `#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',$,'Typed',$,$,$,$,$,$);`,
    `#12=IFCWALL('1ccccccccccccccccccccc',$,'Untyped',$,$,$,$,$,$);`,
    `#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#11,#12),#6);`,
    `#40=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCBOOLEAN(.T.),$);`,
    `#41=IFCPROPERTYSET('3aaaaaaaaaaaaaaaaaaaaa',$,'Pset_WallCommon',$,(#40));`,
    `#42=IFCWALLTYPE('3bbbbbbbbbbbbbbbbbbbbb',$,'WT',$,$,(#41),$,$,$,.STANDARD.);`,
    `#43=IFCRELDEFINESBYTYPE('3ccccccccccccccccccccc',$,$,$,(#11),#42);`,
    `#44=IFCMATERIAL('Concrete',$,$);`,
    `#45=IFCRELASSOCIATESMATERIAL('3ddddddddddddddddddddd',$,$,$,(#42),#44);`,
    `#46=IFCCLASSIFICATIONREFERENCE($,'Ss_25_10',$,$,$,$);`,
    `#47=IFCRELASSOCIATESCLASSIFICATION('3eeeeeeeeeeeeeeeeeeeee',$,$,$,(#42),#46);`,
  ]

  it('the typed wall inherits; only the untyped one is reported', async () => {
    const issues = await validate(ifc('IFC4', BASE), {
      RULE_MISSING_PROPERTY_SET: true, requiredPsets: { IfcWall: ['Pset_WallCommon'] },
      RULE_MISSING_CLASSIFICATION: true, RULE_MISSING_MATERIAL: true,
    })
    for (const rule of ['RULE_MISSING_PROPERTY_SET', 'RULE_MISSING_MATERIAL', 'RULE_MISSING_CLASSIFICATION']) {
      expect(of(issues, rule).map((i) => i.expressId), rule).toEqual([12])
    }
  }, 60000)
})

describe('RULE_UNIT_CONSISTENCY: imperial units are valid IFC', () => {
  const units = (factor: string) => [
    `#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',$,'P',$,$,$,$,$,#80);`,
    `#80=IFCUNITASSIGNMENT((#83));`,
    `#81=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);`,
    `#82=IFCMEASUREWITHUNIT(IFCLENGTHMEASURE(${factor}),#81);`,
    `#84=IFCDIMENSIONALEXPONENTS(1,0,0,0,0,0,0);`,
    `#83=IFCCONVERSIONBASEDUNIT(#84,.LENGTHUNIT.,'FOOT',#82);`,
  ]

  it('feet with a proper factor: info note, no warning', async () => {
    const u = of(await validate(ifc('IFC4X3_ADD2', units('0.3048'))), 'RULE_UNIT_CONSISTENCY')
    expect(u.map((i) => i.severity)).toEqual(['info'])
    expect(u[0].message).toContain('0.3048')
  }, 60000)

  it('a conversion unit with a zero factor is a warning', async () => {
    const u = of(await validate(ifc('IFC4', units('0.'))), 'RULE_UNIT_CONSISTENCY')
    expect(u.map((i) => i.severity)).toEqual(['warning'])
  }, 60000)
})

describe('Auto-fix containment, round-tripped through the validator', () => {
  const fix = async (text: ArrayBuffer) => {
    const { autoFixIfc } = await import('../lib/autofix/fixes')
    const src = new TextDecoder('latin1').decode(text)
    let n = 0
    const r = autoFixIfc(src, { fixMissingType: false, fixDuplicateName: false, newGuid: () => `3${String(++n).padStart(21, 'Z')}` })
    return { out: new TextEncoder().encode(r.text).buffer as ArrayBuffer, report: r.report }
  }
  const BUILDING_ONE_STOREY = [
    PROJECT, SITE, AGG_SITE,
    `#4=IFCBUILDING('0YvctVUKr0kugbFTf53O9O',$,'B',$,$,$,$,$,.ELEMENT.,$,$,$);`,
    `#5=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9P',$,$,$,#2,(#4));`,
    `#6=IFCBUILDINGSTOREY('0YvctVUKr0kugbFTf53O9Q',$,'L0',$,$,$,$,$,.ELEMENT.,0.);`,
    `#7=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9R',$,$,$,#4,(#6));`,
  ]

  it('orphan → the only storey; referenced-only → its structure; building → only storey', async () => {
    const before = ifc('IFC4', [
      ...BUILDING_ONE_STOREY,
      `#10=IFCPIPESEGMENT('1aaaaaaaaaaaaaaaaaaaaa',$,'p',$,$,$,$,$,$);`,
      `#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',$,'w',$,$,$,$,$,$);`,
      `#12=IFCSLAB('1ccccccccccccccccccccc',$,'s',$,$,$,$,$,$);`,
      `#20=IFCRELREFERENCEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#2);`,
      `#21=IFCRELCONTAINEDINSPATIALSTRUCTURE('2bbbbbbbbbbbbbbbbbbbbb',$,$,$,(#12),#4);`,
    ])
    const pre = await validate(before)
    expect(of(pre, 'RULE_ORPHAN_ELEMENT')).toHaveLength(2)
    expect(of(pre, 'RULE_ELEMENT_IN_BUILDING')).toHaveLength(1)

    const { out, report } = await fix(before)
    expect(report.containment).toEqual({ contained: 2, moved: 1, leftAmbiguous: 0 })
    const post = await validate(out)
    expect(of(post, 'RULE_ORPHAN_ELEMENT')).toEqual([])
    expect(of(post, 'RULE_ELEMENT_IN_BUILDING')).toEqual([])
    expect(of(post, 'RULE_WRONG_CONTAINER')).toEqual([])
  }, 60000)

  it('two storeys: the orphan is left alone and reported as ambiguous', async () => {
    const before = ifc('IFC4', [
      ...BUILDING_ONE_STOREY,
      `#8=IFCBUILDINGSTOREY('0YvctVUKr0kugbFTf53O9S',$,'L1',$,$,$,$,$,.ELEMENT.,3.);`,
      `#9=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9T',$,$,$,#4,(#8));`,
      `#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',$,'w',$,$,$,$,$,$);`,
    ])
    const { out, report } = await fix(before)
    expect(report.containment).toEqual({ contained: 0, moved: 0, leftAmbiguous: 1 })
    expect(of(await validate(out), 'RULE_ORPHAN_ELEMENT')).toHaveLength(1)
  }, 60000)

  it('civil model without a building: orphans go to the only site', async () => {
    const before = ifc('IFC4X3_ADD2', [PROJECT, SITE, AGG_SITE, PIPE])
    const { out, report } = await fix(before)
    expect(report.containment.contained).toBe(1)
    expect(of(await validate(out), 'RULE_ORPHAN_ELEMENT')).toEqual([])
  }, 60000)
})

describe('Optional IfcSite (buildingSMART IFC 4.3 sample models)', () => {
  const B = `#4=IFCBUILDING('0YvctVUKr0kugbFTf53O9O',$,'B',$,$,$,$,$,.ELEMENT.,$,$,$);`
  it('a building directly under the project is fine when the model has no site', async () => {
    const issues = await validate(ifc('IFC4X3_ADD2', [PROJECT, B, `#5=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9P',$,$,$,#1,(#4));`]))
    expect(of(issues, 'RULE_SPATIAL_HIERARCHY')).toEqual([])
  }, 60000)
  it('…but is flagged when a site exists and is skipped', async () => {
    const issues = await validate(ifc('IFC4', [PROJECT, SITE, AGG_SITE, B, `#5=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9P',$,$,$,#1,(#4));`]))
    expect(of(issues, 'RULE_SPATIAL_HIERARCHY')).toHaveLength(1)
  }, 60000)
  it('an element without a Name is a warning (Name is OPTIONAL)', async () => {
    const issues = await validate(ifc('IFC4', [PROJECT, SITE, AGG_SITE,
      `#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',$,$,$,$,$,$,$,$);`,
      `#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#11),#2);`]))
    expect(of(issues, 'RULE_EMPTY_NAME').map((i) => i.severity)).toEqual(['warning'])
  }, 60000)
})

describe('IFC 4.3 structures the standard allows, and the one it forbids', () => {
  const rel = (n: number, parent: number, child: number) =>
    `#${n}=IFCRELAGGREGATES('5${String(n).padStart(21, 'a')}',$,$,$,#${parent},(#${child}));`
  const BRIDGE = `#4=IFCBRIDGE('0YvctVUKr0kugbFTf53O9O',$,'Bridge',$,$,$,$,$,.ELEMENT.,$);`

  it('a road part on a bridge and a storey in a facility are not errors', async () => {
    const issues = await validate(ifc('IFC4X3_ADD2', [
      PROJECT, SITE, AGG_SITE, BRIDGE, rel(5, 2, 4),
      `#6=IFCROADPART('0YvctVUKr0kugbFTf53O9Q',$,'Deck lane',$,$,$,$,$,.ELEMENT.,$,$);`, rel(7, 4, 6),
      `#8=IFCBUILDINGSTOREY('0YvctVUKr0kugbFTf53O9R',$,'Control room',$,$,$,$,$,.ELEMENT.,0.);`, rel(9, 4, 8),
    ]))
    expect(of(issues, 'RULE_SPATIAL_HIERARCHY')).toEqual([])
  }, 60000)

  it('a storey outside a building is still an error in IFC4', async () => {
    const issues = await validate(ifc('IFC4', [
      PROJECT, SITE, AGG_SITE,
      `#8=IFCBUILDINGSTOREY('0YvctVUKr0kugbFTf53O9R',$,'L0',$,$,$,$,$,.ELEMENT.,0.);`, rel(9, 2, 8),
    ]))
    expect(of(issues, 'RULE_SPATIAL_HIERARCHY')).toHaveLength(1)
  }, 60000)

  it('an alignment contained in the site is flagged; aggregated and referenced is fine', async () => {
    const ALIGNMENT = `#10=IFCALIGNMENT('1aaaaaaaaaaaaaaaaaaaaa',$,'Axis 1',$,$,$,$,$);`
    const bad = await validate(ifc('IFC4X3_ADD2', [
      PROJECT, SITE, AGG_SITE, ALIGNMENT,
      `#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#2);`,
    ]))
    expect(of(bad, 'RULE_WRONG_CONTAINER').map((i) => [i.expressId, i.severity])).toEqual([[10, 'warning']])
    const good = await validate(ifc('IFC4X3_ADD2', [
      PROJECT, SITE, AGG_SITE, ALIGNMENT, rel(11, 1, 10),
      `#20=IFCRELREFERENCEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#2);`,
    ]))
    expect(of(good, 'RULE_WRONG_CONTAINER')).toEqual([])
    expect(of(good, 'RULE_ORPHAN_ELEMENT')).toEqual([])
  }, 60000)
})

describe('a heavy model read from the disk in pieces', () => {
  const file = ifc('IFC4', [PROJECT, SITE, AGG_SITE, PIPE, `/* ${'padding '.repeat(6000)}*/`,
    `#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#2);`])
  const g = globalThis as unknown as { FileReaderSync?: unknown; onmessage: (e: { data: unknown }) => void }
  // Node has no FileReaderSync: `now` is what the disk holds when it is read.
  const run = async (type: string, now: ArrayBuffer | null): Promise<Reply[]> => {
    const id = `disk${n++}`
    const disk = onDisk(new Blob([file]), file, 1)!
    const cut = { size: file.byteLength, slice: (a: number, b: number) => ({ a, b }) }
    g.FileReaderSync = class { readAsArrayBuffer(p: { a: number; b: number }) { if (!now) throw new Error('NotReadableError'); return now.slice(p.a, p.b) } }
    g.onmessage({ data: { type, id, disk: { ...disk, file: cut }, rules: DEFAULT_RULES } })
    const ends = ['done', 'tree-done', 'error', 'need-bytes']
    for (let i = 0; i < 500 && !replies.some((m) => m.id === id && ends.includes(m.type)); i++) await new Promise((r) => setTimeout(r, 20))
    delete g.FileReaderSync
    return replies.filter((m) => m.id === id)
  }
  const plain = (issues: ValidationIssue[]) => issues.map(({ id: _, ...rest }) => rest)

  it('gives the same issues and context as the bytes', async () => {
    const id = `whole${n++}`
    g.onmessage({ data: { type: 'validate', id, buffer: file.slice(0), rules: DEFAULT_RULES } })
    for (let i = 0; i < 500 && !replies.some((m) => m.id === id && m.type === 'done'); i++) await new Promise((r) => setTimeout(r, 20))
    const whole = replies.find((m) => m.id === id && m.type === 'done')!.result!
    const pieces = (await run('validate', file)).find((m) => m.type === 'done')!.result!
    expect(whole.issues.length).toBeGreaterThan(0)
    expect(plain(pieces.issues)).toEqual(plain(whole.issues))
    expect(pieces.contextSummary).toEqual(whole.contextSummary)
  }, 60000)

  it('builds the tree from it', async () => {
    expect((await run('build-tree', file)).map((m) => m.type)).toEqual(['tree', 'tree-done'])
  }, 60000)

  it('asks for the bytes, and says nothing else, when the file changed or cannot be read', async () => {
    const saved = file.slice(0)
    new Uint8Array(saved)[60] ^= 1
    for (const type of ['validate', 'build-tree']) for (const now of [saved, null]) {
      expect((await run(type, now)).map((m) => m.type)).toEqual(['need-bytes'])
    }
  }, 60000)
})
