import { describe, it, expect } from 'vitest'
import { parseStepArgs, scanIfc, type ScanFacts } from './federation-scan'
import {
  diagnosePair, diagnoseFederation, matchStoreys, storeyOffset, sharedGridPoint, intersect, georefStatus, actionable,
  type AlignModel,
} from './federation-alignment'

const enc = (s: string) => new TextEncoder().encode(s)

function ifc(opts: { unit?: string; e?: number; n?: number; rot?: [number, number]; site?: [number, number, number]; storeys?: Array<[string, number]>; north?: [number, number]; grid?: Array<[string, [number, number], [number, number]]>; noMap?: boolean }): string {
  const lines: string[] = [
    'ISO-10303-21;', 'HEADER;', "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;',
    opts.unit ?? '#2=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);',
    '#3=IFCUNITASSIGNMENT((#2));',
    "#4=IFCORGANIZATION($,'Acme Structures',$,$,$);",
    "#5=IFCAPPLICATION(#4,'2.1','StructCAD','sc');",
    "#6=IFCPROJECT('0001',$,'P',$,$,$,$,(#10),#3);",
    '#7=IFCCARTESIANPOINT((0.,0.,0.));',
    '#8=IFCAXIS2PLACEMENT3D(#7,$,$);',
    `#9=IFCDIRECTION((${(opts.north ?? [0, 1]).map((x) => x.toFixed(6)).join(',')}));`,
    "#10=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#8,#9);",
  ]
  if (!opts.noMap) {
    const [ab, or] = opts.rot ?? [1, 0]
    lines.push("#11=IFCPROJECTEDCRS('EPSG:25831',$,$,$,$,$,$);")
    lines.push(`#12=IFCMAPCONVERSION(#10,#11,${opts.e ?? 1000},${opts.n ?? 2000},0.,${ab},${or},1.);`)
  }
  const [sx, sy, sz] = opts.site ?? [0, 0, 0]
  lines.push(`#20=IFCCARTESIANPOINT((${sx}.,${sy}.,${sz}.));`)
  lines.push('#21=IFCAXIS2PLACEMENT3D(#20,$,$);')
  lines.push('#22=IFCLOCALPLACEMENT($,#21);')
  lines.push("#23=IFCSITE('s',$,'Site',$,$,#22,$,$,.ELEMENT.,(41,22,0),(2,10,0),0.,$,$);")
  ;(opts.storeys ?? []).forEach(([name, el], i) => lines.push(`#${30 + i}=IFCBUILDINGSTOREY('g${i}',$,'${name}',$,$,$,$,$,.ELEMENT.,${el});`))
  if (opts.grid) {
    const axes: string[] = []
    opts.grid.forEach(([tag, a, b], i) => {
      const base = 100 + i * 4
      lines.push(`#${base}=IFCCARTESIANPOINT((${a[0]},${a[1]}));`)
      lines.push(`#${base + 1}=IFCCARTESIANPOINT((${b[0]},${b[1]}));`)
      lines.push(`#${base + 2}=IFCPOLYLINE((#${base},#${base + 1}));`)
      lines.push(`#${base + 3}=IFCGRIDAXIS('${tag}',#${base + 2},.T.);`)
      axes.push(`#${base + 3}`)
    })
    lines.push(`#90=IFCGRID('gr',$,'Grid',$,$,#22,$,(${axes.join(',')}),$,$,$);`)
  }
  lines.push("#200=IFCWALL('w1',$,'W',$,$,$,$,$,$);", "#201=IFCWALL('w2',$,'W',$,$,$,$,$,$);", "#202=IFCBEAM('b1',$,'B',$,$,$,$,$,$);")
  lines.push('ENDSEC;', 'END-ISO-10303-21;')
  return lines.join('\n')
}

const model = (id: string, facts: ScanFacts, over: Partial<AlignModel> = {}): AlignModel => ({
  id, name: id, facts,
  bounds: { center: { x: 0, y: 5, z: 0 }, size: { x: 20, y: 10, z: 20 } },
  coordination: null,
  transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } },
  ...over,
})

describe('parseStepArgs', () => {
  it('parses strings with escaped quotes, refs, enums, nulls, lists and typed values', () => {
    const v = parseStepArgs("'it''s',#12,.T.,$,*,(1.5,-2.E-3),IFCLABEL('x'),(#1,#2)")
    expect(v[0]).toBe("it's")
    expect(v[1]).toEqual({ ref: 12 })
    expect(v[2]).toEqual({ enum: 'T' })
    expect(v[3]).toBeNull()
    expect(v[4]).toBeNull()
    expect(v[5]).toEqual([1.5, -0.002])
    expect(v[6]).toEqual({ typed: 'IFCLABEL', value: 'x' })
    expect(v[7]).toEqual([{ ref: 1 }, { ref: 2 }])
  })
})

