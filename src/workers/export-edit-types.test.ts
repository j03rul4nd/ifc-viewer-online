// @vitest-environment node
// Edit → export → read the file again, for every kind of value, in the three
// schemas: the type stays, the STEP text is valid, the unit reference stays,
// and every line nobody edited is the original's, byte for byte.
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import { writeEdits } from './export-apply'
import { buildDeletePsetCommand } from '../lib/diffStore'
import type { EditDiff } from '../types'

const SCHEMAS = ['IFC2X3', 'IFC4', 'IFC4X3_ADD2'] as const
type Schema = (typeof SCHEMAS)[number]

const file = (schema: Schema): string => [
  'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION(('ViewDefinition [X]'),'2;1');",
  "FILE_NAME('a.ifc','2022-10-07T13:48:42',(''),(''),'P','O','');", `FILE_SCHEMA(('${schema}'));`, 'ENDSEC;', '',
  'DATA;',
  '/* a comment; with #20= inside */',
  "#1=IFCOWNERHISTORY(#2,#3,$,.ADDED.,$,$,$,0);",
  "#4 = IFCSIUNIT( *, .LENGTHUNIT., .MILLI., .METRE. );",
  "#10=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',#1,'W',$,$,$,$,$" + (schema === 'IFC2X3' ? '' : ',$') + ');',
  "#11=IFCBUILDINGSTOREY('4aaaaaaaaaaaaaaaaaaaaa',#1,'S',$,$,$,$,$,.ELEMENT.,3.500);",
  "#20=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCBOOLEAN(.T.),$);",
  "#21=IFCPROPERTYSINGLEVALUE('L',$,IFCLOGICAL(.U.),$);",
  "#22=IFCPROPERTYSINGLEVALUE('I',$,IFCINTEGER(5),$);",
  "#23=IFCPROPERTYSINGLEVALUE('R','d',IFCREAL(0.5),$);",
  "#24=IFCPROPERTYSINGLEVALUE('Len',$,IFCPOSITIVELENGTHMEASURE(1200.),#4);",
  "#25=IFCPROPERTYSINGLEVALUE('A',$,IFCAREAMEASURE(1.50),$);",
  "#26=IFCPROPERTYSINGLEVALUE('V',$,IFCVOLUMEMEASURE(2.),$);",
  "#27=IFCPROPERTYSINGLEVALUE('Id',$,IFCIDENTIFIER('x'),$);",
  "#28=IFCPROPERTYSINGLEVALUE('Lab',$,IFCLABEL('x'),$);",
  "#29=IFCPROPERTYSINGLEVALUE('Txt',$,IFCTEXT('x'),$);",
  "#30=IFCPROPERTYSINGLEVALUE('LoadBearing',$,$,$);",
  "#31=IFCPROPERTYSINGLEVALUE('Own',$,$,$);",
  "#32=IFCPROPERTYSINGLEVALUE('N',$,IFCCOUNTMEASURE(3" + (schema === 'IFC4X3_ADD2' ? '' : '.') + '),$);',
  "#33=IFCPROPERTYENUMERATEDVALUE('E',$,(IFCLABEL('NEW')),$);",
  "#40=IFCQUANTITYLENGTH('Q',$,$,1.50" + (schema === 'IFC2X3' ? '' : ',$') + ');',
  '#41=IFCCARTESIANPOINT((1.0E-3,0.,0.));',
  'ENDSEC;', 'END-ISO-10303-21;', '',
].join('\r\n')

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

const set = (id: number, newValue: string, valueType?: string, propName = 'p', psetName = 'Pset_WallCommon'): EditDiff =>
  ({ type: 'SET_PROPERTY', expressId: 10, psetName, propName, propExpressId: id, oldValue: '', newValue, ...(valueType ? { valueType } : {}) })

