// @vitest-environment node
// F4 diffs (D-444) through the real web-ifc writer: each one must survive
// SaveModel → OpenModel, in IFC2x3 and IFC4.
import { describe, it, expect, beforeAll } from 'vitest'
import {
  IfcAPI, IFCWALL, IFCDOOR, IFCBUILDINGELEMENTPROXY, IFCMAPCONVERSION, IFCPROJECTEDCRS,
  IFCELEMENTQUANTITY, IFCRELDEFINESBYPROPERTIES, IFCPROPERTYSET, IFCSIUNIT,
} from 'web-ifc'
import { applyDiffs, lineIdsOf } from './export-apply'
import { touchedIds } from '../lib/autofix/verify-loop'
import { diffTargetId } from '../lib/edit-diff'
import type { EditDiff } from '../types'

const OH = '#5=IFCOWNERHISTORY($,$,$,$,$,$,$,0);'
const file = (schema: 'IFC4' | 'IFC2X3', lines: string[]) => [
  'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
  "FILE_NAME('','',(),(),'','','');", `FILE_SCHEMA(('${schema}'));`, 'ENDSEC;', 'DATA;',
  ...lines, 'ENDSEC;', 'END-ISO-10303-21;', '',
].join('\n')

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

function exportWith(src: string, diffs: EditDiff[]): { text: string; skipped: number; errors: string[] } {
  const id = api.OpenModel(new TextEncoder().encode(src))
  try {
    const errors: string[] = []
    const skipped = applyDiffs(api, id, diffs, (_d, e) => errors.push(String(e)))
    return { text: new TextDecoder().decode(api.SaveModel(id)), skipped, errors }
  } finally { api.CloseModel(id) }
}

/** Open the saved text and run `fn` on it. */
function reopen<T>(text: string, fn: (id: number) => T): T {
  const id = api.OpenModel(new TextEncoder().encode(text))
  try { return fn(id) } finally { api.CloseModel(id) }
}