describe('scanIfc', () => {
  it('reads schema, unit, app, map conversion, site, storeys, north and counts', () => {
    const f = scanIfc(enc(ifc({ unit: '#2=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);', site: [5000, 0, 0], storeys: [['Ground', 0], ['Level 1', 3500]], north: [-1, 0] })))
    expect(f.schema).toBe('IFC4')
    expect(f.unitName).toBe('MILLIMETRE')
    expect(f.toMetres).toBe(0.001)
    expect(f.app).toBe('StructCAD 2.1')
    expect(f.organization).toBe('Acme Structures')
    expect(f.mapConversion?.eastings).toBe(1000)
    expect(f.mapConversion?.crs).toBe('EPSG:25831')
    expect(f.site?.location).toEqual([5, 0, 0])
    expect(f.site?.lat).toBeCloseTo(41 + 22 / 60, 6)
    expect(f.storeys).toEqual([{ name: 'Ground', elevation: 0 }, { name: 'Level 1', elevation: 3.5 }])
    expect(f.trueNorthDeg).toBeCloseTo(90, 6)
    expect(f.counts).toEqual({ IFCWALL: 2, IFCBEAM: 1 })
    expect(f.elements).toBe(3)
  })

  it('joins a statement written over several lines and reads grids through the placement', () => {
    const text = ifc({ site: [10, 20, 0], grid: [['A', [0, 0], [0, 50]], ['1', [-5, 5], [40, 5]]] }).replace("#23=IFCSITE('s',", "#23=IFCSITE(\n's',")
    const f = scanIfc(enc(text))
    expect(f.site?.location).toEqual([10, 20, 0])
    expect(f.grid.map((g) => g.tag)).toEqual(['A', '1'])
    expect(f.grid[0].p0).toEqual([10, 20])
  })

  it('reads feet from a conversion-based unit', () => {
    const f = scanIfc(enc(ifc({ unit: "#2=IFCCONVERSIONBASEDUNIT(#1,.LENGTHUNIT.,'FOOT',#50);\n#50=IFCMEASUREWITHUNIT(IFCRATIOMEASURE(0.3048),#51);\n#51=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);" })))
    expect(f.unitName).toBe('FOOT')
    expect(f.toMetres).toBeCloseTo(0.3048, 9)
  })
})

describe('storeys', () => {
  it('matches by name then by nearest elevation and finds the common offset', () => {
    const a = [{ name: 'Ground', elevation: 0 }, { name: 'L1', elevation: 3 }, { name: 'L2', elevation: 6 }]
    const b = [{ name: 'GROUND', elevation: -0.5 }, { name: 'Level one', elevation: 2.5 }, { name: 'x', elevation: 5.5 }]
    expect(matchStoreys(a, b)).toHaveLength(3)
    expect(storeyOffset(a, b)?.offset).toBeCloseTo(0.5, 9)
    expect(storeyOffset(a, b)?.unmatched).toBe(0)
  })
})

describe('grid', () => {
  it('intersects two axes and refuses parallel ones', () => {
    expect(intersect([0, 0], [0, 10], [-5, 3], [5, 3])).toEqual([0, 3])
    expect(intersect([0, 0], [0, 10], [1, 0], [1, 10])).toBeNull()
  })
  it('finds an intersection both files share by tag', () => {
    const fa = scanIfc(enc(ifc({ grid: [['A', [0, 0], [0, 50]], ['1', [-5, 5], [40, 5]]] })))
    const fb = scanIfc(enc(ifc({ grid: [['a', [2, 0], [2, 50]], ['1', [-5, 8], [40, 8]]] })))
    const g = sharedGridPoint(fa, fb)!
    expect(g.pa).toEqual([0, 5, 0])
    expect(g.pb).toEqual([2, 8, 0])
  })
})

