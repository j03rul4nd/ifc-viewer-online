import { describe, expect, it } from 'vitest'
import signatures from '../../knowledge/signatures.json'
import type { SignaturesPack } from '../../knowledge/types'
import { applyContextOverride, detectContext } from './detect'
import { guessJurisdiction } from './jurisdiction'
import type { ContextSummaryV1 } from './types'

const pack = signatures as unknown as SignaturesPack

function mk(p: Partial<ContextSummaryV1>): ContextSummaryV1 {
  const classCounts = p.classCounts ?? {}
  return {
    v: 1, schema: 'IFC4', header: {}, classCounts,
    totalElements: p.totalElements ?? Object.values(classCounts).reduce((a, b) => a + b, 0),
    spatialRoots: ['IfcBuilding'], storeyCount: 3,
    hasAlignment: { any: false, horizontal: false, vertical: false, cant: false, referents: 0 },
    hasLinearPlacement: false, psetNames: {}, qtoPresence: 0, spaceNameSamples: [], statusValues: {},
    classificationSystems: {}, profileNameSamples: [], materialNameSamples: [], geo: { hasMapConversion: false },
    postal: {}, lengthUnit: { name: 'METRE', prefix: 'MILLI' }, nameLangHints: {}, proxyShare: 0,
    ...p,
  }
}

// Golden summaries: expected top project type, country and other facets per fixture.
const GOLDEN: { name: string; s: ContextSummaryV1; type: string; country?: string; discipline?: string; tool?: string; phase?: string }[] = [
  {
    name: 'residential (Spain, Archicad)', type: 'residential', country: 'ES', discipline: 'architecture', tool: 'archicad',
    s: mk({
      header: { originatingSystem: 'ARCHICAD-64 27.0.0 INT FULL Windows' },
      classCounts: { IfcWall: 400, IfcDoor: 90, IfcWindow: 120, IfcSlab: 40, IfcStair: 3, IfcSpace: 60 },
      spaceNameSamples: ['Dormitorio 1', 'Dormitorio 2', 'Cocina', 'Salón', 'Baño', 'Pasillo'],
      postal: { country: 'España', town: 'Vielha' }, nameLangHints: { es: 6 }, storeyCount: 4,
    }),
  },
  {
    name: 'office (UK, Revit, Uniclass)', type: 'office', country: 'UK', tool: 'revit',
    s: mk({
      header: { originatingSystem: 'Autodesk Revit 2024 (ENU)' },
      classCounts: { IfcWall: 900, IfcCurtainWall: 40, IfcCovering: 600, IfcDoor: 200, IfcSpace: 150 },
      spaceNameSamples: ['Office 1.01', 'Meeting Room A', 'Open Plan Office', 'WC', 'Office 2.01'],
      classificationSystems: { 'Uniclass 2015': 3 }, geo: { hasMapConversion: true, epsg: 27700 }, storeyCount: 8,
    }),
  },
  {
    name: 'steel structure (Tekla, NL)', type: 'steel_structure', country: 'NL', discipline: 'structure', tool: 'tekla',
    s: mk({
      header: { originatingSystem: 'Tekla Structures 2024' },
      classCounts: { IfcBeam: 800, IfcColumn: 200, IfcPlate: 1500, IfcMechanicalFastener: 3000, IfcElementAssembly: 600 },
      psetNames: { 'Tekla Common': 2500 }, profileNameSamples: ['HEA200', 'IPE300', 'PL10*200'],
      materialNameSamples: ['S355J2'], geo: { hasMapConversion: true, epsg: 28992 },
    }),
  },
  {
    name: 'MEP heavy', type: 'mep_heavy', discipline: 'mep',
    s: mk({
      classCounts: { IfcDuctSegment: 3000, IfcDuctFitting: 2000, IfcPipeSegment: 2500, IfcPipeFitting: 1800, IfcWall: 50, IfcDistributionSystem: 12 },
    }),
  },
  {
    name: 'road (IFC4X3, Civil 3D)', type: 'road', discipline: 'infra', tool: 'civil3d',
    s: mk({
      schema: 'IFC4X3', header: { originatingSystem: 'Autodesk Civil 3D 2024' }, spatialRoots: ['IfcRoad'],
      classCounts: { IfcCourse: 40, IfcKerb: 20, IfcPavement: 10, IfcEarthworksFill: 5, IfcRoad: 1 },
      hasAlignment: { any: true, horizontal: true, vertical: true, cant: false, referents: 4 }, hasLinearPlacement: true,
    }),
  },
  {
    name: 'rail', type: 'rail', discipline: 'infra',
    s: mk({
      schema: 'IFC4X3', spatialRoots: ['IfcRailway'],
      classCounts: { IfcRail: 200, IfcTrackElement: 400, IfcSignal: 10, IfcRailway: 1 },
      hasAlignment: { any: true, horizontal: true, vertical: true, cant: true, referents: 0 },
    }),
  },
  {
    name: 'bridge', type: 'bridge', discipline: 'infra',
    s: mk({
      schema: 'IFC4X3', spatialRoots: ['IfcBridge'],
      classCounts: { IfcBearing: 8, IfcBeam: 30, IfcPile: 24, IfcSlab: 4, IfcBridge: 1 },
    }),
  },
  {
    name: 'renovation (Germany)', type: 'renovation_heritage', country: 'DE', phase: 'renovation',
    s: mk({
      classCounts: { IfcWall: 300, IfcBuildingElementProxy: 80, IfcAnnotation: 10 }, proxyShare: 0.21,
      statusValues: { EXISTING: 200, DEMOLISH: 40, NEW: 60 }, postal: { country: 'Deutschland' },
    }),
  },
  {
    name: 'site / landscape', type: 'site_landscape', discipline: 'site',
    s: mk({ classCounts: { IfcGeographicElement: 300, IfcEarthworksCut: 4, IfcCivilElement: 20, IfcWall: 5 } }),
  },
  {
    name: 'precast concrete (Singapore)', type: 'concrete_precast_modular', country: 'SG',
    s: mk({
      classCounts: { IfcReinforcingBar: 5000, IfcReinforcingMesh: 100, IfcBeam: 200, IfcColumn: 100, IfcElementAssembly: 300 },
      geo: { hasMapConversion: true, epsg: 3414 },
    }),
  },
]

