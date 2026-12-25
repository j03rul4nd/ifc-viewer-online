// @vitest-environment node
// ─── quantities in real files, whatever unit the file is in ───────────────────
// The same wall written in mm, cm, m, feet and inches has to give the same
// amounts in the two places that add them up: the Quantities tab (web-ifc, in
// the validator worker) and the takeoff of a selection (fragments' converter).
// Then the repo's own samples in metres: the figures must not move.
//
// Lives in scripts/ for node:fs (see far-coordinates-ifc.test.ts).

import { beforeAll, describe, expect, it, vi } from 'vitest'
import * as WEBIFC from 'web-ifc'
import { IfcImporter, SingleThreadedFragmentsModel } from '@thatopen/fragments'
import { readFileSync } from 'fs'
import path from 'path'
import type { TakeoffResult } from '../src/types'
import { ITEM_DATA_CONFIG, PROJECT_UNITS_CONFIG, parseItemData, parseProjectUnits } from '../src/lib/ifc-item-data'
import { addImporterClasses } from '../src/lib/ifc-importer-classes'
import { computeTakeoff, type TakeoffElement } from '../src/lib/measure/takeoff'
import { extractSteelPart } from '../src/lib/steel/takeoff'
import { elementQuantities } from '../src/lib/product-data/extract'
import { extractQuantities } from '../src/lib/site/progress'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

type Reply = { type: string; id: string; result?: TakeoffResult; message?: string }
const replies: Reply[] = []

beforeAll(async () => {
  const g = globalThis as unknown as { self: unknown; postMessage: (m: Reply) => void }
  g.self = globalThis
  g.postMessage = (m) => { replies.push(m) }
  await import('../src/workers/validator.worker')
})

let run = 0
async function tab(bytes: Uint8Array): Promise<TakeoffResult> {
  const id = `t${++run}`
  const buffer = bytes.slice().buffer
  ;(globalThis as unknown as { onmessage: (e: { data: unknown }) => void }).onmessage({ data: { type: 'compute-takeoff', id, buffer } })
  await vi.waitFor(() => { if (!replies.some((r) => r.id === id)) throw new Error('waiting') }, { timeout: 60_000, interval: 10 })
  const reply = replies.find((r) => r.id === id)!
  expect(reply.message).toBeUndefined()
  return reply.result!
}

// ── one wall, 5 m long, 12.5 m², 2.5 m³, 600 kg ──────────────────────────────

type Schema = 'IFC2X3' | 'IFC4' | 'IFC4X3_ADD2'
interface Units { lines: string[]; ids: number[] }
const si = (type: string, prefix: string, name: string): string => `IFCSIUNIT(*,.${type}.,${prefix},.${name}.)`
const units = (...defs: string[]): Units => ({ lines: defs.map((d, i) => `#${50 + i}=${d};`), ids: defs.map((_, i) => 50 + i) })
const imperial = (type: string, name: string, factor: number, base: string, id: number): string[] => [
  `#${id}=IFCCONVERSIONBASEDUNIT(#90,.${type}.,'${name}',#${id + 1});`,
  `#${id + 1}=IFCMEASUREWITHUNIT(IFCRATIOMEASURE(${factor}),#${id + 2});`,
  `#${id + 2}=${base};`,
]
const FEET: Units = {
  lines: [
    '#90=IFCDIMENSIONALEXPONENTS(1,0,0,0,0,0,0);',
    ...imperial('LENGTHUNIT', 'FOOT', 0.3048, si('LENGTHUNIT', '$', 'METRE'), 50),
    ...imperial('AREAUNIT', 'SQUARE FOOT', 0.09290304, si('AREAUNIT', '$', 'SQUARE_METRE'), 60),
    ...imperial('VOLUMEUNIT', 'CUBIC FOOT', 0.028316846592, si('VOLUMEUNIT', '$', 'CUBIC_METRE'), 70),
    ...imperial('MASSUNIT', 'POUND', 0.45359237, si('MASSUNIT', '.KILO.', 'GRAM'), 80),
  ],
  ids: [50, 60, 70, 80],
}
const INCHES: Units = {
  lines: [
    '#90=IFCDIMENSIONALEXPONENTS(1,0,0,0,0,0,0);',
    // The factor over millimetres, as some exporters write it.
    ...imperial('LENGTHUNIT', 'INCH', 25.4, si('LENGTHUNIT', '.MILLI.', 'METRE'), 50),
    ...imperial('AREAUNIT', 'SQUARE INCH', 0.00064516, si('AREAUNIT', '$', 'SQUARE_METRE'), 60),
    ...imperial('VOLUMEUNIT', 'CUBIC INCH', 1.6387064e-5, si('VOLUMEUNIT', '$', 'CUBIC_METRE'), 70),
    ...imperial('MASSUNIT', 'POUND', 0.45359237, si('MASSUNIT', '.KILO.', 'GRAM'), 80),
  ],
  ids: [50, 60, 70, 80],
}
const M2 = si('AREAUNIT', '$', 'SQUARE_METRE')
const M3 = si('VOLUMEUNIT', '$', 'CUBIC_METRE')
const KG = si('MASSUNIT', '.KILO.', 'GRAM')

