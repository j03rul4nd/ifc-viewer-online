// @vitest-environment node
// Valid models must not be reported, whatever class they are made of.
//
// Issues #697 and #1087 were one mistake made twice: a rule kept a short,
// hand-written list of IFC classes, and a class nobody thought of got a warning.
// So these tests do not try a few classes: they put EVERY IfcElement class of
// each schema in the same place and compare the ones reported with the full list
// written here. A class that starts (or stops) being reported fails the test,
// and the lists below are where that decision is taken.

import { readFileSync } from 'node:fs'
import { describe, it, expect, beforeAll, vi } from 'vitest'
import * as WebIFC from 'web-ifc'
import { DEFAULT_RULES, RULE_METADATA } from '../types'
import type { ValidationIssue, ValidationResult } from '../types'
import { BUILDING_LEVEL_TYPES, FACILITY_PART_TYPES, FACILITY_TYPES, NETWORK_TYPES, NEVER_CONTAINED_TYPES } from './validator-classes'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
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

// Everything but the clash rules, which need shapes and say nothing about classes.
const RULES = {
  ...Object.fromEntries(Object.entries(DEFAULT_RULES).map(([k, v]) => [k, typeof v === 'boolean' ? !k.includes('CLASH') : v])),
}

let n = 0
async function validate(schema: string, lines: string[], extra: Record<string, unknown> = {}): Promise<ValidationIssue[]> {
  const text = [
    'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
    "FILE_NAME('t.ifc','2026-01-01T00:00:00',(''),(''),'','','');",
    `FILE_SCHEMA(('${schema}'));`, 'ENDSEC;', 'DATA;', ...lines, 'ENDSEC;', 'END-ISO-10303-21;',
  ].join('\n')
  const id = `s${n++}`
  const handler = (globalThis as unknown as { onmessage: (e: { data: unknown }) => void }).onmessage
  handler({ data: { type: 'validate', id, buffer: new TextEncoder().encode(text).buffer, rules: { ...RULES, ...extra }, skipTree: true } })
  let reply: Reply | undefined
  await vi.waitFor(() => {
    reply = replies.find((m) => m.id === id && (m.type === 'done' || m.type === 'error'))
    expect(reply).toBeDefined()
  }, { timeout: 30_000, interval: 10 })
  if (!reply?.result) throw new Error(reply?.message ?? 'no result')
  return reply.result.issues
}

const of = (issues: ValidationIssue[], rule: string) => issues.filter((i) => i.ruleId === rule)

// ── A few lines of STEP ───────────────────────────────────────────────────────

const guid = (id: number) => `'${String(id).padStart(22, '0')}'`
const refs = (ids: number[]) => `(${ids.map((i) => `#${i}`).join(',')})`
const el = (id: number, cls: string) => `#${id}=${cls}(${guid(id)},$,'e${id}',$,$,$,$,$,$);`
const spatial = (id: number, cls: string) => `#${id}=${cls}(${guid(id)},$,'s${id}',$,$,$,$,$,.ELEMENT.,$,$,$);`
const agg = (id: number, whole: number, ...parts: number[]) => `#${id}=IFCRELAGGREGATES(${guid(id)},$,$,$,#${whole},${refs(parts)});`
const contain = (id: number, where: number, ...what: number[]) => `#${id}=IFCRELCONTAINEDINSPATIALSTRUCTURE(${guid(id)},$,$,$,${refs(what)},#${where});`

const SITE = [`#1=IFCPROJECT(${guid(1)},$,'P',$,$,$,$,$,$);`, spatial(2, 'IFCSITE'), agg(3, 1, 2)]
const ROAD = [...SITE, spatial(4, 'IFCROAD'), agg(5, 2, 4)]
const STOREY = [...SITE, spatial(6, 'IFCBUILDING'), agg(7, 2, 6), `#8=IFCBUILDINGSTOREY(${guid(8)},$,'L0',$,$,$,$,$,.ELEMENT.,0.);`, agg(9, 6, 8)]

const code = (name: string) => (WebIFC as unknown as Record<string, number>)[name]
const nameOf = new Map(Object.entries(WebIFC).filter(([k, v]) => /^IFC[A-Z]/.test(k) && typeof v === 'number').map(([k, v]) => [v as unknown as number, k]))
const inheritance = WebIFC.InheritanceDef as unknown as Record<string, Record<number, number[]>>
const SCHEMAS = { IFC2X3: '1', IFC4: '2', IFC4X3_ADD2: '3' }
const elementClasses = (schema: keyof typeof SCHEMAS) =>
  inheritance[SCHEMAS[schema]][code('IFCELEMENT')].map((t) => nameOf.get(t)!).sort()