function run(src: string, diffs: EditDiff[]): { text: string; skipped: number } {
  const bytes = new TextEncoder().encode(src)
  const id = api.OpenModel(bytes)
  try {
    const { saved, skippedDiffs } = writeEdits(api, id, bytes, diffs)
    return { text: new TextDecoder().decode(saved), skipped: skippedDiffs }
  } finally { api.CloseModel(id) }
}

const line = (text: string, id: number): string => text.split('\r\n').find((l) => l.startsWith(`#${id}=`)) ?? ''
const value = (text: string, id: number): string => /\$,(.*),(?:\$|#4)\);$/.exec(line(text, id).replace("'d'", '$'))?.[1] ?? line(text, id)

/** The lines that differ, by position. */
function changed(a: string, b: string): string[] {
  const y = b.split('\r\n')
  return a.split('\r\n').filter((l, i) => l !== y[i]).map((l) => l.slice(0, 3))
}

describe.each(SCHEMAS)('edited values keep their type in %s', (schema) => {
  const src = file(schema)
  const count = schema === 'IFC4X3_ADD2' ? 'IFCCOUNTMEASURE(7)' : 'IFCCOUNTMEASURE(7.)'
  it.each([
    [20, 'false', 'IFCBOOLEAN(.F.)'],
    [20, '', '$'],
    [21, 'true', 'IFCLOGICAL(.T.)'],
    [21, 'unknown', 'IFCLOGICAL(.U.)'],
    [22, '-12', 'IFCINTEGER(-12)'],
    [23, '2,75', 'IFCREAL(2.75)'],
    [23, '3', 'IFCREAL(3.)'],
    [23, '0', 'IFCREAL(0.)'],
    [24, '1500.25', 'IFCPOSITIVELENGTHMEASURE(1500.25)'],
    [25, '12,5', 'IFCAREAMEASURE(12.5)'],
    [26, '0.1', 'IFCVOLUMEMEASURE(0.1)'],
    [27, 'W-01', "IFCIDENTIFIER('W-01')"],
    [28, 'O\'Brien 2.50', "IFCLABEL('O''Brien 2.50')"],
    [29, 'a', "IFCTEXT('a')"],
    [31, '2.5', "IFCLABEL('2.5')"],
    [32, '7', count],
  ])('#%i "%s" is written %s', (id, typed, step) => {
    const { text, skipped } = run(src, [set(id, typed)])
    expect(skipped).toBe(0)
    expect(value(text, id)).toBe(step)
    expect(changed(src, text)).toEqual(typed === 'unknown' ? [] : [`#${id}`])
    if (id === 24) expect(line(text, id)).toMatch(/,#4\);$/)
  })

  it('writes very large and very small reals as STEP reals', () => {
    for (const typed of ['1e21', '1e-9', '0.30000000000000004', '-123456789.123']) {
      const { text } = run(src, [set(23, typed)])
      const m = /^IFCREAL\(([+-]?\d+\.\d*(?:E[+-]?\d+)?)\)$/.exec(value(text, 23))
      expect(m, `${typed} → ${value(text, 23)}`).not.toBeNull()
      expect(Number(m![1])).toBe(Number(typed))
    }
  })

  it('reads back as the same type', () => {
    const { text } = run(src, [set(20, 'false'), set(24, '900')])
    const id = api.OpenModel(new TextEncoder().encode(text))
    try {
      expect(api.GetLine(id, 20).NominalValue).toMatchObject({ name: 'IFCBOOLEAN', value: false })
      expect(api.GetLine(id, 24).NominalValue).toMatchObject({ name: 'IFCPOSITIVELENGTHMEASURE', value: 900 })
    } finally { api.CloseModel(id) }
  })

  it('gives an empty property of a standard set its standard type', () => {
    const { text } = run(src, [set(30, 'true', undefined, 'LoadBearing')])
    expect(value(text, 30)).toBe('IFCBOOLEAN(.T.)')
    expect(value(run(src, [set(30, 'true', undefined, 'LoadBearing', 'My set')]).text, 30)).toBe("IFCLABEL('true')")
  })

  it('refuses what does not fit, and a property that is not a single value', () => {
    for (const d of [set(22, 'abc'), set(22, '1.5'), set(23, 'abc'), set(20, 'maybe'), set(24, '-1'), set(33, 'OLD')]) {
      const { text, skipped } = run(src, [d])
      expect(skipped).toBe(1)
      expect(text).toBe(src)
    }
  })

  it('keeps the type through two edits, and after the value was cleared', () => {
    expect(value(run(src, [set(20, 'false'), set(20, 'true')]).text, 20)).toBe('IFCBOOLEAN(.T.)')
    expect(value(run(src, [set(23, '', 'IFCREAL'), set(23, '4', 'IFCREAL')]).text, 23)).toBe('IFCREAL(4.)')
  })

  it('writes a site elevation as a number, with or without one before', () => {
    const site = (elevation: string): string => src.replace('#41=', `#60=IFCSITE('9aaaaaaaaaaaaaaaaaaaaa',#1,'Site',$,$,$,$,$,.ELEMENT.,$,$,${elevation},$,$);\r\n#41=`)
    const geo: EditDiff = { type: 'SET_GEOREF', expressId: 60, lat: 42.5, lon: 1.5, elevationM: 12.5, oldLat: null, oldLon: null, oldElevationM: null }
    for (const before of ['$', '3.']) {
      const { text } = run(site(before), [geo])
      expect(line(text, 60)).toContain(',(42,30,0,0),(1,30,0,0),12.5,$,$);')
    }
  })

  it('leaves the words true and false alone in a text', () => {
    const { text } = run(src, [set(28, 'false'), { type: 'RENAME', expressId: 11, field: 'Name', oldValue: 'S', newValue: 'true' }])
    expect(value(text, 28)).toBe("IFCLABEL('false')")
    expect(line(text, 11)).toContain(",'true',")
  })

  it('undo leaves the original file', () => {
    expect(run(src, []).text).toBe(src)
  })

  it('renames an element twice without losing its other values', () => {
    const rename = (newValue: string): EditDiff => ({ type: 'RENAME', expressId: 11, field: 'Name', oldValue: 'S', newValue })
    const { text } = run(src, [rename('A'), rename('B')])
    expect(line(text, 11)).toMatch(/,'B',.*\.ELEMENT\.,3\.50*\);$/)
    expect(changed(src, text)).toEqual(['#11'])
  })

  it('writes new quantities as numbers, appended after the original lines', () => {
    const { text, skipped } = run(src, [{
      type: 'ADD_QTO', expressId: 10, qtoName: 'Qto_WallBaseQuantities', method: 'm', qtoGuid: '5'.padEnd(22, 'a'), relGuid: '6'.padEnd(22, 'a'),
      quantities: [{ kind: 'length', name: 'Length', value: 3 }, { kind: 'area', name: 'NetArea', value: 7.25 }, { kind: 'volume', name: 'NetVolume', value: 0.5 }],
    } as EditDiff])
    expect(skipped).toBe(0)
    expect(text).toMatch(/IFCQUANTITYLENGTH\('Length',\$,\$,3\.[,)]/)
    expect(text).toMatch(/IFCQUANTITYAREA\('NetArea',\$,\$,7\.25[,)]/)
    const end = src.lastIndexOf('ENDSEC;')
    expect(text.startsWith(src.slice(0, end))).toBe(true)
    expect(text.endsWith(src.slice(end))).toBe(true)
  })
})

it('a deleted property set takes only its own line', () => {
  const src = file('IFC4').replace('#41=', "#50=IFCPROPERTYSET('7aaaaaaaaaaaaaaaaaaaaa',$,'Empty',$,());\r\n#51=IFCRELDEFINESBYPROPERTIES('8aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#50);\r\n#41=")
  expect(run(src, buildDeletePsetCommand(50, [51]).diffs).text).toBe(file('IFC4'))
})
