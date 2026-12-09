// @vitest-environment node
// F4c: qto probe (real web-ifc) + planner, in mm and m projects, IFC2x3 and IFC4.
import { describe, it, expect, beforeAll } from 'vitest'
import {
  IfcAPI, IFCELEMENTQUANTITY, IFCLSHAPEPROFILEDEF, IFCUSHAPEPROFILEDEF, IFCTSHAPEPROFILEDEF,
  IFCRECTANGLEHOLLOWPROFILEDEF, IFCCIRCLEHOLLOWPROFILEDEF,
} from 'web-ifc'
import { probeQto, meshVolumeArea, profileArea, type QtoProbeResult } from '../../../workers/probes/qto'
import { applyDiffs } from '../../../workers/export-apply'
import { planQtoFixes, qtoFixer, qtoNameFor, QTO_FREE_LIMIT, QTO_METHOD, summariseQto, toProjectUnits, writableQtoIds } from './qto'
import type { EditDiff, ValidationIssue } from '../../../types'

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

type Schema = 'IFC4' | 'IFC2X3'
type Unit = 'mm' | 'm'

/** One element extruded along Z with the given profile line (#30), in `unit`. */
function model(schema: Schema, unit: Unit, cls: string, profile: string, depth: number, extra: string[] = []): string {
  const tail = schema === 'IFC4' ? ',.NOTDEFINED.' : ''
  const prefix = unit === 'mm' ? '.MILLI.' : '$'
  return [
    'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('','',(),(),'','','');",
    `FILE_SCHEMA(('${schema}'));`, 'ENDSEC;', 'DATA;',
    "#1=IFCPERSON($,$,'x',$,$,$,$,$);", "#2=IFCORGANIZATION($,'o',$,$,$);", '#3=IFCPERSONANDORGANIZATION(#1,#2,$);',
    "#4=IFCAPPLICATION(#2,'1','a','a');", '#5=IFCOWNERHISTORY(#3,#4,$,.ADDED.,$,$,$,0);',
    `#6=IFCSIUNIT(*,.LENGTHUNIT.,${prefix},.METRE.);`,
    '#7=IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.);', '#8=IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.);',
    '#9=IFCSIUNIT(*,.MASSUNIT.,.KILO.,.GRAM.);', '#11=IFCUNITASSIGNMENT((#6,#7,#8,#9));',
    '#12=IFCCARTESIANPOINT((0.,0.,0.));', '#13=IFCDIRECTION((0.,0.,1.));', '#14=IFCDIRECTION((1.,0.,0.));',
    '#15=IFCAXIS2PLACEMENT3D(#12,#13,#14);',
    "#16=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#15,$);",
    "#17=IFCPROJECT('0aaaaaaaaaaaaaaaaaaaaa',#5,'P',$,$,$,$,(#16),#11);",
    '#20=IFCLOCALPLACEMENT($,#15);',
    '#21=IFCCARTESIANPOINT((0.,0.));', '#22=IFCAXIS2PLACEMENT2D(#21,$);',
    profile,
    `#31=IFCEXTRUDEDAREASOLID(#30,#15,#13,${depth});`,
    "#32=IFCSHAPEREPRESENTATION(#16,'Body','SweptSolid',(#31));",
    '#33=IFCPRODUCTDEFINITIONSHAPE($,$,(#32));',
    `#40=${cls}('1aaaaaaaaaaaaaaaaaaaaa',#5,'E1',$,$,#20,#33,$${tail});`,
    ...extra,
    'ENDSEC;', 'END-ISO-10303-21;', '',
  ].join('\n')
}

function probe(src: string, ids = [40], lean = false): QtoProbeResult {
  const id = api.OpenModel(new TextEncoder().encode(src))
  try { return probeQto(api, id, { ids, lean }) } finally { api.CloseModel(id) }
}

const steel = [
  "#50=IFCMATERIAL('S355'" + ');',
  "#51=IFCRELASSOCIATESMATERIAL('2aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#40),#50);",
]