/** One element of every class, all in the same place; returns the classes `rule` reports there. */
async function reported(rule: string, schema: keyof typeof SCHEMAS, base: string[], where: number | null): Promise<string[]> {
  const classes = elementClasses(schema)
  const ids = classes.map((_, i) => 1000 + i)
  const issues = await validate(schema, [...base, ...classes.map((c, i) => el(ids[i], c)), ...(where === null ? [] : [contain(900, where, ...ids)])])
  return [...new Set(of(issues, rule).map((i) => classes[i.expressId - 1000]))].sort()
}

// ── Every class, in every place the standard lets it be ───────────────────────

const WALLS_AND_SUCH = [
  'IFCBEAM', 'IFCCOLUMN', 'IFCCOVERING', 'IFCDOOR', 'IFCFURNISHINGELEMENT', 'IFCROOF', 'IFCSLAB',
  'IFCSTAIR', 'IFCSTAIRFLIGHT', 'IFCWALL', 'IFCWALLSTANDARDCASE', 'IFCWINDOW',
]
const IFC4_CASES = ['IFCBEAMSTANDARDCASE', 'IFCCOLUMNSTANDARDCASE', 'IFCSLABSTANDARDCASE']

describe('every IfcElement class', () => {
  it('on the site next to a road: only what could be part of the road gets the hint', async () => {
    expect(await reported('RULE_WRONG_CONTAINER', 'IFC4X3_ADD2', ROAD, 2)).toEqual([
      ...WALLS_AND_SUCH.filter((c) => c !== 'IFCFURNISHINGELEMENT'),
      'IFCBEARING', 'IFCBUILDINGELEMENTPROXY', 'IFCCAISSONFOUNDATION', 'IFCCIVILELEMENT', 'IFCCOURSE',
      'IFCEARTHWORKSFILL', 'IFCELEMENTASSEMBLY', 'IFCFOOTING', 'IFCKERB', 'IFCMEMBER', 'IFCMOORINGDEVICE',
      'IFCNAVIGATIONELEMENT', 'IFCPAVEMENT', 'IFCPILE', 'IFCPLATE', 'IFCRAIL', 'IFCRAILING',
      'IFCREINFORCEDSOIL', 'IFCSIGN', 'IFCSIGNAL', 'IFCTRACKELEMENT',
    ].sort())
  }, 60_000)

  it('on the site with no facility and no building: nothing to say', async () => {
    for (const schema of ['IFC2X3', 'IFC4', 'IFC4X3_ADD2'] as const) {
      expect(await reported('RULE_WRONG_CONTAINER', schema, SITE, 2), schema).toEqual([])
    }
  }, 60_000)

  it('on the site of a building model: only what belongs inside a building', async () => {
    expect(await reported('RULE_WRONG_CONTAINER', 'IFC2X3', STOREY, 2)).toEqual(WALLS_AND_SUCH)
    expect(await reported('RULE_WRONG_CONTAINER', 'IFC4', STOREY, 2)).toEqual([...WALLS_AND_SUCH, ...IFC4_CASES].sort())
    expect(await reported('RULE_WRONG_CONTAINER', 'IFC4X3_ADD2', STOREY, 2)).toEqual([])
  }, 60_000)

  it('straight in a building that has storeys: networks and foundations are fine there', async () => {
    const expected = [...WALLS_AND_SUCH, 'IFCMEMBER', 'IFCPLATE', 'IFCRAILING']
    expect(await reported('RULE_ELEMENT_IN_BUILDING', 'IFC2X3', STOREY, 6)).toEqual([...expected].sort())
    expect(await reported('RULE_ELEMENT_IN_BUILDING', 'IFC4', STOREY, 6)).toEqual([...expected, ...IFC4_CASES].sort())
    expect(await reported('RULE_ELEMENT_IN_BUILDING', 'IFC4X3_ADD2', STOREY, 6)).toEqual([...expected].sort())
  }, 60_000)

  it('contained anywhere is never an orphan, and in a storey nothing about its place is reported', async () => {
    for (const schema of ['IFC2X3', 'IFC4', 'IFC4X3_ADD2'] as const) {
      for (const rule of ['RULE_ORPHAN_ELEMENT', 'RULE_WRONG_CONTAINER', 'RULE_ELEMENT_IN_BUILDING', 'RULE_SPATIAL_HIERARCHY']) {
        expect(await reported(rule, schema, STOREY, 8), `${schema} ${rule}`).toEqual([])
      }
    }
  }, 120_000)

  it('contained nowhere: features, which the standard forbids to contain, are not orphans', async () => {
    const features = inheritance['3'][code('IFCFEATUREELEMENT')].map((t) => nameOf.get(t))
    const orphans = await reported('RULE_ORPHAN_ELEMENT', 'IFC4X3_ADD2', STOREY, null)
    expect(orphans.filter((c) => features.includes(c))).toEqual([])
    expect(orphans).toContain('IFCPIPESEGMENT')
    expect(orphans).toContain('IFCEARTHWORKSFILL')
  }, 60_000)
})

