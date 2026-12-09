// @vitest-environment node
// F4a: georeference + units. Pure planner cases, EPSG normaliser, and the full
// probe -> plan -> applyDiffs -> SaveModel -> OpenModel -> probe round trip
// with the real web-ifc on inline IFC4 and IFC2x3 models (mm and metre).
import { describe, it, expect, beforeAll } from 'vitest'
import { IfcAPI } from 'web-ifc'
import {
  normalizeEpsg, crsIsMetric, inferLengthUnit, classifyStoreyHeight, planGeoFixes, planGeoBatches,
  GEO_CONFIRM_FIXER, type GeoFixId,
} from './geo'
import { probeGeo, type GeoProbeResult } from '../../../workers/probes/geo'
import { applyDiffs } from '../../../workers/export-apply'
import type { GeorefExtraction } from '../../geo/geo-types'

// ── Fixtures ──────────────────────────────────────────────────────────────────

interface ModelOpts {
  schema: 'IFC4' | 'IFC2X3'
  /** Length unit line: 'MILLI', 'CENTI', null (metre) or 'none' (no LENGTHUNIT at all). */
  unit: 'MILLI' | 'CENTI' | null | 'none'
  /** Project units per metre, used to size the geometry and the storeys. */
  k: number
  site: [number, number, number]
  storeys?: number[]
  mapConversion?: { e: number; n: number; h?: number; scale?: number | null; crs: string }
  /** Put the offset in the wall placement instead of the site. */
  offsetInGeometry?: boolean
  /** Site placed relative to a parent placement at this point. */
  siteParent?: [number, number, number]
}

const f = (v: number) => (Number.isInteger(v) ? `${v}.` : String(v))