// 1 m cube; IPE 200 without fillets (h 200, b 100, tw 5.6, tf 8.5), 6 m long.
const cube = (u: Unit) => `#30=IFCRECTANGLEPROFILEDEF(.AREA.,$,#22,${u === 'mm' ? '1000.,1000.' : '1.,1.'});`
const ipe = (u: Unit) => {
  // Outline of the section as a closed polyline (web-ifc's parametric I-shape
  // tessellation is not exact), counter-clockwise, in project units.
  const k = u === 'mm' ? 1 : 0.001
  const h = 100, b = 50, tw = 2.8, tf = 8.5
  const pts = [[-b, -h], [b, -h], [b, -h + tf], [tw, -h + tf], [tw, h - tf], [b, h - tf], [b, h], [-b, h],
    [-b, h - tf], [-tw, h - tf], [-tw, -h + tf], [-b, -h + tf], [-b, -h]]
  const ids = pts.map((_, i) => 70 + i)
  return [
    ...pts.map(([x, y], i) => `#${ids[i]}=IFCCARTESIANPOINT((${(x * k).toFixed(6)},${(y * k).toFixed(6)}));`),
    `#69=IFCPOLYLINE((${ids.map((i) => `#${i}`).join(',')}));`,
    "#30=IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,'IPE200',#69);",
  ].join('\n')
}
const IPE_AREA = 2 * 0.1 * 0.0085 + (0.2 - 2 * 0.0085) * 0.0056 // m²

describe('qto probe (web-ifc)', () => {
  for (const u of ['mm', 'm'] as const) {
    it(`${u}: cube volume 1 m³ and 6 m² area (±0.5 %), units read`, () => {
      const r = probe(model('IFC4', u, 'IFCWALL', cube(u), u === 'mm' ? 1000 : 1))
      expect(r.units?.length).toBeCloseTo(u === 'mm' ? 0.001 : 1, 9)
      expect(r.units?.mass).toBe(1)
      const [el] = r.elements!
      expect(el.volume).toBeGreaterThan(0.995); expect(el.volume).toBeLessThan(1.005)
      expect(el.area).toBeCloseTo(6, 2)
      expect(el.depth).toBeCloseTo(1, 6)
      expect(el.profileX).toBeCloseTo(1, 6)
    })

    it(`${u}: IPE200 × 6 m volume (±0.5 %), steel from material`, () => {
      const r = probe(model('IFC4', u, 'IFCBEAM', ipe(u), u === 'mm' ? 6000 : 6, steel))
      const [el] = r.elements!
      const expected = IPE_AREA * 6
      expect(Math.abs(el.volume - expected) / expected).toBeLessThan(0.005)
      expect(el.depth).toBeCloseTo(6, 6)
      expect(el.steel).toBe(true)
      expect(el.materials).toEqual(['S355'])
    })
  }

  it('lists existing quantity sets, and unsupported ids as excluded', () => {
    const r = probe(model('IFC4', 'm', 'IFCBEAM', ipe('m'), 6, [
      "#60=IFCQUANTITYLENGTH('Length',$,$,6.,$);",
      "#61=IFCELEMENTQUANTITY('3aaaaaaaaaaaaaaaaaaaaa',#5,'Qto_BeamBaseQuantities',$,'m',(#60));",
      "#62=IFCRELDEFINESBYPROPERTIES('3bbbbbbbbbbbbbbbbbbbbb',#5,$,$,(#40),#61);",
    ]), [40, 12])
    expect(r.elements![0].existingQtos).toEqual(['Qto_BeamBaseQuantities'])
    expect(r.excluded).toEqual([expect.objectContaining({ expressId: 12, reason: 'unsupported-class' })])
  })

  it('lean caps the ids at 200; no ids = model-level no-op', () => {
    const many = [40, ...Array.from({ length: 300 }, (_, i) => 1000 + i)]
    const r = probe(model('IFC4', 'm', 'IFCBEAM', ipe('m'), 6), many, true)
    expect(r.elements!.length + r.excluded!.length).toBe(200)
    expect(probe(model('IFC4', 'm', 'IFCBEAM', ipe('m'), 6), [])).toEqual({ kind: 'qto' })
  })
})

describe('meshVolumeArea', () => {
  it('flags an open mesh', () => {
    // A single triangle: no volume.
    const r = meshVolumeArea([{ verts: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0], idx: [0, 1, 2], m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }])
    expect(r.closed).toBe(false)
  })
})