function idsOf(id: number, type: number): number[] {
  const v = api.GetLineIDsWithType(id, type)
  const out: number[] = []
  for (let i = 0; i < v.size(); i++) out.push(v.get(i))
  return out
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const raw = (id: number, line: number): any[] => api.GetRawLineData(id, line).arguments
const num = (v: { value: unknown }) => Number(v.value)

// ── RECLASSIFY ────────────────────────────────────────────────────────────────

const proxyModel = (schema: 'IFC4' | 'IFC2X3', proxyTail: string, extra: string[] = []) => file(schema, [
  OH,
  "#9=IFCBUILDINGSTOREY('0aaaaaaaaaaaaaaaaaaaaa',#5,'L1',$,$,$,$,$,.ELEMENT.,3.);",
  `#10=IFCBUILDINGELEMENTPROXY('1aaaaaaaaaaaaaaaaaaaaa',#5,'Basic Wall',$,'Wall:200',$,$,'T1'${proxyTail});`,
  "#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#10),#9);",
  "#21=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCBOOLEAN(.T.),$);",
  "#22=IFCPROPERTYSET('3aaaaaaaaaaaaaaaaaaaaa',#5,'Pset_Custom',$,(#21));",
  "#23=IFCRELDEFINESBYPROPERTIES('4aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#10),#22);",
  ...extra,
])

const reclassify = (toClass: 'IFCWALL' | 'IFCDOOR'): EditDiff =>
  ({ type: 'RECLASSIFY', expressId: 10, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass })

describe('RECLASSIFY', () => {
  it('IFC4 proxy → IfcWall keeps the expressID, GlobalId, containment and psets', () => {
    const { text, skipped } = exportWith(proxyModel('IFC4', ',.NOTDEFINED.'), [reclassify('IFCWALL')])
    expect(skipped).toBe(0)
    expect(text).toContain("#10=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',#5,'Basic Wall',$,'Wall:200',$,$,'T1',.NOTDEFINED.);")
    reopen(text, (id) => {
      expect(idsOf(id, IFCWALL)).toEqual([10])
      expect(idsOf(id, IFCBUILDINGELEMENTPROXY)).toEqual([])
      expect(raw(id, 10)[0].value).toBe('1aaaaaaaaaaaaaaaaaaaaa')
      expect(raw(id, 20)[4]).toEqual([{ type: 5, value: 10 }])
      expect(raw(id, 23)[4]).toEqual([{ type: 5, value: 10 }])
    })
  })

  it('IFC2x3 proxy → IfcDoor gets the [OverallHeight, OverallWidth] tail', () => {
    const { text, skipped } = exportWith(proxyModel('IFC2X3', ',$'), [reclassify('IFCDOOR')])
    expect(skipped).toBe(0)
    expect(text).toContain("#10=IFCDOOR('1aaaaaaaaaaaaaaaaaaaaa',#5,'Basic Wall',$,'Wall:200',$,$,'T1',$,$);")
    reopen(text, (id) => expect(idsOf(id, IFCDOOR)).toEqual([10]))
  })

  it('refuses a proxy that has a type', () => {
    const src = proxyModel('IFC4', ',.NOTDEFINED.', [
      "#30=IFCBUILDINGELEMENTPROXYTYPE('5aaaaaaaaaaaaaaaaaaaaa',#5,'T',$,$,$,$,$,$,.NOTDEFINED.);",
      "#31=IFCRELDEFINESBYTYPE('6aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#10),#30);",
    ])
    const { text, skipped, errors } = exportWith(src, [reclassify('IFCWALL')])
    expect(skipped).toBe(1)
    expect(errors[0]).toMatch(/has a type/)
    reopen(text, (id) => expect(idsOf(id, IFCBUILDINGELEMENTPROXY)).toEqual([10]))
  })

  it('with typeId: rewrites the proxy type to IfcWallType and keeps the IfcRelDefinesByType', () => {
    const src = proxyModel('IFC4', ',.NOTDEFINED.', [
      "#30=IFCBUILDINGELEMENTPROXYTYPE('5aaaaaaaaaaaaaaaaaaaaa',#5,'T',$,$,$,$,$,$,.NOTDEFINED.);",
      "#31=IFCRELDEFINESBYTYPE('6aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#10),#30);",
    ])
    const { text, skipped } = exportWith(src, [{ ...reclassify('IFCWALL'), typeId: 30 } as EditDiff])
    expect(skipped).toBe(0)
    expect(text).toContain("#30=IFCWALLTYPE('5aaaaaaaaaaaaaaaaaaaaa',#5,'T',$,$,$,$,$,$,.NOTDEFINED.);")
    reopen(text, (id) => {
      expect(idsOf(id, IFCWALL)).toEqual([10])
      expect(raw(id, 31)[4]).toEqual([{ type: 5, value: 10 }])
      expect(raw(id, 31)[5]).toEqual({ type: 5, value: 30 })
    })
  })

  it('with typeId: refuses a wrong typeId, and a type that also defines a non-proxy', () => {
    const extra = [
      "#30=IFCBUILDINGELEMENTPROXYTYPE('5aaaaaaaaaaaaaaaaaaaaa',#5,'T',$,$,$,$,$,$,.NOTDEFINED.);",
      "#31=IFCRELDEFINESBYTYPE('6aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#10),#30);",
    ]
    expect(exportWith(proxyModel('IFC4', ',.NOTDEFINED.', extra), [{ ...reclassify('IFCWALL'), typeId: 99 } as EditDiff]).skipped).toBe(1)
    const shared = proxyModel('IFC4', ',.NOTDEFINED.', [extra[0], "#31=IFCRELDEFINESBYTYPE('6aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#10,#9),#30);"])
    const r = exportWith(shared, [{ ...reclassify('IFCWALL'), typeId: 30 } as EditDiff])
    expect(r.skipped).toBe(1)
    expect(r.errors[0]).toMatch(/neither a proxy/)
    reopen(r.text, (id) => expect(idsOf(id, IFCBUILDINGELEMENTPROXY)).toEqual([10]))
  })

  it('with typeId: siblings sent to different classes — the second is refused', () => {
    const src = proxyModel('IFC4', ',.NOTDEFINED.', [
      "#11=IFCBUILDINGELEMENTPROXY('1bbbbbbbbbbbbbbbbbbbbb',#5,'X',$,$,$,$,$,.NOTDEFINED.);",
      "#30=IFCBUILDINGELEMENTPROXYTYPE('5aaaaaaaaaaaaaaaaaaaaa',#5,'T',$,$,$,$,$,$,.NOTDEFINED.);",
      "#31=IFCRELDEFINESBYTYPE('6aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#10,#11),#30);",
    ])
    const r = exportWith(src, [
      { ...reclassify('IFCWALL'), typeId: 30 } as EditDiff,
      { ...reclassify('IFCDOOR'), expressId: 11, typeId: 30 } as EditDiff,
    ])
    expect(r.skipped).toBe(1)
    expect(r.errors[0]).toMatch(/type #30/)
  })

  it('refuses a line that is not a proxy', () => {
    const src = proxyModel('IFC4', ',.NOTDEFINED.')
    expect(exportWith(src, [{ ...reclassify('IFCWALL'), expressId: 9 } as EditDiff]).skipped).toBe(1)
  })
})

// ── SET_PLACEMENT_LOCATION ────────────────────────────────────────────────────

const placementModel = (schema: 'IFC4' | 'IFC2X3') => file(schema, [
  '#1=IFCCARTESIANPOINT((431200.5,4581300.25,12.));',
  '#2=IFCAXIS2PLACEMENT3D(#1,$,$);',
  '#3=IFCAXIS2PLACEMENT3D(#1,$,$);', // shares the point
])

describe('SET_PLACEMENT_LOCATION', () => {
  for (const schema of ['IFC4', 'IFC2X3'] as const) {
    it(`${schema}: repoints the placement at a new point and leaves the shared one`, () => {
      const diff: EditDiff = { type: 'SET_PLACEMENT_LOCATION', axisPlacementId: 2, oldCoords: [431200.5, 4581300.25, 12], newCoords: [0, -1.5, 12] }
      const { text, skipped } = exportWith(placementModel(schema), [diff])
      expect(skipped).toBe(0)
      reopen(text, (id) => {
        const pointId = raw(id, 2)[0].value
        expect(pointId).not.toBe(1)
        expect(raw(id, pointId)[0].map(num)).toEqual([0, -1.5, 12])
        expect(raw(id, 3)[0].value).toBe(1)
        expect(raw(id, 1)[0].map(num)).toEqual([431200.5, 4581300.25, 12])
      })
    })
  }

  it('undo: applying the old coordinates gives the original location back', () => {
    const fwd: EditDiff = { type: 'SET_PLACEMENT_LOCATION', axisPlacementId: 2, oldCoords: [431200.5, 4581300.25, 12], newCoords: [0, 0, 12] }
    const back: EditDiff = { ...fwd, oldCoords: fwd.newCoords, newCoords: fwd.oldCoords }
    const { text } = exportWith(placementModel('IFC4'), [fwd, back])
    reopen(text, (id) => expect(raw(id, raw(id, 2)[0].value)[0].map(num)).toEqual([431200.5, 4581300.25, 12]))
  })
})

// ── SET_MAP_CONVERSION ────────────────────────────────────────────────────────

const ctxLines = [
  '#1=IFCCARTESIANPOINT((0.,0.,0.));',
  '#2=IFCAXIS2PLACEMENT3D(#1,$,$);',
  "#3=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#2,$);",
  "#4=IFCSITE('0sssssssssssssssssssss',#5,'Site',$,$,$,$,$,.ELEMENT.,$,$,$,$,$);",
  OH,
]

const mapDiff = (over: Partial<Extract<EditDiff, { type: 'SET_MAP_CONVERSION' }>> = {}): EditDiff => ({
  type: 'SET_MAP_CONVERSION', contextId: 3, siteId: 4, mode: 'create',
  eastings: 431200.5, northings: 4581300.25, orthogonalHeight: 12,
  xAxisAbscissa: null, xAxisOrdinate: null, scale: 0.001, crsName: 'EPSG:25831', old: null,
  ...over,
})

describe('SET_MAP_CONVERSION', () => {
  it('IFC4 create: IfcProjectedCRS + IfcMapConversion on the Model context', () => {
    const { text, skipped } = exportWith(file('IFC4', ctxLines), [mapDiff()])
    expect(skipped).toBe(0)
    reopen(text, (id) => {
      const [mc] = idsOf(id, IFCMAPCONVERSION)
      const a = raw(id, mc)
      expect(a[0].value).toBe(3)
      expect(raw(id, a[1].value)[0].value).toBe('EPSG:25831')
      expect([a[2], a[3], a[4]].map(num)).toEqual([431200.5, 4581300.25, 12])
      expect(a[5]).toBeNull()
      expect(num(a[7])).toBe(0.001)
    })
  })

  it('IFC4 update: rewrites the values and CRS name; scale null drops Scale', () => {
    const src = file('IFC4', [...ctxLines,
      "#6=IFCPROJECTEDCRS('epsg 25831',$,$,$,$,$,$);",
      '#7=IFCMAPCONVERSION(#3,#6,1.,2.,3.,$,$,1.);'])
    const { text, skipped } = exportWith(src, [mapDiff({ mode: 'update', scale: null,
      old: { eastings: 1, northings: 2, orthogonalHeight: 3, scale: 1, crsName: 'epsg 25831' } })])
    expect(skipped).toBe(0)
    reopen(text, (id) => {
      expect(idsOf(id, IFCMAPCONVERSION)).toEqual([7])
      expect(idsOf(id, IFCPROJECTEDCRS)).toEqual([6])
      const a = raw(id, 7)
      expect(num(a[2])).toBe(431200.5)
      expect(a[7]).toBeNull()
      expect(raw(id, 6)[0].value).toBe('EPSG:25831')
    })
  })

  it('IFC4 create when one exists is refused (no duplicate)', () => {
    const src = file('IFC4', [...ctxLines, "#6=IFCPROJECTEDCRS('X',$,$,$,$,$,$);", '#7=IFCMAPCONVERSION(#3,#6,1.,2.,3.,$,$,$);'])
    expect(exportWith(src, [mapDiff()]).skipped).toBe(1)
  })

  it('IFC2x3: ePset_MapConversion + ePset_ProjectedCRS on the site', () => {
    const guids = { psetMap: '7aaaaaaaaaaaaaaaaaaaaa', psetCrs: '7bbbbbbbbbbbbbbbbbbbbb', rel: '7ccccccccccccccccccccc', relCrs: '7ddddddddddddddddddddd' }
    const { text, skipped } = exportWith(file('IFC2X3', ctxLines), [mapDiff({ guids })])
    expect(skipped).toBe(0)
    reopen(text, (id) => {
      const psets = idsOf(id, IFCPROPERTYSET).map((p) => raw(id, p))
      const names = psets.map((p) => p[2].value).sort()
      expect(names).toEqual(['ePset_MapConversion', 'ePset_ProjectedCRS'])
      const rels = idsOf(id, IFCRELDEFINESBYPROPERTIES).map((r) => raw(id, r))
      expect(rels).toHaveLength(2)
      for (const r of rels) expect(r[4]).toEqual([{ type: 5, value: 4 }])
      const map = psets.find((p) => p[2].value === 'ePset_MapConversion')!
      const props = map[4].map((r: { value: number }) => raw(id, r.value))
      const byName = new Map(props.map((p: { value: unknown }[]) => [p[0].value, p[2]]))
      expect(Number((byName.get('Eastings') as { value: unknown }).value)).toBe(431200.5)
      expect(Number((byName.get('Scale') as { value: unknown }).value)).toBe(0.001)
      expect(byName.has('XAxisAbscissa')).toBe(false)
    })
    // update on the same file: values change, no new psets
    const { text: t2, skipped: s2 } = exportWith(text, [mapDiff({ mode: 'update', eastings: 1000, crsName: 'EPSG:25830' })])
    expect(s2).toBe(0)
    reopen(t2, (id) => {
      expect(idsOf(id, IFCPROPERTYSET)).toHaveLength(2)
      expect(t2).toContain("'EPSG:25830'")
      expect(t2).toMatch(/'Eastings',\$,IFCLENGTHMEASURE\(1000\.?\)/)
    })
  })

  it('IFC2x3 create without GUIDs is refused', () => {
    expect(exportWith(file('IFC2X3', ctxLines), [mapDiff()]).skipped).toBe(1)
  })
})

// ── SET_LENGTH_UNIT ───────────────────────────────────────────────────────────

describe('SET_LENGTH_UNIT', () => {
  for (const schema of ['IFC4', 'IFC2X3'] as const) {
    it(`${schema}: re-prefixes the SI length unit in place (keeps the derived *)`, () => {
      const src = file(schema, ['#1=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);', '#2=IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.);', '#3=IFCUNITASSIGNMENT((#1,#2));'])
      const { text, skipped } = exportWith(src, [{ type: 'SET_LENGTH_UNIT', unitAssignmentId: 3, oldUnitId: null, prefix: 'MILLI' }])
      expect(skipped).toBe(0)
      expect(text).toContain('#1=IFCSIUNIT(*,.LENGTHUNIT.,.MILLI.,.METRE.);')
      reopen(text, (id) => expect(raw(id, 3)[0]).toEqual([{ type: 5, value: 1 }, { type: 5, value: 2 }]))
    })
  }

  it('replaces a conversion-based length unit with a new SI unit', () => {
    const src = file('IFC4', [
      '#1=IFCDIMENSIONALEXPONENTS(1,0,0,0,0,0,0);',
      '#2=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);',
      '#3=IFCMEASUREWITHUNIT(IFCLENGTHMEASURE(0.3048),#2);',
      "#4=IFCCONVERSIONBASEDUNIT(#1,.LENGTHUNIT.,'FOOT',#3);",
      '#5=IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.);',
      '#6=IFCUNITASSIGNMENT((#4,#5));',
    ])
    const { text, skipped } = exportWith(src, [{ type: 'SET_LENGTH_UNIT', unitAssignmentId: 6, oldUnitId: 4, prefix: null }])
    expect(skipped).toBe(0)
    reopen(text, (id) => {
      const units = raw(id, 6)[0].map((r: { value: number }) => r.value)
      expect(units).toHaveLength(2)
      expect(units).toContain(5)
      const added = units.find((u: number) => u !== 5)
      expect(api.GetRawLineData(id, added).type).toBe(IFCSIUNIT)
      expect(raw(id, added).map((a: { value: unknown } | null) => a?.value ?? null)).toEqual(['LENGTHUNIT', null, 'METRE'])
    })
  })
})

// ── ADD_QTO ───────────────────────────────────────────────────────────────────

const qto = (over: Partial<Extract<EditDiff, { type: 'ADD_QTO' }>> = {}): EditDiff => ({
  type: 'ADD_QTO', expressId: 10, qtoName: 'Qto_BeamBaseQuantities', method: 'IFCVO computed from geometry',
  quantities: [
    { name: 'Length', kind: 'length', value: 6000 },
    { name: 'CrossSectionArea', kind: 'area', value: 0.00285 },
    { name: 'NetVolume', kind: 'volume', value: 0.0171 },
    { name: 'NetWeight', kind: 'weight', value: 134.2 },
  ],
  qtoGuid: '8aaaaaaaaaaaaaaaaaaaaa', relGuid: '8bbbbbbbbbbbbbbbbbbbbb',
  ...over,
})

describe('ADD_QTO', () => {
  for (const schema of ['IFC4', 'IFC2X3'] as const) {
    it(`${schema}: writes an IfcElementQuantity related to the element`, () => {
      const tail = schema === 'IFC4' ? ',.NOTDEFINED.' : ''
      const src = file(schema, [OH, `#10=IFCBEAM('1aaaaaaaaaaaaaaaaaaaaa',#5,'B1',$,$,$,$,$${tail});`])
      const { text, skipped, errors } = exportWith(src, [qto()])
      expect(errors).toEqual([])
      expect(skipped).toBe(0)
      reopen(text, (id) => {
        const [q] = idsOf(id, IFCELEMENTQUANTITY)
        const a = raw(id, q)
        expect(a[0].value).toBe('8aaaaaaaaaaaaaaaaaaaaa')
        expect(a[2].value).toBe('Qto_BeamBaseQuantities')
        expect(a[4].value).toBe('IFCVO computed from geometry')
        const values = a[5].map((r: { value: number }) => num(raw(id, r.value)[3]))
        expect(values).toEqual([6000, 0.00285, 0.0171, 134.2])
        const [rel] = idsOf(id, IFCRELDEFINESBYPROPERTIES)
        expect(raw(id, rel)[4]).toEqual([{ type: 5, value: 10 }])
        expect(raw(id, rel)[5].value).toBe(q)
      })
    })
  }

  it('never overwrites: an element with a qto of that name is refused', () => {
    const src = file('IFC4', [OH,
      "#10=IFCBEAM('1aaaaaaaaaaaaaaaaaaaaa',#5,'B1',$,$,$,$,$,.NOTDEFINED.);",
      "#11=IFCQUANTITYLENGTH('Length',$,$,5900.,$);",
      "#12=IFCELEMENTQUANTITY('9aaaaaaaaaaaaaaaaaaaaa',#5,'Qto_BeamBaseQuantities',$,'measured',(#11));",
      "#13=IFCRELDEFINESBYPROPERTIES('9bbbbbbbbbbbbbbbbbbbbb',#5,$,$,(#10),#12);"])
    const { text, skipped } = exportWith(src, [qto()])
    expect(skipped).toBe(1)
    reopen(text, (id) => expect(idsOf(id, IFCELEMENTQUANTITY)).toEqual([12]))
  })

  it('a second ADD_QTO of the same name in one export is refused too', () => {
    const src = file('IFC4', [OH, "#10=IFCBEAM('1aaaaaaaaaaaaaaaaaaaaa',#5,'B1',$,$,$,$,$,.NOTDEFINED.);"])
    expect(exportWith(src, [qto(), qto({ qtoGuid: '8ccccccccccccccccccccc', relGuid: '8ddddddddddddddddddddd' })]).skipped).toBe(1)
  })
})

// ── Bookkeeping ───────────────────────────────────────────────────────────────

describe('F4 diff bookkeeping', () => {
  const diffs: EditDiff[] = [
    reclassify('IFCWALL'),
    { type: 'SET_PLACEMENT_LOCATION', axisPlacementId: 2, oldCoords: [1, 2, 3], newCoords: [0, 0, 3] },
    mapDiff(),
    { type: 'SET_LENGTH_UNIT', unitAssignmentId: 6, oldUnitId: 4, prefix: null },
    qto(),
  ]
  it('touchedIds / diffTargetId / lineIdsOf know the new diffs', () => {
    expect(diffs.map(touchedIds)).toEqual([[10], [2], [3, 4], [6, 4], [10]])
    expect(diffs.map(diffTargetId)).toEqual([10, 2, 4, 6, 10])
    expect([...lineIdsOf(diffs)].sort()).toEqual([10, 2].sort())
  })
})