function model(o: ModelOpts): string {
  const k = o.k
  const unitLine = o.unit === 'none' ? [] : [`#3=IFCSIUNIT(*,.LENGTHUNIT.,${o.unit ? `.${o.unit}.` : '$'},.METRE.);`]
  const units = o.unit === 'none' ? '#4' : '#3'
  const storeys = o.storeys ?? [0, 3 * k, 6 * k]
  const wallLoc = o.offsetInGeometry ? `#90` : '#42'
  const lines = [
    "#1=IFCPROJECT('0pppppppppppppppppppp1',#5,'P',$,$,$,$,(#11),#2);",
    `#2=IFCUNITASSIGNMENT((${units}));`,
    ...unitLine,
    '#4=IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.);',
    '#5=IFCOWNERHISTORY($,$,$,$,$,$,$,0);',
    "#11=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#12,$);",
    '#12=IFCAXIS2PLACEMENT3D(#13,$,$);',
    '#13=IFCCARTESIANPOINT((0.,0.,0.));',
    `#30=IFCSITE('0sssssssssssssssssssss',#5,'Site',$,$,#31,$,$,.ELEMENT.,$,$,$,$,$);`,
    o.siteParent ? '#31=IFCLOCALPLACEMENT(#34,#32);' : '#31=IFCLOCALPLACEMENT($,#32);',
    ...(o.siteParent ? ['#34=IFCLOCALPLACEMENT($,#35);', '#35=IFCAXIS2PLACEMENT3D(#36,$,$);', `#36=IFCCARTESIANPOINT((${o.siteParent.map(f).join(',')}));`] : []),
    '#32=IFCAXIS2PLACEMENT3D(#33,$,$);',
    `#33=IFCCARTESIANPOINT((${o.site.map(f).join(',')}));`,
    "#40=IFCBUILDING('0bbbbbbbbbbbbbbbbbbbbb',#5,'B',$,$,#41,$,$,.ELEMENT.,$,$,$);",
    '#41=IFCLOCALPLACEMENT(#31,#42);',
    '#42=IFCAXIS2PLACEMENT3D(#13,$,$);',
    ...storeys.map((e, i) => `#${50 + i}=IFCBUILDINGSTOREY('0ttttttttttttttttttt${i}',#5,'L${i}',$,$,#59,$,$,.ELEMENT.,${f(e)});`),
    '#59=IFCLOCALPLACEMENT(#41,#42);',
    o.schema === 'IFC4'
      ? "#60=IFCWALL('0wwwwwwwwwwwwwwwwwwwww',#5,'W',$,$,#61,#62,$,$);"
      : "#60=IFCWALL('0wwwwwwwwwwwwwwwwwwwww',#5,'W',$,$,#61,#62,$);",
    `#61=IFCLOCALPLACEMENT(#59,${wallLoc});`,
    '#62=IFCPRODUCTDEFINITIONSHAPE($,$,(#63));',
    "#63=IFCSHAPEREPRESENTATION(#11,'Body','SweptSolid',(#64));",
    `#64=IFCEXTRUDEDAREASOLID(#65,#12,#66,${f(3 * k)});`,
    `#65=IFCRECTANGLEPROFILEDEF(.AREA.,$,#67,${f(5 * k)},${f(0.2 * k)});`,
    '#66=IFCDIRECTION((0.,0.,1.));',
    '#67=IFCAXIS2PLACEMENT2D(#68,$);',
    '#68=IFCCARTESIANPOINT((0.,0.));',
    `#90=IFCAXIS2PLACEMENT3D(#91,$,$);`,
    `#91=IFCCARTESIANPOINT((${f(450000 * k)},${f(4600000 * k)},0.));`,
  ]
  if (o.mapConversion) {
    const m = o.mapConversion
    if (o.schema === 'IFC4') {
      lines.push(`#80=IFCPROJECTEDCRS('${m.crs}',$,$,$,$,$,$);`)
      lines.push(`#81=IFCMAPCONVERSION(#11,#80,${f(m.e)},${f(m.n)},${f(m.h ?? 0)},$,$,${m.scale == null ? '$' : f(m.scale)});`)
    } else {
      lines.push(
        `#82=IFCPROPERTYSINGLEVALUE('Eastings',$,IFCLENGTHMEASURE(${f(m.e)}),$);`,
        `#83=IFCPROPERTYSINGLEVALUE('Northings',$,IFCLENGTHMEASURE(${f(m.n)}),$);`,
        `#84=IFCPROPERTYSINGLEVALUE('OrthogonalHeight',$,IFCLENGTHMEASURE(${f(m.h ?? 0)}),$);`,
        "#85=IFCPROPERTYSET('0mmmmmmmmmmmmmmmmmmmm1',#5,'ePset_MapConversion',$,(#82,#83,#84));",
        "#86=IFCRELDEFINESBYPROPERTIES('0mmmmmmmmmmmmmmmmmmmm2',#5,$,$,(#30),#85);",
        `#87=IFCPROPERTYSINGLEVALUE('Name',$,IFCLABEL('${m.crs}'),$);`,
        "#88=IFCPROPERTYSET('0mmmmmmmmmmmmmmmmmmmm3',#5,'ePset_ProjectedCRS',$,(#87));",
        "#89=IFCRELDEFINESBYPROPERTIES('0mmmmmmmmmmmmmmmmmmmm4',#5,$,$,(#30),#88);",
      )
    }
  }
  return [
    'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
    "FILE_NAME('','',(),(),'','','');", `FILE_SCHEMA(('${o.schema}'));`, 'ENDSEC;', 'DATA;',
    ...lines, 'ENDSEC;', 'END-ISO-10303-21;', '',
  ].join('\n')
}

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

function probe(text: string, lean = false): GeoProbeResult {
  const id = api.OpenModel(new TextEncoder().encode(text))
  try { return probeGeo(api, id, { lean }) } finally { api.CloseModel(id) }
}

let guidN = 0
const guid = () => `0GEO${String(guidN++).padStart(18, '0')}`

/** Probe, apply the selected fixes, save; returns the new text. */
function fix(text: string, fixes: GeoFixId[], epsg: string | null = null): string {
  const p = probe(text)
  const batches = planGeoBatches(p, { fixes, epsg }, guid)
  const id = api.OpenModel(new TextEncoder().encode(text))
  try {
    const errors: string[] = []
    const skipped = applyDiffs(api, id, batches.flatMap((b) => b.diffs), (_d, e) => errors.push(String(e)))
    expect(errors).toEqual([])
    expect(skipped).toBe(0)
    return new TextDecoder().decode(api.SaveModel(id))
  } finally { api.CloseModel(id) }
}