type Four = [length: number, area: number, volume: number, weight: number]
const real = (n: number): string => { const s = String(n); return /e/.test(s) ? s.toUpperCase().replace(/^(-?\d+)E/, '$1.E') : /\./.test(s) ? s : `${s}.` }

function wall(schema: Schema, u: Units, v: Four, own: Partial<Record<'length' | 'area', string>> = {}): Uint8Array {
  const x = schema === 'IFC2X3' ? '' : ',$' // Formula
  const text = `ISO-10303-21;
HEADER;
FILE_DESCRIPTION((''),'2;1');
FILE_NAME('t.ifc','2026-01-01T00:00:00',(''),(''),'','','');
FILE_SCHEMA(('${schema}'));
ENDSEC;
DATA;
#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',#2,'P',$,$,$,$,$,${u.ids.length ? '#9' : '$'});
#2=IFCOWNERHISTORY(#3,#6,$,.ADDED.,$,$,$,0);
#3=IFCPERSONANDORGANIZATION(#4,#5,$);
#4=IFCPERSON($,'x',$,$,$,$,$,$);
#5=IFCORGANIZATION($,'x',$,$,$);
#6=IFCAPPLICATION(#5,'1','x','x');
${u.ids.length ? `#9=IFCUNITASSIGNMENT((${u.ids.map((i) => `#${i}`).join(',')}));` : ''}
${u.lines.join('\n')}
#10=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',#2,'W10',$,$,$,$,$${schema === 'IFC2X3' ? '' : ',$'});
#20=IFCQUANTITYLENGTH('Length',$,${own.length ? '#95' : '$'},${real(v[0])}${x});
#21=IFCQUANTITYAREA('NetSideArea',$,${own.area ? '#96' : '$'},${real(v[1])}${x});
#22=IFCQUANTITYVOLUME('NetVolume',$,$,${real(v[2])}${x});
#23=IFCQUANTITYWEIGHT('NetWeight',$,$,${real(v[3])}${x});
#24=IFCQUANTITYTIME('CuringTime',$,$,3600.${x});
#25=IFCELEMENTQUANTITY('2aaaaaaaaaaaaaaaaaaaaa',#2,'${schema === 'IFC2X3' ? 'BaseQuantities' : 'Qto_WallBaseQuantities'}',$,$,(#20,#21,#22,#23,#24));
#26=IFCRELDEFINESBYPROPERTIES('3aaaaaaaaaaaaaaaaaaaaa',#2,$,$,(#10),#25);
${own.length ? `#95=${own.length};` : ''}
${own.area ? `#96=${own.area};` : ''}
ENDSEC;
END-ISO-10303-21;`
  return new TextEncoder().encode(text.replace(/\n{2,}/g, '\n'))
}

async function selection(bytes: Uint8Array) {
  const importer = new IfcImporter()
  importer.wasm = { path: path.join(process.cwd(), 'node_modules', 'web-ifc') + path.sep, absolute: true }
  addImporterClasses(importer)
  const log = console.log
  console.log = () => { /* the importer narrates every class */ }
  let model: SingleThreadedFragmentsModel
  try { model = new SingleThreadedFragmentsModel(`m${++run}`, await importer.process({ bytes })) } finally { console.log = log }
  const pid = Object.values(model.getItemsOfCategories([/^IFCPROJECT$/])).flat()
  const project = parseProjectUnits(model.getItemsData([pid[0]], PROJECT_UNITS_CONFIG)[0])
  const id = Object.values(model.getItemsOfCategories([/^IFCWALL$/])).flat()
  const item = parseItemData(model.getItemsData([id[0]], ITEM_DATA_CONFIG)[0] as Record<string, unknown>, project)
  const element: TakeoffElement = { ifcClass: 'IFCWALL', typeName: null, storey: null, model: null, quantitySets: item.quantitySets }
  return { item, project, element }
}

const SAME_WALL: Array<[string, Units, Four]> = [
  ['mm with m² and m³ (Revit)', units(si('LENGTHUNIT', '.MILLI.', 'METRE'), M2, M3, KG), [5000, 12.5, 2.5, 600]],
  ['mm with mm² and mm³', units(si('LENGTHUNIT', '.MILLI.', 'METRE'), si('AREAUNIT', '.MILLI.', 'SQUARE_METRE'), si('VOLUMEUNIT', '.MILLI.', 'CUBIC_METRE'), si('MASSUNIT', '$', 'GRAM')), [5000, 12.5e6, 2.5e9, 600000]],
  ['cm with cm² and cm³', units(si('LENGTHUNIT', '.CENTI.', 'METRE'), si('AREAUNIT', '.CENTI.', 'SQUARE_METRE'), si('VOLUMEUNIT', '.CENTI.', 'CUBIC_METRE'), KG), [500, 125000, 2.5e6, 600]],
  ['m', units(si('LENGTHUNIT', '$', 'METRE'), M2, M3, KG), [5, 12.5, 2.5, 600]],
  ['feet', FEET, [16.404199475, 134.548880208, 88.286666804, 1322.773573109]],
  ['inches', INCHES, [196.850393701, 19375.03875, 152559.360237, 1322.773573109]],
]

describe.each(['IFC2X3', 'IFC4', 'IFC4X3_ADD2'] as const)('the same wall in %s', (schema) => {
  it.each(SAME_WALL)('%s', async (_name, u, v) => {
    const bytes = wall(schema, u, v)
    const q = (await tab(bytes)).groups.find((g) => g.ifcClass === 'IfcWall')!.quantities
    expect(q).toEqual([
      { name: 'NetSideArea', value: 12.5, unit: 'm²' }, { name: 'NetVolume', value: 2.5, unit: 'm³' }, { name: 'Length', value: 5, unit: 'm' },
    ])
    const { element, item, project } = await selection(bytes)
    const m = computeTakeoff([element], 'class').rows[0].measures
    expect([m.length!.unit, m.area!.unit, m.volume!.unit, m.weight!.unit]).toEqual(['m', 'm²', 'm³', 'kg'])
    expect(m.length!.total).toBeCloseTo(5, 6)
    expect(m.area!.total).toBeCloseTo(12.5, 6)
    expect(m.volume!.total).toBeCloseTo(2.5, 6)
    expect(m.weight!.total).toBeCloseTo(600, 5)
    // The other readers of the same data.
    const steel = extractSteelPart(item, project)
    expect(steel.length).toBeCloseTo(5, 6)
    expect(steel.weight).toBeCloseTo(600, 5)
    expect(steel.unitsAssumed).toBeUndefined()
    const sdk = elementQuantities(item, project)
    expect(sdk.area).toBeCloseTo(12.5, 6)
    expect(sdk.volume).toBeCloseTo(2.5, 6)
    const site = extractQuantities(item, project)
    expect(site.area).toBeCloseTo(12.5, 6)
    expect(site.volume).toBeCloseTo(2.5, 6)
    // The properties panel keeps the file's own number and unit.
    expect(item.quantitySets[0].quantities[0].value).toBeCloseTo(v[0], 9)
  })
})

describe('what a file may say about units', () => {
  const mm = units(si('LENGTHUNIT', '.MILLI.', 'METRE'), M2, M3, KG)

  it("a quantity's own unit wins over the project's", async () => {
    const bytes = wall('IFC4', mm, [5, 12.5e6, 2.5, 600], { length: si('LENGTHUNIT', '$', 'METRE'), area: si('AREAUNIT', '.MILLI.', 'SQUARE_METRE') })
    const q = (await tab(bytes)).groups[0].quantities
    expect(q.map((x) => [x.name, x.value, x.unit])).toEqual([['NetSideArea', 12.5, 'm²'], ['NetVolume', 2.5, 'm³'], ['Length', 5, 'm']])
    const m = computeTakeoff([(await selection(bytes)).element], 'class').rows[0].measures
    expect(m.length!.total).toBeCloseTo(5, 9)
    expect(m.area!.total).toBeCloseTo(12.5, 9)
  })

  it('a length unit on an area is not an area unit', async () => {
    const q = (await tab(wall('IFC4', mm, [5000, 12.5, 2.5, 600], { area: si('LENGTHUNIT', '$', 'METRE') }))).groups[0].quantities
    expect(q.find((x) => x.name === 'NetSideArea')).toMatchObject({ value: 12.5, unitIssue: 'unknown' })
  })

  it('no units declared: the numbers as written, marked, never called metres', async () => {
    const bytes = wall('IFC4', units(), [5000, 12.5, 2.5, 600])
    const q = (await tab(bytes)).groups[0].quantities
    expect(q).toHaveLength(3)
    for (const x of q) expect(x).toMatchObject({ unit: '', unitIssue: 'undeclared' })
    const { element, item, project } = await selection(bytes)
    const m = computeTakeoff([element], 'class').rows[0].measures
    expect(m.length).toMatchObject({ total: 5000, unit: null, mixedUnits: false })
    expect(extractQuantities(item, project)).toEqual({ volume: null, area: null })
    expect(extractSteelPart(item, project).unitsAssumed).toBe(true)
  })

  it('a conversion-based unit without a factor is not read as metres', async () => {
    const u: Units = { lines: ['#90=IFCDIMENSIONALEXPONENTS(1,0,0,0,0,0,0);', "#50=IFCCONVERSIONBASEDUNIT(#90,.LENGTHUNIT.,'CUBIT',$);"], ids: [50] }
    const q = (await tab(wall('IFC4', u, [10, 1, 1, 1]))).groups[0].quantities
    expect(q.find((x) => x.name === 'Length')).toEqual({ name: 'Length', value: 10, unit: 'CUBIT', unitIssue: 'unknown' })
  })

  it('two models in different units add up in metres; an undeclared one is not mixed in', async () => {
    const a = (await selection(wall('IFC4', mm, [5000, 12.5, 2.5, 600]))).element
    const b = (await selection(wall('IFC2X3', FEET, SAME_WALL[4][2]))).element
    const m = computeTakeoff([a, b], 'class').rows[0].measures
    expect(m.length!.total).toBeCloseTo(10, 6)
    expect(m.weight!.total).toBeCloseTo(1200, 5)
    expect(m.length!.mixedUnits).toBe(false)
    const none = (await selection(wall('IFC4', units(), [5000, 12.5, 2.5, 600]))).element
    expect(computeTakeoff([a, none], 'class').rows[0].measures.length).toMatchObject({ mixedUnits: true, unit: null })
  })
})

// ── the repo's samples: files in metres do not move ──────────────────────────

const LABEL: Array<[number, string, string]> = [
  [WEBIFC.IFCQUANTITYAREA, 'AreaValue', 'm²'], [WEBIFC.IFCQUANTITYVOLUME, 'VolumeValue', 'm³'], [WEBIFC.IFCQUANTITYLENGTH, 'LengthValue', 'm'],
]

/** What the tab showed before units were read: raw sums per class, called m, m² and m³. */
async function rawSums(bytes: Uint8Array): Promise<Map<string, number>> {
  const api = new WEBIFC.IfcAPI()
  await api.Init()
  const m = api.OpenModel(bytes)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const get = (id: number): any => api.GetLine(m, id, false)
  const perElement = new Map<number, Map<string, number>>()
  const rels = api.GetLineIDsWithType(m, WEBIFC.IFCRELDEFINESBYPROPERTIES)
  for (let i = 0; i < rels.size(); i++) {
    const rel = get(rels.get(i))
    const def = get(rel.RelatingPropertyDefinition.value)
    if (def.type !== WEBIFC.IFCELEMENTQUANTITY) continue
    const values = new Map<string, number>()
    for (const r of def.Quantities) {
      const q = get(r.value)
      const l = LABEL.find((x) => x[0] === q.type)
      if (l && q.Name?.value) values.set(`${q.Name.value}|${l[2]}`, q[l[1]].value)
    }
    for (const o of rel.RelatedObjects) {
      const el = perElement.get(o.value) ?? new Map<string, number>()
      perElement.set(o.value, el)
      for (const [k, v] of values) el.set(k, (el.get(k) ?? 0) + v)
    }
  }
  const out = new Map<string, number>()
  for (const [id, el] of perElement) {
    // The tab files IfcWallStandardCase under IfcWall, and so on.
    const cls = api.GetNameFromTypeCode(get(id).type).toUpperCase().replace(/STANDARDCASE$/, '')
    for (const [k, v] of el) out.set(`${cls}|${k}`, (out.get(`${cls}|${k}`) ?? 0) + v)
  }
  api.CloseModel(m)
  return out
}

const METRES = [
  'public/models/poblenou/BCN-IVO-ZZ-XX-M3-A-0001.ifc', 'public/models/poblenou/BCN-IVO-ZZ-XX-M3-M-0001.ifc',
  'public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-M-0002.ifc', 'public/models/aachen/office-1970.ifc', 'public/JapaneseTemple.ifc',
  'public/models/barcelona-catalunya/catalunya-mobility-hub.ifc', 'public/Ifc2x3_Duplex_Architecture.ifc',
  'public/models/fzk-haus/AC20-FZK-Haus-vielha.ifc',
]

describe('samples', () => {
  it.each(METRES)('%s gives the same figures as before', async (file) => {
    const bytes = new Uint8Array(readFileSync(file))
    const raw = await rawSums(bytes)
    const shown = (await tab(bytes)).groups.flatMap((g) => g.quantities.filter((q) => q.unit !== '' || q.unitIssue).map((q) => ({ ...q, cls: g.ifcClass.toUpperCase() })))
    expect(shown.length).toBeGreaterThan(0)
    for (const q of shown) {
      expect(q.unitIssue).toBeUndefined()
      expect(q.value, `${q.cls} ${q.name}`).toBe(Math.round(raw.get(`${q.cls}|${q.name}|${q.unit}`)! * 100) / 100)
    }
  }, 120_000)

  it('BCN-IVO-ZZ-XX-M3-A-0001: 462.32 m² of walls', async () => {
    const r = await tab(new Uint8Array(readFileSync(METRES[0])))
    const area = r.groups.find((g) => g.ifcClass === 'IfcWall')!.quantities.find((q) => q.name === 'NetSideArea')
    expect(area).toEqual({ name: 'NetSideArea', value: 462.32, unit: 'm²' })
  })

  it('the steel hall is in millimetres: beam lengths are metres now', async () => {
    const bytes = new Uint8Array(readFileSync('public/models/steel-demo/steel-hall.ifc'))
    const raw = await rawSums(bytes)
    const q = (await tab(bytes)).groups.find((g) => g.ifcClass === 'IfcBeam')!.quantities.find((x) => x.name === 'Length')!
    expect(q.unit).toBe('m')
    expect(q.value).toBeCloseTo(raw.get('IFCBEAM|Length|m')! / 1000, 1)
  })
})