describe('diagnosePair', () => {
  it('reports nothing actionable for two files with the same georeference', () => {
    const f = scanIfc(enc(ifc({ storeys: [['G', 0], ['L1', 3]] })))
    const d = diagnosePair(model('a', f), model('b', f))
    expect(d.issues.filter((i) => i.severity !== 'info')).toEqual([])
    expect(d.suggested).toBeNull()
  })

  it('finds a map-conversion offset and suggests the base-point move in scene axes', () => {
    const fa = scanIfc(enc(ifc({ e: 1000, n: 2000 })))
    const fb = scanIfc(enc(ifc({ e: 1010, n: 1995 })))
    const d = diagnosePair(model('a', fa), model('b', fb))
    // B's origin is really 10 m east and 5 m south of A's but is drawn on top of it:
    // east +10 → scene x +10, north −5 → scene z +5.
    expect(d.suggested?.method).toBe('base-point')
    expect(d.suggested?.offset).toEqual({ x: 10, y: 0, z: 5 })
    expect(d.issues.find((i) => i.code === 'base-point')?.severity).toBe('error')
  })

  it('accounts for the map conversion rotation of the moved file', () => {
    const fa = scanIfc(enc(ifc({ e: 0, n: 0 })))
    const fb = scanIfc(enc(ifc({ e: 0, n: 0, rot: [0, 1] })))
    const d = diagnosePair(model('a', fa), model('b', fb))
    expect(d.issues.some((i) => i.code === 'rotation' && i.value === 90)).toBe(true)
  })

  it('falls back to site placements when neither file is georeferenced, and flags a missing georeference', () => {
    const fa = scanIfc(enc(ifc({ noMap: true, site: [0, 0, 0] })))
    const fb = scanIfc(enc(ifc({ noMap: true, site: [3, 4, 0] })))
    const d = diagnosePair(model('a', fa), model('b', fb))
    expect(d.suggested?.method).toBe('base-point')
    expect(d.suggested?.offset).toEqual({ x: -3, y: 0, z: 4 })
    const fc = scanIfc(enc(ifc({})))
    expect(diagnosePair(model('a', fc), model('b', fa)).issues.some((i) => i.code === 'georef-missing')).toBe(true)
  })

  it('flags unit differences, far-apart boxes and storey offsets', () => {
    const fa = scanIfc(enc(ifc({ storeys: [['G', 0], ['L1', 3]] })))
    const fb = scanIfc(enc(ifc({ unit: '#2=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);', storeys: [['G', 1000], ['L1', 4000]] })))
    const d = diagnosePair(model('a', fa), model('b', fb, { bounds: { center: { x: 500, y: 5, z: 0 }, size: { x: 20, y: 10, z: 20 } } }))
    const codes = d.issues.map((i) => i.code)
    expect(codes).toContain('units')
    expect(codes).toContain('far-apart')
    expect(codes).toContain('storey-offset')
    expect(d.fixes.find((f) => f.method === 'storey')?.offset).toEqual({ x: 0, y: -1, z: 0 })
    expect(d.fixes.find((f) => f.method === 'bounds')?.offset).toEqual({ x: -500, y: 0, z: 0 })
    expect(d.issues[0].severity).toBe('error')
  })

  it('takes the viewer coordination and current transform into account', () => {
    const f = scanIfc(enc(ifc({})))
    const d = diagnosePair(model('a', f, { coordination: { x: -100, y: 0, z: 50 } }), model('b', f, { coordination: { x: -100, y: 0, z: 50 }, transform: { position: { x: 7, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } } }))
    expect(d.suggested?.offset).toEqual({ x: -7, y: 0, z: 0 })
  })

  it('offers only box alignment for a hand-rotated model', () => {
    const f = scanIfc(enc(ifc({})))
    const d = diagnosePair(model('a', f), model('b', f, { transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 30, z: 0 } } }))
    expect(d.fixes.map((x) => x.method)).toEqual(['bounds'])
    expect(d.issues.some((i) => i.code === 'hand-rotated')).toBe(true)
  })

  it('diagnoses every model against the reference and counts actionable issues', () => {
    const fa = scanIfc(enc(ifc({ e: 0 })))
    const fb = scanIfc(enc(ifc({ e: 50 })))
    const ds = diagnoseFederation([model('a', fa), model('b', fb), model('c', fa)])
    expect(ds.map((d) => d.b)).toEqual(['b', 'c'])
    expect(actionable(ds)).toBe(1)
    expect(georefStatus(fa)).toBe('map')
    expect(georefStatus(scanIfc(enc(ifc({ noMap: true }))))).toBe('site')
  })
})

describe('real fixtures (tests/fixtures/revision/F8)', () => {
  it('scans architecture, structure and MEP files of one project and finds them aligned', async () => {
    const { readFileSync } = await import('node:fs')
    const read = (d: string) => scanIfc(new Uint8Array(readFileSync(`tests/fixtures/revision/F8/a/BCN-IVO-ZZ-XX-M3-${d}-0001.ifc`)))
    const [a, s, m] = ['A', 'S', 'M'].map(read)
    for (const f of [a, s, m]) {
      expect(f.schema).toMatch(/^IFC/)
      expect(f.toMetres).toBe(1)
      expect(f.elements).toBeGreaterThan(0)
    }
    expect(a.storeys.length).toBeGreaterThan(0)
    const ds = diagnoseFederation([model('A', a), model('S', s), model('M', m)])
    expect(ds.flatMap((d) => d.issues).filter((i) => i.code === 'base-point')).toEqual([])
  })
})