const ids = (p: GeoProbeResult, input = {}) => planGeoFixes(p, input).fixes.map((x) => x.id).sort()

// ── Pure helpers ──────────────────────────────────────────────────────────────

describe('normalizeEpsg', () => {
  it.each([
    ['EPSG:25831', 'EPSG:25831'],
    ['epsg 25831', 'EPSG:25831'],
    ['epsg:25831', 'EPSG:25831'],
    ['EPSG-25830', 'EPSG:25830'],
    ['25831', 'EPSG:25831'],
    [' 2056 ', 'EPSG:2056'],
    ['urn:ogc:def:crs:EPSG::25831', 'EPSG:25831'],
    ['urn:ogc:def:crs:EPSG:6.18:3:27700', null],
    ['http://www.opengis.net/def/crs/EPSG/0/7856', 'EPSG:7856'],
    ['ETRS89 / UTM zone 31N', null],
    ['', null],
    [null, null],
  ])('%s -> %s', (raw, out) => expect(normalizeEpsg(raw)).toBe(out))
})

describe('unit inference', () => {
  it('classifies storey heights', () => {
    expect(classifyStoreyHeight(3)).toBe('METRE')
    expect(classifyStoreyHeight(3000)).toBe('MILLI')
    expect(classifyStoreyHeight(300)).toBe('CENTI')
    expect(classifyStoreyHeight(10)).toBe('FOOT')
    expect(classifyStoreyHeight(50)).toBeNull()
    expect(classifyStoreyHeight(null)).toBeNull()
  })
  it('uses the median storey gap, else wall heights, else nothing', () => {
    expect(inferLengthUnit({ storeyElevations: [0, 3200, 6400, 9600, 30000], wallHeights: [] })).toBe('MILLI')
    expect(inferLengthUnit({ storeyElevations: [0], wallHeights: [2.9, 3.1, 3] })).toBe('METRE')
    expect(inferLengthUnit({ storeyElevations: [], wallHeights: [] })).toBeNull()
  })
})

// ── Planner on hand-made probes ───────────────────────────────────────────────

const ex = { status: 'none' } as GeorefExtraction
const base = (over: Partial<GeoProbeResult> = {}): GeoProbeResult => ({
  kind: 'geo', schema: 'IFC4',
  unit: { unitAssignmentId: 2, unitId: 3, prefix: null, name: 'METRE', conversionBased: false, factor: 1 },
  mapConversion: null, modelContextId: 11,
  site: { expressId: 30, axisPlacementId: 32, location: [0, 0, 0] },
  building: null, storeyElevations: [0, 3, 6], wallHeights: [], sampleCentres: [[2, 1, 1.5]], extraction: ex,
  ...over,
})
const mc = (over: Partial<NonNullable<GeoProbeResult['mapConversion']>> = {}): NonNullable<GeoProbeResult['mapConversion']> => ({
  source: 'entity', crsId: 80, contextId: 11, scaled: false, eastings: 450000, northings: 4600000, orthogonalHeight: 0,
  xAxisAbscissa: null, xAxisOrdinate: null, scale: null, crsName: 'EPSG:25831', mapUnitScale: 1, ...over,
})