describe('detectContext — golden summaries', () => {
  for (const g of GOLDEN) {
    it(g.name, () => {
      const ctx = detectContext(g.s, pack)
      expect(ctx.projectTypes[0]?.id).toBe(g.type)
      expect(ctx.projectTypes[0]?.evidence.length).toBeGreaterThan(0)
      if (g.country) expect(ctx.jurisdiction.country).toBe(g.country)
      if (g.discipline) expect(ctx.discipline).toBe(g.discipline)
      if (g.tool) expect(ctx.authoringTool.id).toBe(g.tool)
      if (g.phase) expect(ctx.phase).toBe(g.phase)
    })
  }

  it('keeps types scoring ≥ keepRatioOfMax of the best and sorts them', () => {
    const ctx = detectContext(GOLDEN[2].s, pack)
    const max = ctx.projectTypes[0].score
    for (const t of ctx.projectTypes) expect(t.score).toBeGreaterThanOrEqual(max * pack.keepRatioOfMax)
  })

  it('an empty model has no project type and unknown phase', () => {
    const ctx = detectContext(mk({ classCounts: {} }), pack)
    expect(ctx.projectTypes).toEqual([])
    expect(ctx.phase).toBe('unknown')
    expect(ctx.jurisdiction.country).toBeUndefined()
  })

  it('reads tool version through origin.ts', () => {
    const ctx = detectContext(mk({ header: { originatingSystem: 'Autodesk Revit 2025 (ENU)', preprocessor: 'Exporter 25.1.0.0' } }), pack)
    expect(ctx.authoringTool).toMatchObject({ id: 'revit', version: '2025' })
  })

  it('size bucket uses the larger of element count and file size', () => {
    expect(detectContext(mk({ totalElements: 100, fileSizeMB: 600 }), pack).size).toBe('huge')
    expect(detectContext(mk({ totalElements: 60_000 }), pack).size).toBe('large')
  })
})

describe('jurisdiction', () => {
  it('Spanish room names alone are low confidence', () => {
    const j = guessJurisdiction(mk({ nameLangHints: { es: 10 } }))
    expect(j.country).toBe('ES')
    expect(j.confidence).toBeLessThan(0.3)
  })
  it('postal beats language', () => {
    const j = guessJurisdiction(mk({ postal: { country: 'Nederland' }, nameLangHints: { de: 5 } }))
    expect(j.country).toBe('NL')
    expect(j.evidence[0]).toContain('postal')
  })
  it('site lat/lon used when there is no EPSG', () => {
    expect(guessJurisdiction(mk({ geo: { hasMapConversion: false, siteLatLon: [42.7, 0.8] } })).country).toBe('ES')
  })
})

describe('applyContextOverride', () => {
  it('user choice wins and is marked overridden', () => {
    const ctx = detectContext(GOLDEN[0].s, pack)
    const o = applyContextOverride(ctx, { projectType: 'office', country: 'UK', phase: 'as-built' })
    expect(o.projectTypes[0]).toMatchObject({ id: 'office', evidence: ['user'] })
    expect(o.jurisdiction.country).toBe('UK')
    expect(o.phase).toBe('as-built')
    expect(o.overridden).toEqual({ projectTypes: true, jurisdiction: true, phase: true })
  })
  it('no override returns the same object', () => {
    const ctx = detectContext(GOLDEN[0].s, pack)
    expect(applyContextOverride(ctx, null)).toBe(ctx)
  })
})

describe('FZK-Haus style models (German Archicad, numbered rooms)', () => {
  const fzk = () => mk({
    header: { originatingSystem: 'IFC file generated by GRAPHISOFT ARCHICAD-64 20.0.0 GER FULL Windows version', fileName: 'AC20-FZK-Haus.ifc' },
    classCounts: { IfcWall: 40, IfcSlab: 10, IfcStair: 1, IfcSpace: 7 }, storeyCount: 2,
    spaceNameSamples: ['1', '2', '3', '4', '5', '6', '7', 'Schlafzimmer', 'Bad', 'Buero', 'Wohnen', 'Flur', 'Küche', 'Galerie'],
    nameLangHints: { de: 4 },
  })

  it('detects residential from German room names, ignoring numeric codes', () => {
    expect(detectContext(fzk(), pack).projectTypes[0]?.id).toBe('residential')
  })

  it('detects Germany from the localised Archicad build plus room language', () => {
    const j = guessJurisdiction(fzk())
    expect(j.country).toBe('DE')
    expect(j.evidence).toContain('tool-locale:DE')
  })

  it('a site location still outranks the Archicad locale', () => {
    expect(guessJurisdiction({ ...fzk(), geo: { hasMapConversion: false, siteLatLon: [42.7, 0.8] } }).country).toBe('ES')
  })

  it('no false positives: international Archicad, office rooms, "Badminton" hall', () => {
    const s = mk({
      header: { originatingSystem: 'GRAPHISOFT ARCHICAD 26.0.0 INT FULL' },
      spaceNameSamples: ['Office 1', 'Meeting', 'Badminton hall', 'Lobby'],
    })
    expect(guessJurisdiction(s).country).toBeUndefined()
    expect(detectContext(s, pack).projectTypes.find((t) => t.id === 'residential')).toBeUndefined()
  })
})