describe('planner', () => {
  const gen = () => { let n = 0; return () => `g${n++}`.padEnd(22, 'x') }

  it('qto names per schema', () => {
    expect(qtoNameFor('IfcBeam', 'IFC4')).toBe('Qto_BeamBaseQuantities')
    expect(qtoNameFor('IfcWall', 'IFC4X3')).toBe('Qto_WallBaseQuantities')
    expect(qtoNameFor('IfcBeam', 'IFC2X3')).toBe('BaseQuantities')
  })

  it('converts SI to project units (mm³ etc.)', () => {
    const q = toProjectUnits([
      { name: 'Length', kind: 'length', value: 6 },
      { name: 'NetVolume', kind: 'volume', value: 0.0171 },
      { name: 'CrossSectionArea', kind: 'area', value: 0.00285 },
      { name: 'NetWeight', kind: 'weight', value: 134 },
    ], { length: 0.001, area: 1e-6, volume: 1e-9, mass: 1 })
    expect(q.map((x) => x.value)).toEqual([6000, expect.closeTo(1.71e7, 0), expect.closeTo(2850, 6), 134])
  })

  for (const u of ['mm', 'm'] as const) {
    it(`${u}: beam quantities in project units, weight = V × 7850 for steel`, () => {
      const r = probe(model('IFC4', u, 'IFCBEAM', ipe(u), u === 'mm' ? 6000 : 6, steel))
      const [batch] = planQtoFixes(r, { ids: [40], density: 7850, weight: true }, gen())
      const d = batch.diffs[0] as Extract<EditDiff, { type: 'ADD_QTO' }>
      expect(batch.ruleId).toBe('RULE_LOD_QUANTITY_MISSING')
      expect(d.method).toBe(QTO_METHOD)
      const by = Object.fromEntries(d.quantities.map((q) => [q.name, q.value]))
      // Area/volume units are declared in m² / m³ in both fixtures.
      expect(by.Length).toBeCloseTo(u === 'mm' ? 6000 : 6, 4)
      expect(by.CrossSectionArea / IPE_AREA).toBeCloseTo(1, 2)
      expect(by.NetWeight).toBeCloseTo(by.NetVolume * 7850, 6)
    })
  }

  it('no weight unless the material says steel, or the user unticks it', () => {
    const plain = probe(model('IFC4', 'm', 'IFCBEAM', ipe('m'), 6))
    const names = (r: QtoProbeResult, weight: boolean) =>
      (planQtoFixes(r, { ids: [40], density: 7850, weight }, gen())[0].diffs[0] as Extract<EditDiff, { type: 'ADD_QTO' }>).quantities.map((q) => q.name)
    expect(names(plain, true)).not.toContain('NetWeight')
    const st = probe(model('IFC4', 'm', 'IFCBEAM', ipe('m'), 6, steel))
    expect(names(st, false)).not.toContain('NetWeight')
  })

  it('wall: Length, Width, Height, NetSideArea, NetVolume', () => {
    const r = probe(model('IFC4', 'mm', 'IFCWALL', '#30=IFCRECTANGLEPROFILEDEF(.AREA.,$,#22,4000.,200.);', 3000))
    const d = planQtoFixes(r, { ids: [40], density: 7850, weight: true }, gen())[0].diffs[0] as Extract<EditDiff, { type: 'ADD_QTO' }>
    const by = Object.fromEntries(d.quantities.map((q) => [q.name, q.value]))
    expect(d.qtoName).toBe('Qto_WallBaseQuantities')
    expect(by.Length).toBeCloseTo(4000, 3)
    expect(by.Width).toBeCloseTo(200, 3)
    expect(by.Height).toBeCloseTo(3000, 3)
    expect(by.NetSideArea).toBeCloseTo(12, 4)
    expect(by.NetVolume).toBeCloseTo(2.4, 2)
  })

  it('never overwrites an element that already has a quantity set', () => {
    const r = probe(model('IFC4', 'm', 'IFCBEAM', ipe('m'), 6))
    r.elements![0].existingQtos = ['BaseQuantities']
    expect(planQtoFixes(r, { ids: [40], density: 7850, weight: true }, gen())).toEqual([])
  })

  for (const schema of ['IFC4', 'IFC2X3'] as const) {
    for (const u of ['mm', 'm'] as const) {
      it(`${schema} ${u}: round trip through the export applier`, () => {
        const src = model(schema, u, 'IFCBEAM', ipe(u), u === 'mm' ? 6000 : 6, steel)
        const r = probe(src)
        const batches = planQtoFixes(r, { ids: [40], density: 7850, weight: true }, gen())
        const id = api.OpenModel(new TextEncoder().encode(src))
        let text: string
        try {
          const errors: string[] = []
          const skipped = applyDiffs(api, id, batches[0].diffs, (_d, e) => errors.push(String(e)))
          expect(errors).toEqual([])
          expect(skipped).toBe(0)
          text = new TextDecoder().decode(api.SaveModel(id))
        } finally { api.CloseModel(id) }
        expect(text).toContain(schema === 'IFC2X3' ? "'BaseQuantities'" : "'Qto_BeamBaseQuantities'")
        const id2 = api.OpenModel(new TextEncoder().encode(text))
        try {
          expect(api.GetLineIDsWithType(id2, IFCELEMENTQUANTITY).size()).toBe(1)
          // A second plan on the re-read model writes nothing.
          expect(planQtoFixes(probeQto(api, id2, { ids: [40], lean: false }), { ids: [40], density: 7850, weight: true }, gen())).toEqual([])
        } finally { api.CloseModel(id2) }
      })
    }
  }

  it('preview summary groups by class with sample and totals; skips elements with a qto', () => {
    const el = (id: number, cls: 'IfcBeam' | 'IfcWall', volume: number, existing: string[] = []) => ({
      expressId: id, ifcClass: cls, name: `E${id}`, depth: 6, profileX: 4, profileY: 0.2, sectionArea: null, volume, area: 1,
      steel: cls === 'IfcBeam', materials: [], existingQtos: existing,
    })
    const p: QtoProbeResult = {
      kind: 'qto', schema: 'IFC4', units: { length: 1, area: 1, volume: 1, mass: 1 }, excluded: [],
      elements: [el(1, 'IfcBeam', 0.01), el(2, 'IfcBeam', 0.03), el(3, 'IfcWall', 2), el(4, 'IfcWall', 5, ['X'])],
    }
    const rows = summariseQto(p, { density: 7850, weight: true })
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ ifcClass: 'IfcBeam', count: 2, sample: { name: 'E1', length: 6 } })
    expect(rows[0].totalVolume).toBeCloseTo(0.04, 9)
    expect(rows[0].totalWeight).toBeCloseTo(314, 6)
    expect(rows[1]).toMatchObject({ ifcClass: 'IfcWall', count: 1, totalVolume: 2, totalWeight: null, sample: { length: 4 } })
    expect(writableQtoIds(p)).toEqual([1, 2, 3])
  })

  it('fixer metadata: rule, free limit 50, paid candidate, probe ids from issues', () => {
    expect(qtoFixer.ruleIds).toEqual(['RULE_LOD_QUANTITY_MISSING'])
    expect(qtoFixer.freeLimit).toBe(QTO_FREE_LIMIT)
    expect(QTO_FREE_LIMIT).toBe(50)
    expect(qtoFixer.paidCandidate).toBe(true)
    const issues = [{ ruleId: 'RULE_LOD_QUANTITY_MISSING', expressId: 7 }, { ruleId: 'RULE_LOD_QUANTITY_MISSING', expressId: 7 }, { ruleId: 'X', expressId: 9 }] as ValidationIssue[]
    expect(qtoFixer.probeIds!(issues)).toEqual([7])
  })
})