describe('planGeoFixes', () => {
  it('a clean metre model proposes nothing', () => {
    expect(planGeoFixes(base({ mapConversion: mc() }))).toMatchObject({ fixes: [], reports: [] })
  })
  it('1. double offset -> site Location to (0,0,z), paid candidate', () => {
    const p = base({ mapConversion: mc(), site: { expressId: 30, axisPlacementId: 32, location: [450000.3, 4600000, 12] },
      sampleCentres: [[450002, 4600001, 1]] })
    const [fx] = planGeoFixes(p).fixes
    expect(fx).toMatchObject({ id: 'doubleOffset', paidCandidate: true, moves: true })
    expect(fx.diffs).toEqual([{ type: 'SET_PLACEMENT_LOCATION', axisPlacementId: 32, oldCoords: [450000.3, 4600000, 12], newCoords: [0, 0, 12] }])
    expect(fx.changes.find((c) => c.field === 'originDistance')?.after).toBe('2 m')
  })
  it('2. mm model on a metre CRS gets Scale 0.001; cm gets 0.01; correct Scale is left alone', () => {
    const mm = base({ unit: { ...base().unit, prefix: 'MILLI', factor: 0.001 }, storeyElevations: [0, 3000], mapConversion: mc() })
    const fx = planGeoFixes(mm).fixes
    expect(fx.map((x) => x.id)).toEqual(['mapScale'])
    expect(fx[0].diffs[0]).toMatchObject({ type: 'SET_MAP_CONVERSION', mode: 'update', scale: 0.001, crsName: 'EPSG:25831', old: { scale: null } })
    expect(fx[0].paidCandidate).toBe(false)
    const cm = base({ unit: { ...base().unit, prefix: 'CENTI', factor: 0.01 }, storeyElevations: [0, 300], mapConversion: mc() })
    expect(planGeoFixes(cm).fixes[0].diffs[0]).toMatchObject({ scale: 0.01 })
    expect(ids(base({ ...mm, mapConversion: mc({ scale: 0.001 }) }))).toEqual([])
    expect(planGeoFixes(base({ ...mm, mapConversion: mc({ scaled: true }) })).reports).toContain('scaledConversion')
  })
  it('3. huge site offset without georeference -> MapConversion + site to origin (needs EPSG)', () => {
    const p = base({ site: { expressId: 30, axisPlacementId: 32, location: [450000, 4600000, 100] },
      sampleCentres: [[450002, 4600001, 101], [450010, 4600020, 102]] })
    const noEpsg = planGeoFixes(p)
    expect(noEpsg.reports).toContain('needsEpsg')
    expect(noEpsg.fixes[0]).toMatchObject({ id: 'createMapConversion', diffs: [] })
    const [fx] = planGeoFixes(p, { epsg: '25831' }).fixes
    expect(fx.paidCandidate).toBe(true)
    expect(fx.diffs[0]).toMatchObject({ type: 'SET_MAP_CONVERSION', mode: 'create', contextId: 11, eastings: 450000, northings: 4600000, orthogonalHeight: 100, scale: null, crsName: 'EPSG:25831', old: null })
    expect(fx.diffs[1]).toMatchObject({ type: 'SET_PLACEMENT_LOCATION', newCoords: [0, 0, 0] })
  })
  it('3b. IFC2x3 huge offset carries GUIDs for the ePsets', () => {
    const p = base({ schema: 'IFC2X3', site: { expressId: 30, axisPlacementId: 32, location: [450000, 4600000, 0] }, sampleCentres: [[450001, 4600001, 0]] })
    const [fx] = planGeoFixes(p, { epsg: 'EPSG:25831', generateGuid: guid }).fixes
    expect(fx.diffs[0]).toHaveProperty('guids.relCrs')
  })
  it('negative: offset in the geometry (not the site) is a report, never a fix', () => {
    const p = base({ site: { expressId: 30, axisPlacementId: 32, location: [450000, 4600000, 0] }, sampleCentres: [[900000, 9200000, 0]] })
    expect(planGeoFixes(p, { epsg: '25831' })).toMatchObject({ fixes: [], reports: ['offsetInGeometry'] })
  })
  it('4. EPSG spelling is renamed on IfcProjectedCRS (free)', () => {
    const [fx] = planGeoFixes(base({ mapConversion: mc({ crsName: 'epsg 25831' }) })).fixes
    expect(fx).toMatchObject({ id: 'epsgPrefix', paidCandidate: false, moves: false })
    expect(fx.diffs).toEqual([{ type: 'RENAME', expressId: 80, field: 'Name', oldValue: 'epsg 25831', newValue: 'EPSG:25831' }])
  })
  it('5. missing / wrong unit inferred from storeys; feet only reported; no signal -> nothing', () => {
    const missing = base({ unit: { unitAssignmentId: 2, unitId: null, prefix: null, name: null, conversionBased: false, factor: 1 }, storeyElevations: [0, 3000, 6000] })
    expect(planGeoFixes(missing).fixes[0].diffs).toEqual([{ type: 'SET_LENGTH_UNIT', unitAssignmentId: 2, oldUnitId: null, prefix: 'MILLI' }])
    const wrong = base({ unit: { ...base().unit, prefix: 'MILLI', factor: 0.001 }, storeyElevations: [0, 3.2, 6.4] })
    expect(planGeoFixes(wrong).fixes[0].diffs[0]).toMatchObject({ oldUnitId: 3, prefix: null })
    expect(planGeoFixes(base({ storeyElevations: [0, 10, 20] })).reports).toEqual(['feetDetected'])
    expect(ids(base({ storeyElevations: [0], wallHeights: [] }))).toEqual([])
  })
  it('EPSG + Scale together write the name once, through SET_MAP_CONVERSION', () => {
    const p = base({ unit: { ...base().unit, prefix: 'MILLI', factor: 0.001 }, storeyElevations: [0, 3000], mapConversion: mc({ crsName: '25831' }) })
    const batches = planGeoBatches(p, { fixes: ['epsgPrefix', 'mapScale'], epsg: null })
    expect(batches).toHaveLength(1)
    expect(batches[0].diffs).toEqual([expect.objectContaining({ type: 'SET_MAP_CONVERSION', scale: 0.001, crsName: 'EPSG:25831' })])
  })
  it('registers as a model-level confirm fixer on the two rules', () => {
    expect(GEO_CONFIRM_FIXER.ruleIds).toEqual(['RULE_COORDINATE_OFFSET', 'RULE_UNIT_CONSISTENCY'])
    expect(GEO_CONFIRM_FIXER.probeIds?.([])).toBeUndefined()
  })
})