describe('every IFC 4.3 facility and facility part', () => {
  const facilities = FACILITY_TYPES.map((t) => nameOf.get(t)!)
  const parts = FACILITY_PART_TYPES.map((t) => nameOf.get(t)!)

  it('are the ones the schema has', () => {
    expect([...facilities, ...parts].sort()).toEqual([
      'IFCBRIDGE', 'IFCBRIDGEPART', 'IFCFACILITY', 'IFCFACILITYPART', 'IFCFACILITYPARTCOMMON', 'IFCMARINEFACILITY',
      'IFCMARINEPART', 'IFCRAILWAY', 'IFCRAILWAYPART', 'IFCROAD', 'IFCROADPART',
    ])
  })

  it('may sit in any facility, part or building, and hold buildings, storeys and spaces', async () => {
    const lines = [...SITE]
    const roots: number[] = []
    let id = 100
    for (const parent of [...facilities, ...parts, 'IFCBUILDING']) {
      const p = id++
      const children = [...facilities, ...parts, 'IFCBUILDING', 'IFCBUILDINGSTOREY', 'IFCSPACE'].map((c) => {
        lines.push(spatial(id, c))
        return id++
      })
      lines.push(spatial(p, parent), agg(id++, p, ...children))
      if (!parts.includes(parent)) roots.push(p)
    }
    // A part needs a facility above it: hang the ones made as parents from the first facility.
    const loose = lines.filter((l) => parts.some((c) => l.includes(`=${c}(`))).map((l) => Number(/^#(\d+)/.exec(l)![1]))
      .filter((x) => !lines.some((l) => l.includes('IFCRELAGGREGATES') && new RegExp(`[(,]#${x}[,)]`).test(l.split('$,$,$,')[1].replace(/^#\d+,/, ''))))
    lines.push(agg(id++, 2, ...roots), agg(id++, roots[0], ...loose))
    expect(of(await validate('IFC4X3_ADD2', lines), 'RULE_SPATIAL_HIERARCHY')).toEqual([])
  }, 60_000)

  it('a part outside any facility is still an error', async () => {
    for (const part of parts) {
      const issues = await validate('IFC4X3_ADD2', [...SITE, spatial(4, part), agg(5, 2, 4)])
      expect(of(issues, 'RULE_SPATIAL_HIERARCHY').map((i) => i.expressId), part).toEqual([4])
    }
  }, 60_000)

  it('are read in IFC 4.2 files too: a building on a bridge', async () => {
    const issues = await validate('IFC4X2', [...SITE, spatial(4, 'IFCBRIDGE'), agg(5, 2, 4), spatial(6, 'IFCBUILDING'), agg(7, 4, 6)])
    expect(of(issues, 'RULE_SPATIAL_HIERARCHY')).toEqual([])
  }, 60_000)
})

// ── Valid models that used to be reported ─────────────────────────────────────

describe('valid models are not reported', () => {
  const material = [`#30=IFCMATERIAL('C',$,$);`]

  it('an assembly made of network parts on the site; one with a kerb in it still gets the hint', async () => {
    const issues = await validate('IFC4X3_ADD2', [
      ...ROAD,
      el(10, 'IFCELEMENTASSEMBLY'), el(11, 'IFCPIPESEGMENT'), el(12, 'IFCDISTRIBUTIONCHAMBERELEMENT'), agg(13, 10, 11, 12),
      el(14, 'IFCELEMENTASSEMBLY'), el(15, 'IFCPIPESEGMENT'), el(16, 'IFCKERB'), agg(17, 14, 15, 16),
      contain(20, 2, 10, 14),
    ])
    expect(of(issues, 'RULE_WRONG_CONTAINER').map((i) => i.expressId)).toEqual([14])
  }, 60_000)

  it('a cut taken from a fill is not an orphan', async () => {
    const issues = await validate('IFC4X3_ADD2', [
      ...ROAD, el(10, 'IFCEARTHWORKSFILL'), el(11, 'IFCEARTHWORKSCUT'),
      `#12=IFCRELVOIDSELEMENT(${guid(12)},$,$,$,#10,#11);`, contain(20, 4, 10),
    ])
    expect(of(issues, 'RULE_ORPHAN_ELEMENT')).toEqual([])
  }, 60_000)

  it('a cut taken from nothing is an opening without a host', async () => {
    const issues = await validate('IFC4X3_ADD2', [...ROAD, el(11, 'IFCEARTHWORKSCUT')])
    expect(of(issues, 'RULE_ORPHAN_ELEMENT')).toEqual([])
    expect(of(issues, 'RULE_OPENING_WITHOUT_HOST').map((i) => [i.expressId, i.ifcClass])).toEqual([[11, 'IfcEarthworksCut']])
  }, 60_000)

  it('the steel of the rebar is not the material of its wall', async () => {
    const issues = await validate('IFC4', [
      ...STOREY, ...material, el(10, 'IFCWALL'), el(11, 'IFCREINFORCINGBAR'), agg(12, 10, 11), contain(20, 8, 10),
      `#31=IFCRELASSOCIATESMATERIAL(${guid(31)},$,$,$,(#11),#30);`,
    ])
    expect(of(issues, 'RULE_MISSING_MATERIAL').map((i) => i.expressId)).toEqual([10])
  }, 60_000)

  it('a roof with the material on its slabs; one with none anywhere is reported', async () => {
    const issues = await validate('IFC4', [
      ...STOREY, ...material,
      el(10, 'IFCROOF'), el(11, 'IFCSLAB'), agg(12, 10, 11), `#31=IFCRELASSOCIATESMATERIAL(${guid(31)},$,$,$,(#11),#30);`,
      el(14, 'IFCROOF'), el(15, 'IFCSLAB'), agg(16, 14, 15),
      contain(20, 8, 10, 14),
    ])
    expect(of(issues, 'RULE_MISSING_MATERIAL').map((i) => i.expressId).sort()).toEqual([14, 15])
  }, 60_000)

  it('wall layers given once, on the wall type', async () => {
    const issues = await validate('IFC4', [
      ...STOREY, ...material, el(10, 'IFCWALL'), el(11, 'IFCWALL'), contain(20, 8, 10, 11),
      `#32=IFCMATERIALLAYER(#30,0.2,$,$,$,$,$);`, `#33=IFCMATERIALLAYERSET((#32),$,$);`,
      `#34=IFCWALLTYPE(${guid(34)},$,'WT',$,$,$,$,$,$,.STANDARD.);`, `#35=IFCRELDEFINESBYTYPE(${guid(35)},$,$,$,(#10),#34);`,
      `#36=IFCRELASSOCIATESMATERIAL(${guid(36)},$,$,$,(#34),#33);`,
    ])
    expect(of(issues, 'RULE_LOD_MATERIAL_LAYER_MISSING').map((i) => i.expressId)).toEqual([11])
  }, 60_000)

  it('a classification asked for by the name of its system', async () => {
    const lines = [
      ...STOREY, el(10, 'IFCWALL'), contain(20, 8, 10),
      `#30=IFCCLASSIFICATION($,$,$,'Uniclass 2015',$,$,$);`, `#31=IFCCLASSIFICATIONREFERENCE($,'Ss_25','External walls',#30,$,$);`,
      `#32=IFCRELASSOCIATESCLASSIFICATION(${guid(32)},$,$,$,(#10),#31);`,
    ]
    expect(of(await validate('IFC4', lines, { classificationSystems: ['Uniclass'] }), 'RULE_MISSING_CLASSIFICATION')).toEqual([])
    expect(of(await validate('IFC4', lines, { classificationSystems: ['OmniClass'] }), 'RULE_MISSING_CLASSIFICATION')).toHaveLength(1)
  }, 60_000)

  it('pipes grouped in an IfcBuiltSystem', async () => {
    const issues = await validate('IFC4X3_ADD2', [
      ...SITE, el(10, 'IFCPIPESEGMENT'), contain(20, 2, 10),
      `#30=IFCBUILTSYSTEM(${guid(30)},$,'BS',$,$,$,$);`, `#31=IFCRELASSIGNSTOGROUP(${guid(31)},$,$,$,(#10),$,#30);`,
    ])
    expect(of(issues, 'RULE_MEP_SYSTEM_MISSING')).toEqual([])
  }, 60_000)

  it('a building in part buildings, a storey in part storeys', async () => {
    const issues = await validate('IFC4', [
      ...SITE, spatial(6, 'IFCBUILDING'), agg(7, 2, 6), spatial(10, 'IFCBUILDING'), agg(11, 6, 10),
      spatial(8, 'IFCBUILDINGSTOREY'), agg(9, 10, 8), spatial(12, 'IFCBUILDINGSTOREY'), agg(13, 8, 12),
      el(14, 'IFCWALL'), contain(20, 12, 14), el(15, 'IFCWALL'), contain(21, 6, 15),
    ])
    expect(of(issues, 'RULE_MISSING_STOREY')).toEqual([])
    expect(of(issues, 'RULE_EMPTY_STOREY')).toEqual([])
    expect(of(issues, 'RULE_ELEMENT_IN_BUILDING').map((i) => i.expressId)).toEqual([15])
  }, 60_000)

  it('a storey without Elevation, which IFC 4.3 deprecates; in IFC4 it is still asked for', async () => {
    const lines = [...SITE, spatial(6, 'IFCBUILDING'), agg(7, 2, 6), `#8=IFCBUILDINGSTOREY(${guid(8)},$,'L0',$,$,$,$,$,.ELEMENT.,$);`, agg(9, 6, 8)]
    expect(of(await validate('IFC4X3_ADD2', lines), 'RULE_STOREY_ELEVATION_MISSING')).toEqual([])
    expect(of(await validate('IFC4', lines), 'RULE_STOREY_ELEVATION_MISSING')).toHaveLength(1)
  }, 60_000)

  it('five proxies among 200 kerbs are not an overuse; among 20 they are', async () => {
    const model = (kerbs: number) => {
      const ids = Array.from({ length: kerbs + 5 }, (_, i) => 1000 + i)
      return [...ROAD, ...ids.map((id, i) => el(id, i < 5 ? 'IFCBUILDINGELEMENTPROXY' : 'IFCKERB')), contain(900, 4, ...ids)]
    }
    expect(of(await validate('IFC4X3_ADD2', model(200)), 'RULE_PROXY_OVERUSE')).toEqual([])
    const rebar = Array.from({ length: 400 }, (_, i) => el(3000 + i, 'IFCREINFORCINGBAR'))
    expect(of(await validate('IFC4X3_ADD2', [...model(20), ...rebar]), 'RULE_PROXY_OVERUSE')).toHaveLength(5)
    const over = of(await validate('IFC4X3_ADD2', model(20)), 'RULE_PROXY_OVERUSE')
    expect(over).toHaveLength(5)
    expect(over[0].message).toContain('(20% of model elements')
  }, 60_000)
})

// ── The automatic fix follows the same groups ─────────────────────────────────

// ── Second round: what the standard lets a file say in more than one way ──────

describe('each way the standard has of saying it is read', () => {
  const HOUSE = [...SITE, spatial(6, 'IFCBUILDING'), agg(7, 2, 6),
    `#8=IFCBUILDINGSTOREY(${guid(8)},$,'L',$,$,$,$,$,.ELEMENT.,0.);`, agg(9, 6, 8)]
  const storey = (id: number, elevation: string, part = 'ELEMENT') => `#${id}=IFCBUILDINGSTOREY(${guid(id)},$,'L${id}',$,$,$,$,$,.${part}.,${elevation});`
  const pset = (id: number, name: string) => [`#${id}=IFCPROPERTYSINGLEVALUE('A',$,IFCLABEL('x'),$);`, `#${id + 1}=IFCPROPERTYSET(${guid(id + 1)},$,'${name}',$,(#${id}));`]
  const SPACE = `#13=IFCSPACE(${guid(13)},$,'101',$,$,$,$,'Room',.ELEMENT.,$,$);`
  const AREA = ["#40=IFCQUANTITYAREA('NetFloorArea',$,$,12.,$);", `#41=IFCELEMENTQUANTITY(${guid(41)},$,'Qto',$,$,(#40));`]
  const ids = (issues: ValidationIssue[], rule: string) => of(issues, rule).map((i) => i.expressId).sort((a, b) => a - b)

  it('a type is asked for only where the schema has a type class', async () => {
    const classes = ['IFCROOF', 'IFCSTAIR', 'IFCFOOTING', 'IFCPILE', 'IFCWALL', 'IFCWALLSTANDARDCASE', 'IFCDOOR', 'IFCWINDOW', 'IFCSLAB', 'IFCFURNISHINGELEMENT']
    const lines = [...HOUSE, ...classes.map((c, i) => el(10 + i, c)), contain(30, 8, ...classes.map((_, i) => 10 + i))]
    const asked = async (schema: string) => ids(await validate(schema, lines), 'RULE_MISSING_TYPE').map((id) => classes[id - 10])
    expect(await asked('IFC2X3')).toEqual(classes.slice(4))
    expect(await asked('IFC4')).toEqual(classes)
    expect(await asked('IFC4X3_ADD2')).toEqual(classes)
  })

  it('a covering linked to what it covers needs no container; a loose one, or one on a loose wall, does', async () => {
    const lines = [...HOUSE, SPACE, agg(14, 8, 13), el(10, 'IFCWALL'), el(11, 'IFCWALL'), contain(20, 8, 10),
      // 15: a space that is part of nothing. 25 covers it alone; 26 covers it and the placed space.
      SPACE.replace(/13/g, '15'), el(25, 'IFCCOVERING'), el(26, 'IFCCOVERING'),
      `#35=IFCRELCOVERSSPACES(${guid(35)},$,$,$,#15,(#25,#26));`, `#36=IFCRELCOVERSBLDGELEMENTS(${guid(36)},$,$,$,#11,(#26));`,
      `#37=IFCRELCOVERSSPACES(${guid(37)},$,$,$,#13,(#26));`,
      ...[21, 22, 23, 24].map((id) => el(id, 'IFCCOVERING')),
      `#31=IFCRELCOVERSBLDGELEMENTS(${guid(31)},$,$,$,#10,(#21));`,
      `#32=IFCRELCOVERSSPACES(${guid(32)},$,$,$,#13,(#22));`,
      `#33=IFCRELCOVERSBLDGELEMENTS(${guid(33)},$,$,$,#11,(#23));`]
    for (const schema of ['IFC2X3', 'IFC4', 'IFC4X3_ADD2']) {
      expect(ids(await validate(schema, lines), 'RULE_ORPHAN_ELEMENT'), schema).toEqual([11, 23, 24, 25])
    }
  })

  it('every coordinate operation georeferences the model', async () => {
    const far = [`#1=IFCPROJECT(${guid(1)},$,'P',$,$,$,$,(#60),$);`, ...HOUSE.slice(1),
      '#50=IFCCARTESIANPOINT((500000.,4600000.,0.));', '#51=IFCAXIS2PLACEMENT3D(#50,$,$);', '#52=IFCLOCALPLACEMENT($,#51);',
      '#53=IFCCARTESIANPOINT((0.,0.));', '#54=IFCAXIS2PLACEMENT2D(#53,$);', '#55=IFCRECTANGLEPROFILEDEF(.AREA.,$,#54,1.,1.);',
      '#56=IFCDIRECTION((0.,0.,1.));', '#57=IFCCARTESIANPOINT((0.,0.,0.));', '#58=IFCAXIS2PLACEMENT3D(#57,$,$);',
      '#59=IFCEXTRUDEDAREASOLID(#55,#58,#56,3.);', "#60=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5,#58,$);",
      "#61=IFCSHAPEREPRESENTATION(#60,'Body','SweptSolid',(#59));", '#62=IFCPRODUCTDEFINITIONSHAPE($,$,(#61));',
      `#10=IFCWALL(${guid(10)},$,'W',$,$,#52,#62,$,$);`, contain(20, 8, 10), "#63=IFCPROJECTEDCRS('EPSG:25831',$,$,$,$,$,$);"]
    const severity = async (...more: string[]) => of(await validate('IFC4X3_ADD2', [...far, ...more]), 'RULE_COORDINATE_OFFSET').map((i) => i.severity)
    expect(await severity()).toEqual(['warning'])
    expect(await severity('#64=IFCMAPCONVERSION(#60,#63,0.,0.,0.,$,$,$);')).toEqual(['info'])
    expect(await severity('#64=IFCMAPCONVERSIONSCALED(#60,#63,0.,0.,0.,$,$,$,1.,1.,1.);')).toEqual(['info'])
    expect(await severity('#64=IFCRIGIDOPERATION(#60,#63,IFCLENGTHMEASURE(0.),IFCLENGTHMEASURE(0.),$);')).toEqual(['info'])
  })

  it('several property sets in one relation (IfcPropertySetDefinitionSet)', async () => {
    const wall = [...HOUSE, el(10, 'IFCWALL'), contain(20, 8, 10), ...pset(30, 'Pset_WallCommon'), ...pset(32, 'Pset_Other')]
    const asked = async (what: string) => ids(await validate('IFC4', [...wall, `#36=IFCRELDEFINESBYPROPERTIES(${guid(36)},$,$,$,(#10),${what});`],
      { RULE_MISSING_PROPERTY_SET: true, requiredPsets: { IfcWall: ['Pset_WallCommon'] } }), 'RULE_MISSING_PROPERTY_SET')
    expect(await asked('IFCPROPERTYSETDEFINITIONSET((#33,#31))')).toEqual([])
    expect(await asked('IFCPROPERTYSETDEFINITIONSET((#31))')).toEqual([])
    expect(await asked('(#33,#31)')).toEqual([])
    expect(await asked('(#33)')).toEqual([10])
    expect(await asked('#31')).toEqual([])
    expect(await asked('IFCPROPERTYSETDEFINITIONSET((#33))')).toEqual([10])
  })

  it('an empty value inside such a set is still found', async () => {
    const issues = await validate('IFC4', [...HOUSE, el(10, 'IFCWALL'), contain(20, 8, 10), ...pset(30, 'Pset_A'),
      "#32=IFCPROPERTYSINGLEVALUE('Gone',$,$,$);", `#33=IFCPROPERTYSET(${guid(33)},$,'Pset_B',$,(#32));`,
      `#36=IFCRELDEFINESBYPROPERTIES(${guid(36)},$,$,$,(#10),IFCPROPERTYSETDEFINITIONSET((#31,#33)));`])
    expect(of(issues, 'RULE_EMPTY_PROPERTY_VALUE')).toHaveLength(1)
  })

  it('the area of a space: with other sets, on its type, or missing', async () => {
    const room = [...HOUSE, SPACE, agg(14, 8, 13), ...AREA, ...pset(30, 'Pset_Other')]
    const asked = async (...more: string[]) => ids(await validate('IFC4', [...room, ...more]), 'RULE_SPACE_AREA_MISSING')
    expect(await asked(`#42=IFCRELDEFINESBYPROPERTIES(${guid(42)},$,$,$,(#13),IFCPROPERTYSETDEFINITIONSET((#31,#41)));`)).toEqual([])
    expect(await asked(`#43=IFCSPACETYPE(${guid(43)},$,'T',$,$,(#41),$,$,$,.INTERNAL.,$);`, `#44=IFCRELDEFINESBYTYPE(${guid(44)},$,$,$,(#13),#43);`)).toEqual([])
    expect(await asked()).toEqual([13])
  })

  it('the area of a space inside a group of quantities', async () => {
    const room = (name: string) => [...HOUSE, SPACE, agg(14, 8, 13), `#40=IFCQUANTITYAREA('${name}',$,$,12.,$);`, "#39=IFCPHYSICALCOMPLEXQUANTITY('Areas',$,(#40),'floor',$,$);",
      `#41=IFCELEMENTQUANTITY(${guid(41)},$,'Qto',$,$,(#39));`, `#42=IFCRELDEFINESBYPROPERTIES(${guid(42)},$,$,$,(#13),#41);`]
    expect(ids(await validate('IFC4', room('NetFloorArea')), 'RULE_SPACE_AREA_MISSING')).toEqual([])
    expect(ids(await validate('IFC4', room('GrossFloorArea')), 'RULE_SPACE_AREA_MISSING')).toEqual([13])
  })

  it('an IFC2x3 value replaced by IfcRelOverridesProperties is not read twice', async () => {
    const issues = await validate('IFC2X3', [...HOUSE, el(10, 'IFCWALL'), contain(20, 8, 10),
      "#30=IFCPROPERTYSINGLEVALUE('FireRating',$,$,$);", `#31=IFCPROPERTYSET(${guid(31)},$,'P',$,(#30));`, "#32=IFCPROPERTYSINGLEVALUE('FireRating',$,IFCLABEL('EI60'),$);",
      `#36=IFCRELOVERRIDESPROPERTIES(${guid(36)},$,$,$,(#10),#31,(#32));`])
    expect(of(issues, 'RULE_EMPTY_PROPERTY_VALUE')).toEqual([])
  })

  it('IFC2x3 cables are not pipes without a port', async () => {
    const lines = [...HOUSE, ...[10, 11, 12].map((id) => el(id, 'IFCFLOWSEGMENT')), contain(20, 8, 10, 11, 12),
      `#30=IFCDISTRIBUTIONPORT(${guid(30)},$,'p',$,$,$,$,$);`, `#31=IFCRELCONNECTSPORTTOELEMENT(${guid(31)},$,$,$,#30,#10);`,
      `#40=IFCCABLESEGMENTTYPE(${guid(40)},$,'C',$,$,$,$,$,$,.CABLESEGMENT.);`, `#41=IFCRELDEFINESBYTYPE(${guid(41)},$,$,$,(#11),#40);`]
    expect(ids(await validate('IFC2X3', lines), 'RULE_CONNECTED_MEP')).toEqual([12])
  })

  it('a foot given in millimetres is still 0.3048 m', async () => {
    const issues = await validate('IFC4', [`#1=IFCPROJECT(${guid(1)},$,'P',$,$,$,$,$,#71);`, ...HOUSE.slice(1), '#70=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);',
      '#71=IFCUNITASSIGNMENT((#74));', '#72=IFCMEASUREWITHUNIT(IFCLENGTHMEASURE(304.8),#70);', '#73=IFCDIMENSIONALEXPONENTS(1,0,0,0,0,0,0);', "#74=IFCCONVERSIONBASEDUNIT(#73,.LENGTHUNIT.,'FOOT',#72);"])
    expect(of(issues, 'RULE_UNIT_CONSISTENCY').map((i) => [i.severity, /1 unit = (\S+) m/.exec(i.message)?.[1]])).toEqual([['info', '0.3048']])
  })

  it('a building beside the site is odd, not an error; under a space it is one', async () => {
    const under = async (parent: number) => of(await validate('IFC4', [...SITE, `#13=IFCSPACE(${guid(13)},$,'x',$,$,$,$,$,.ELEMENT.,$,$);`, agg(14, 2, 13), spatial(6, 'IFCBUILDING'), agg(7, parent, 6)]), 'RULE_SPATIAL_HIERARCHY').map((i) => i.severity)
    expect(await under(1)).toEqual(['warning'])
    expect(await under(13)).toEqual(['error'])
    expect(await under(2)).toEqual([])
  })

  it('quantities of a wall given on its type', async () => {
    const wall = [...HOUSE, el(10, 'IFCWALL'), el(11, 'IFCWALL'), contain(20, 8, 10, 11), ...AREA,
      `#43=IFCWALLTYPE(${guid(43)},$,'T',$,$,(#41),$,$,$,.STANDARD.);`, `#44=IFCRELDEFINESBYTYPE(${guid(44)},$,$,$,(#10),#43);`]
    expect(ids(await validate('IFC4', wall, { lodLevel: 300 }), 'RULE_LOD_QUANTITY_MISSING')).toEqual([11])
  })

  it('pipes of a unit that is in a system as a whole', async () => {
    const lines = [...HOUSE, el(10, 'IFCELEMENTASSEMBLY'), el(11, 'IFCPIPESEGMENT'), el(12, 'IFCPIPESEGMENT'), agg(13, 10, 11), contain(20, 8, 10, 12),
      `#30=IFCDISTRIBUTIONSYSTEM(${guid(30)},$,'D',$,$,$,.DRAINAGE.);`, `#31=IFCRELASSIGNSTOGROUP(${guid(31)},$,$,$,(#10),$,#30);`]
    expect(ids(await validate('IFC4', lines), 'RULE_MEP_SYSTEM_MISSING')).toEqual([12])
  })

  it('storeys: no order in the standard, so a note; partial ones may share a height; heights are in metres', async () => {
    const units = [`#1=IFCPROJECT(${guid(1)},$,'P',$,$,$,$,$,#71);`, '#70=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);', '#71=IFCUNITASSIGNMENT((#70));', ...SITE.slice(1), spatial(6, 'IFCBUILDING'), agg(7, 2, 6)]
    const topFirst = await validate('IFC4', [...units, storey(8, '3500.'), storey(10, '0.'), agg(9, 6, 8, 10)])
    expect(of(topFirst, 'RULE_STOREY_ELEVATION_ORDER').map((i) => [i.severity, /\((\S+) m\)/.exec(i.message)?.[1]])).toEqual([['info', '0.000']])
    const same = await validate('IFC4', [...units, storey(8, '3500.'), storey(10, '3500.'), agg(9, 6, 8, 10)])
    expect(of(same, 'RULE_STOREY_ELEVATION_DUPLICATE').map((i) => /elevation (\S+) m/.exec(i.message)?.[1])).toEqual(['3.500', '3.500'])
    const wings = await validate('IFC4', [...units, storey(8, '3500.', 'PARTIAL'), storey(10, '3500.', 'PARTIAL'), agg(9, 6, 8, 10)])
    expect(of(wings, 'RULE_STOREY_ELEVATION_DUPLICATE')).toEqual([])
  })
})

describe('auto-fix does not move what is in the right place', () => {
  it('leaves cuts uncontained, and networks and foundations in the building', async () => {
    const { autoFixIfc } = await import('../lib/autofix/fixes')
    const stay = [...BUILDING_LEVEL_TYPES, ...NEVER_CONTAINED_TYPES].map((t) => nameOf.get(t)!)
    expect(stay.length).toBeGreaterThan(NETWORK_TYPES.size)
    const ids = stay.map((_, i) => 1000 + i)
    const inBuilding = ids.slice(0, BUILDING_LEVEL_TYPES.size)
    const src = [
      'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('t.ifc','2026-01-01T00:00:00',(''),(''),'','','');",
      "FILE_SCHEMA(('IFC4X3_ADD2'));", 'ENDSEC;', 'DATA;', ...STOREY, ...stay.map((c, i) => el(ids[i], c)),
      el(900, 'IFCWALL'), contain(901, 6, 900, ...inBuilding), 'ENDSEC;', 'END-ISO-10303-21;',
    ].join('\n')
    const { report } = autoFixIfc(src, { fixMissingType: false, fixDuplicateName: false })
    expect(report.containment).toEqual({ contained: 0, moved: 1, leftAmbiguous: 0 })
  })

  it('leaves a covering with the wall or the space it covers', async () => {
    const { autoFixIfc } = await import('../lib/autofix/fixes')
    const src = [
      'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('t.ifc','2026-01-01T00:00:00',(''),(''),'','','');", "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...STOREY,
      el(900, 'IFCWALL'), contain(901, 8, 900), ...[902, 903, 904].map((id) => el(id, 'IFCCOVERING')),
      `#905=IFCRELCOVERSBLDGELEMENTS(${guid(905)},$,$,$,#900,(#902));`,
      `#906=IFCSPACE(${guid(906)},$,'loose',$,$,$,$,$,.ELEMENT.,$,$);`, `#907=IFCRELCOVERSSPACES(${guid(907)},$,$,$,#906,(#903));`, 'ENDSEC;', 'END-ISO-10303-21;',
    ].join('\n')
    const { report } = autoFixIfc(src, { fixMissingType: false, fixDuplicateName: false })
    expect(report.containment).toEqual({ contained: 2, moved: 0, leftAmbiguous: 0 }) // 903 and 904
  })
})

// ── The severity shown for a rule ─────────────────────────────────────────────

describe('the severity listed for a rule', () => {
  it('is one the worker really gives it', () => {
    const source = readFileSync(new URL('./validator.worker.ts', import.meta.url), 'utf8')
    const given = new Map<string, Set<string>>()
    for (const [, rule, severity] of source.matchAll(/ruleId: '(RULE_\w+)',\s*severity: '(\w+)',/g)) {
      given.set(rule, (given.get(rule) ?? new Set()).add(severity))
    }
    expect(given.size).toBeGreaterThan(30)
    const wrong = [...given].filter(([rule, severities]) => RULE_METADATA[rule] && !severities.has(RULE_METADATA[rule].defaultSeverity))
    expect(wrong.map(([rule]) => rule)).toEqual([])
  })
})