describe('parametric rolled sections (exact area, fillets included)', () => {
  // IPE200: b 100, h 200, tw 5.6, tf 8.5, r 12 → A = 2848.4 mm², 6 m ≈ 134 kg.
  const ipeR = (u: Unit) => {
    const k = u === 'mm' ? 1 : 0.001
    return `#30=IFCISHAPEPROFILEDEF(.AREA.,'IPE200',#22,${100 * k},${200 * k},${5.6 * k},${8.5 * k},${12 * k});`
  }
  for (const schema of ['IFC4', 'IFC2X3'] as const) {
    for (const u of ['mm', 'm'] as const) {
      it(`${schema} ${u}: IfcIShapeProfileDef IPE200 r12 × 6 m`, () => {
        const r = probe(model(schema, u, 'IFCBEAM', ipeR(u), u === 'mm' ? 6000 : 6, steel))
        const [el] = r.elements!
        expect(Math.abs(el.sectionArea! - 2848.4e-6) / 2848.4e-6).toBeLessThan(0.005)
        const d = planQtoFixes(r, { ids: [40], density: 7850, weight: true }, () => 'g'.padEnd(22, 'x'))[0].diffs[0] as Extract<EditDiff, { type: 'ADD_QTO' }>
        const by = Object.fromEntries(d.quantities.map((q) => [q.name, q.value]))
        expect(by.CrossSectionArea / 2848.4e-6).toBeCloseTo(1, 2)
        expect(by.NetWeight).toBeGreaterThan(133.5); expect(by.NetWeight).toBeLessThan(134.8)
        expect(by.Length).toBeCloseTo(u === 'mm' ? 6000 : 6, 4)
      })
    }
  }
})