// ── Real web-ifc round trips ──────────────────────────────────────────────────

describe('probe + apply round trip', () => {
  it('IFC4 metre model, clean georeference: probe reads it, nothing to fix', () => {
    const p = probe(model({ schema: 'IFC4', unit: null, k: 1, site: [0, 0, 0], mapConversion: { e: 450000, n: 4600000, crs: 'EPSG:25831' } }))
    expect(p.unit).toMatchObject({ unitAssignmentId: 2, unitId: 3, prefix: null, factor: 1 })
    expect(p.mapConversion).toMatchObject({ source: 'entity', crsId: 80, contextId: 11, eastings: 450000, crsName: 'EPSG:25831' })
    expect(p.site).toMatchObject({ expressId: 30, axisPlacementId: 32, location: [0, 0, 0], absolute: [0, 0, 0] })
    expect(p.storeyElevations).toEqual([0, 3, 6])
    expect(p.sampleCentres).toHaveLength(1)
    const [cx, cy, cz] = p.sampleCentres[0]
    expect([cx, cy, cz].map((v) => Math.round(v * 10) / 10)).toEqual([0, 0, 1.5])
    expect(p.extraction.rung).toBe(1)
    expect(planGeoFixes(p).fixes).toEqual([])
  })

  it('IFC4 mm Revit-style: double offset + Scale + EPSG fixed, re-probe is clean', () => {
    const src = model({ schema: 'IFC4', unit: 'MILLI', k: 1000, site: [450000000, 4600000000, 0], mapConversion: { e: 450000, n: 4600000, crs: 'epsg 25831' } })
    const p = probe(src)
    expect(p.unit.factor).toBe(0.001)
    expect(ids(p, { selected: ['epsgPrefix', 'mapScale', 'doubleOffset'] })).toEqual(['doubleOffset', 'epsgPrefix', 'mapScale'])
    const out = fix(src, ['epsgPrefix', 'mapScale', 'doubleOffset'])
    const after = probe(out)
    expect(after.mapConversion).toMatchObject({ scale: 0.001, crsName: 'EPSG:25831', eastings: 450000 })
    expect(after.site?.location).toEqual([0, 0, 0])
    expect(Math.hypot(after.sampleCentres[0][0], after.sampleCentres[0][1])).toBeLessThan(10)
    expect(planGeoFixes(after).fixes).toEqual([])
  })

  it('IFC4 metre model with huge site coordinates: creates IfcMapConversion (LoGeoRef 50)', () => {
    const src = model({ schema: 'IFC4', unit: null, k: 1, site: [450000, 4600000, 120] })
    expect(ids(probe(src), { epsg: '25831' })).toEqual(['createMapConversion'])
    const after = probe(fix(src, ['createMapConversion'], 'epsg:25831'))
    expect(after.mapConversion).toMatchObject({ source: 'entity', contextId: 11, eastings: 450000, northings: 4600000, orthogonalHeight: 120, crsName: 'EPSG:25831', scale: null })
    expect(after.site?.location).toEqual([0, 0, 0])
    expect(after.extraction.rung).toBe(1)
    expect(planGeoFixes(after).fixes).toEqual([])
  })

  it('IFC4 mm model with huge site coordinates: E/N in metres and Scale 0.001', () => {
    const src = model({ schema: 'IFC4', unit: 'MILLI', k: 1000, site: [450000000, 4600000000, 0] })
    const after = probe(fix(src, ['createMapConversion'], '25831'))
    expect(after.mapConversion).toMatchObject({ eastings: 450000, northings: 4600000, scale: 0.001 })
  })

  it('IFC2x3 metre model with huge site coordinates: ePset_MapConversion on the site', () => {
    const src = model({ schema: 'IFC2X3', unit: null, k: 1, site: [450000, 4600000, 0] })
    const after = probe(fix(src, ['createMapConversion'], '25831'))
    expect(after.mapConversion).toMatchObject({ source: 'epset', eastings: 450000, northings: 4600000, crsName: 'EPSG:25831' })
    expect(after.site?.location).toEqual([0, 0, 0])
    expect(after.extraction.rung).toBe(2)
  })

  it('IFC2x3 ePset with a bad EPSG spelling is renamed through the ePset', () => {
    const src = model({ schema: 'IFC2X3', unit: null, k: 1, site: [0, 0, 0], mapConversion: { e: 450000, n: 4600000, crs: 'urn:ogc:def:crs:EPSG::25831' } })
    expect(ids(probe(src))).toEqual(['epsgPrefix'])
    expect(probe(fix(src, ['epsgPrefix'])).mapConversion?.crsName).toBe('EPSG:25831')
  })

  it('IFC2x3 metre model without a length unit gets METRE; IFC4 mm geometry declared metre gets MILLI', () => {
    const noUnit = model({ schema: 'IFC2X3', unit: 'none', k: 1, site: [0, 0, 0] })
    expect(ids(probe(noUnit))).toEqual(['lengthUnit'])
    const fixed = probe(fix(noUnit, ['lengthUnit']))
    expect(fixed.unit).toMatchObject({ prefix: null, name: 'METRE', factor: 1 })
    expect(planGeoFixes(fixed).fixes).toEqual([])

    const wrong = model({ schema: 'IFC4', unit: null, k: 1000, site: [0, 0, 0] })
    expect(ids(probe(wrong))).toEqual(['lengthUnit'])
    expect(probe(fix(wrong, ['lengthUnit'])).unit).toMatchObject({ prefix: 'MILLI', factor: 0.001 })
  })

  it('one storey: wall height gives the unit signal', () => {
    const p = probe(model({ schema: 'IFC4', unit: 'none', k: 1000, site: [0, 0, 0], storeys: [0] }))
    expect(p.wallHeights.map(Math.round)).toEqual([3000])
    expect(inferLengthUnit(p)).toBe('MILLI')
  })

  it('offset in the wall geometry: report only', () => {
    const p = probe(model({ schema: 'IFC4', unit: null, k: 1, site: [100000, 0, 0], offsetInGeometry: true }))
    expect(planGeoFixes(p, { epsg: '25831' })).toMatchObject({ fixes: [], reports: ['offsetInGeometry'] })
  })

  it('lean probe caps the mesh sample', () => {
    const p = probe(model({ schema: 'IFC4', unit: null, k: 1, site: [0, 0, 0] }), true)
    expect(p.sampleCentres.length).toBeLessThanOrEqual(60)
  })
})

// ── v2: feet CRS, PlacementRelTo chain, doubled height ────────────────────────

describe('feet coordinate systems', () => {
  it.each([
    ['EPSG:25831', true], ['2056', true], ['EPSG:27700', true],
    ['EPSG:2263', false], ['3418', false], ['EPSG:26730', false], ['NAD83 / New York Long Island (ftUS)', false],
  ])('crsIsMetric(%s) = %s', (crs, metric) => expect(crsIsMetric(crs)).toBe(metric))

  it('huge coordinates + a feet EPSG: report only, no metre E/N written', () => {
    const p = base({ site: { expressId: 30, axisPlacementId: 32, location: [450000, 4600000, 0] }, sampleCentres: [[450001, 4600001, 0]] })
    expect(planGeoFixes(p, { epsg: 'EPSG:2263' })).toMatchObject({ fixes: [], reports: ['crsNotMetre'] })
    expect(planGeoBatches(p, { fixes: ['createMapConversion'], epsg: '2263' })).toEqual([])
  })
})

describe('site under a parent placement', () => {
  it('probe resolves the absolute site location', () => {
    const p = probe(model({ schema: 'IFC4', unit: null, k: 1, site: [10, 20, 0], siteParent: [450000, 4600000, 5] }))
    expect(p.site).toMatchObject({ location: [10, 20, 0], absolute: [450010, 4600020, 5] })
  })

  it('huge offset in the parent: map conversion from the absolute position, site moved so the absolute is 0', () => {
    const src = model({ schema: 'IFC4', unit: null, k: 1, site: [10, 20, 0], siteParent: [450000, 4600000, 0] })
    const [fx] = planGeoFixes(probe(src), { epsg: '25831' }).fixes
    expect(fx.diffs[0]).toMatchObject({ eastings: 450010, northings: 4600020 })
    expect(fx.diffs[1]).toMatchObject({ type: 'SET_PLACEMENT_LOCATION', newCoords: [-450000, -4600000, 0] })
    const after = probe(fix(src, ['createMapConversion'], '25831'))
    expect(after.site?.absolute).toEqual([0, 0, 0])
    expect(planGeoFixes(after).fixes).toEqual([])
  })

  it('double offset that lives in the parent placement is detected', () => {
    const p = probe(model({ schema: 'IFC4', unit: null, k: 1, site: [0, 0, 0], siteParent: [450000, 4600000, 0], mapConversion: { e: 450000, n: 4600000, crs: 'EPSG:25831' } }))
    const [fx] = planGeoFixes(p).fixes
    expect(fx.id).toBe('doubleOffset')
    expect(fx.diffs[0]).toMatchObject({ newCoords: [-450000, -4600000, 0] })
  })
})