describe('profileArea against catalogue sections (mm², ±1 %)', () => {
  const v = (x: number) => ({ type: 4, value: x })
  const within = (a: number | null, expected: number) => expect(Math.abs(a! - expected) / expected).toBeLessThan(0.01)

  it('L100x100x10 (r1 12, r2 6): catalogue 1920', () => {
    // 10·(100+100−10) + (1−π/4)·144 − 2·(1−π/4)·36 = 1915.4
    within(profileArea({ type: IFCLSHAPEPROFILEDEF, Depth: v(100), Width: v(100), Thickness: v(10), FilletRadius: v(12), EdgeRadius: v(6) }), 1920)
  })

  it('UPN200 (h 200, b 75, tw 8.5, tf 11.5, r1 11.5, r2 6): parallel-flange geometry', () => {
    // IFC U has parallel flanges; tf is the catalogue mean flange thickness.
    // 2·75·11.5 + 177·8.5 + 2·(1−π/4)·11.5² − 2·(1−π/4)·6² = 3270.8 mm².
    // Catalogue (tapered 8 % flanges) gives 3220: the parallel model reads ~1.6 % high.
    const a = profileArea({ type: IFCUSHAPEPROFILEDEF, Depth: v(200), FlangeWidth: v(75), WebThickness: v(8.5), FlangeThickness: v(11.5), FilletRadius: v(11.5), EdgeRadius: v(6) })
    within(a, 3270.8)
    expect(Math.abs(a! - 3220) / 3220).toBeLessThan(0.02)
  })

  it('T 100x100x11 (r 10, edge radii 5 / 2.5): by hand', () => {
    // 100·11 + 89·11 + 2·(1−π/4)·100 − 2·(1−π/4)·(25 + 6.25) = 2079 + 42.92 − 13.41 = 2108.5
    within(profileArea({ type: IFCTSHAPEPROFILEDEF, Depth: v(100), FlangeWidth: v(100), WebThickness: v(11), FlangeThickness: v(11), FilletRadius: v(10), FlangeEdgeRadius: v(5), WebEdgeRadius: v(2.5) }), 2108.5)
  })

  it('RHS 200x100x8: hot-finished EN 10210 (ro 12, ri 8) 4471, cold-formed EN 10219 (ro 16, ri 8) 4382', () => {
    // Catalogue masses 35.1 and 34.4 kg/m ÷ 7850. (4430 sits between the two series.)
    const rhs = (ro: number) => profileArea({ type: IFCRECTANGLEHOLLOWPROFILEDEF, XDim: v(200), YDim: v(100), WallThickness: v(8), InnerFilletRadius: v(8), OuterFilletRadius: v(ro) })
    within(rhs(12), 4471)
    within(rhs(16), 4382)
  })

  it('CHS 168.3x8: catalogue 4030', () => {
    within(profileArea({ type: IFCCIRCLEHOLLOWPROFILEDEF, Radius: v(84.15), WallThickness: v(8) }), 4030)
  })
})