describe('doubled height', () => {
  it('site Z repeating OrthogonalHeight is zeroed with the XY offset', () => {
    const p = base({ mapConversion: mc({ orthogonalHeight: 120 }), site: { expressId: 30, axisPlacementId: 32, location: [450000, 4600000, 120] } })
    expect(planGeoFixes(p).fixes[0].diffs[0]).toMatchObject({ newCoords: [0, 0, 0] })
  })
  it('only Z doubled: offered on its own, XY kept', () => {
    const p = base({ mapConversion: mc({ orthogonalHeight: 120 }), site: { expressId: 30, axisPlacementId: 32, location: [5, 6, 120] } })
    const [fx] = planGeoFixes(p).fixes
    expect(fx.id).toBe('doubleOffset')
    expect(fx.diffs[0]).toMatchObject({ newCoords: [5, 6, 0] })
  })
  it('Z equal to a zero OrthogonalHeight is not "doubled"', () => {
    expect(ids(base({ mapConversion: mc({ orthogonalHeight: 0 }), site: { expressId: 30, axisPlacementId: 32, location: [5, 6, 0] } }))).toEqual([])
  })
  it('round trip in a real IFC4 file', () => {
    const src = model({ schema: 'IFC4', unit: null, k: 1, site: [450000, 4600000, 120], mapConversion: { e: 450000, n: 4600000, h: 120, crs: 'EPSG:25831' } })
    const after = probe(fix(src, ['doubleOffset']))
    expect(after.site?.absolute).toEqual([0, 0, 0])
    expect(planGeoFixes(after).fixes).toEqual([])
  })
})
