// @vitest-environment node
// A property edited on one element changes on that element and on no other,
// however the file shares it: read back from the exported bytes, in the three
// schemas and in the Duplex sample.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  IFCPROPERTYSET, IFCRELDEFINESBYPROPERTIES, IFCRELDEFINESBYTYPE, IfcAPI,
} from 'web-ifc'
import { writeEdits } from './export-apply'
import type { EditDiff } from '../types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

const SCHEMAS = ['IFC2X3', 'IFC4', 'IFC4X3_ADD2'] as const
type Schema = (typeof SCHEMAS)[number]

const guid = (id: number): string => `1${String(id).padStart(21, 'a')}`

/** Three walls (#10 to #12) and whatever `lines` add. */
const file = (schema: Schema, lines: string[]): string => [
  'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('','',(''),(''),'','','');",
  `FILE_SCHEMA(('${schema}'));`, 'ENDSEC;', 'DATA;',
  '#1=IFCOWNERHISTORY(#2,#3,$,.ADDED.,$,$,$,0);',
  ...[10, 11, 12].map((id) => `#${id}= IFCWALL('${guid(id)}',#1,'W${id}',$,$,$,$,$${schema === 'IFC2X3' ? '' : ',$'});`),
  ...lines, 'ENDSEC;', 'END-ISO-10303-21;', '',
].join('\r\n')

const prop = (id: number, name: string, value = 'IFCBOOLEAN(.T.)'): string => `#${id}= IFCPROPERTYSINGLEVALUE('${name}',$,${value},$);`
const pset = (id: number, name: string, props: number[]): string =>
  `#${id}= IFCPROPERTYSET('${guid(id)}',#1,'${name}','it''s',(${props.map((p) => `#${p}`).join()}));`
const rel = (id: number, elements: number[], set: string): string =>
  `#${id}= IFCRELDEFINESBYPROPERTIES('${guid(id)}',#1,'by ''x''',$,(${elements.map((e) => `#${e}`).join()}),${set});`

const edit = (expressId: number, propExpressId: number, newValue: string, more: Partial<Extract<EditDiff, { type: 'SET_PROPERTY' }>> = {}): EditDiff =>
  ({ type: 'SET_PROPERTY', expressId, psetName: 'Pset_WallCommon', propName: 'LoadBearing', propExpressId, oldValue: 'true', newValue, ...more })

const ids = (model: number, type: number): number[] => {
  const v = api.GetLineIDsWithType(model, type)
  return Array.from({ length: v.size() }, (_, i) => v.get(i))
}
const refs = (a: Any): number[] => (Array.isArray(a) ? a : Array.isArray(a?.value) ? a.value : a ? [a] : []).map((r: Any) => r.value)

/** element → "Set.Property" → value: its own first, then what its type adds. */
function read(text: string): Record<number, Record<string, string>> {
  const model = api.OpenModel(new TextEncoder().encode(text))
  const args = (id: number): Any[] => api.GetRawLineData(model, id).arguments
  const out: Record<number, Record<string, string>> = {}
  const add = (el: number, set: number): void => {
    const name = args(set)[2]?.value
    const walk = (p: number, prefix: string): void => {
      const a = args(p)
      if (Array.isArray(a[3])) { for (const c of refs(a[3])) walk(c, `${prefix}${a[0].value}/`); return }
      const v = a[2]
      out[el] ??= {}
      out[el][`${prefix}${a[0].value}`] ??= v?.value === true ? 'T' : v?.value === false ? 'F' : String(v?.value)
    }
    if (api.GetRawLineData(model, set).type === IFCPROPERTYSET) for (const p of refs(args(set)[4])) walk(p, `${name}.`)
  }
  try {
    for (const r of ids(model, IFCRELDEFINESBYPROPERTIES)) for (const el of refs(args(r)[4])) for (const s of refs(args(r)[5])) add(el, s)
    for (const r of ids(model, IFCRELDEFINESBYTYPE)) for (const el of refs(args(r)[4])) for (const s of refs(args(refs(args(r)[5])[0])[5])) add(el, s)
    return out
  } finally { api.CloseModel(model) }
}

interface Run { text: string; skipped: number; before: ReturnType<typeof read>; after: ReturnType<typeof read>; rewritten: number[]; added: string[] }

/** Export, check what must hold for every export, and say what changed. */
function run(src: string, diffs: EditDiff[]): Run {
  const bytes = new TextEncoder().encode(src)
  const model = api.OpenModel(bytes)
  let text: string, skipped: number
  try {
    const r = writeEdits(api, model, bytes, diffs)
    text = new TextDecoder().decode(r.saved)
    skipped = r.skippedDiffs
  } finally { api.CloseModel(model) }
  const eol = src.includes('\r\n') ? '\r\n' : '\n'
  const a = src.split(eol), b = text.split(eol)
  const cut = a.lastIndexOf('ENDSEC;')
  const added = b.slice(cut, b.length - (a.length - cut))
  // Every original line is where it was, and only rewritten ones differ.
  const rewritten = a.slice(0, cut).flatMap((l, i) => (l === b[i] ? [] : [Number(/^#(\d+)/.exec(l)![1])]))
  expect(b.slice(cut + added.length)).toEqual(a.slice(cut))
  // GlobalIds: valid and used once. No reference to a line that is not there.
  const guids = [...text.matchAll(/^#\d+= ?IFC(?:PROPERTYSET|REL\w+|WALL\w*)\('([^']*)'/gm)].map((m) => m[1])
  expect(new Set(guids).size).toBe(guids.length)
  for (const l of added) {
    const g = /^#\d+=IFC(?:PROPERTYSET|REL\w+)\('([^']*)'/.exec(l)
    if (g) expect(g[1]).toMatch(/^[0-3][0-9A-Za-z_$]{21}$/)
  }
  const defined = new Set([...text.matchAll(/^#(\d+)=/gm)].map((m) => m[1]))
  for (const l of [...added, ...b.slice(0, cut).filter((x, i) => x !== a[i])]) {
    for (const m of l.replace(/'(?:[^']|'')*'/g, '').matchAll(/#(\d+)/g)) if (m[1] !== '2' && m[1] !== '3') expect(defined).toContain(m[1])
    expect(l).not.toMatch(/nan/)
  }
  return { text, skipped, before: read(src), after: read(text), rewritten, added }
}

const LB = 'Pset_WallCommon.LoadBearing'
const line = (text: string, id: number): string => text.split('\r\n').find((l) => new RegExp(`^#${id}=`).test(l)) ?? ''

describe.each(SCHEMAS)('%s: one element edited', (schema) => {
  const values = (r: Run): string[] => [10, 11, 12].map((id) => r.after[id]?.[LB])

  it('alone in its set and relation: in place, one line', () => {
    const r = run(file(schema, [prop(20, 'LoadBearing'), pset(30, 'Pset_WallCommon', [20]), rel(40, [10], '#30')]), [edit(10, 20, 'false')])
    expect(r).toMatchObject({ skipped: 0, rewritten: [20], added: [] })
    expect(r.after[10][LB]).toBe('F')
  })

  it('property in several sets', () => {
    const r = run(file(schema, [prop(20, 'LoadBearing'), prop(21, 'Other'), pset(30, 'Pset_WallCommon', [20, 21]), pset(31, 'Pset_WallCommon', [20]),
      rel(40, [10], '#30'), rel(41, [11], '#31')]), [edit(10, 20, 'false')])
    expect(values(r)).toEqual(['F', 'T', undefined])
    // The set is this element's alone: only its list changes, and its text survives.
    expect(r.rewritten).toEqual([30])
    expect(r.added).toHaveLength(1)
    expect(line(r.text, 30)).toContain("'it''s'")
    expect(r.after[10]['Pset_WallCommon.Other']).toBe('T')
  })

  it('set in several relations', () => {
    const r = run(file(schema, [prop(20, 'LoadBearing'), pset(30, 'Pset_WallCommon', [20]), rel(40, [10], '#30'), rel(41, [11], '#30')]), [edit(10, 20, 'false')])
    expect(values(r)).toEqual(['F', 'T', undefined])
    expect(r.rewritten).toEqual([40])
    expect(r.added).toHaveLength(2)
    expect(line(r.text, 40)).toContain("'by ''x'''")
  })

  it('relation with several elements', () => {
    const r = run(file(schema, [prop(20, 'LoadBearing'), prop(21, 'Other'), pset(30, 'Pset_WallCommon', [20, 21]), rel(40, [10, 11, 12], '#30')]), [edit(11, 20, 'false')])
    expect(values(r)).toEqual(['T', 'F', 'T'])
    expect(r.rewritten).toEqual([40])
    expect(r.added).toHaveLength(3)
    // The untouched property is shared still, and the owner history is there.
    expect(r.added.filter((l) => /IFCPROPERTYSET|IFCREL/.test(l)).every((l) => l.includes("',#1,"))).toBe(true)
    expect(r.added.find((l) => l.includes('IFCPROPERTYSET('))).toMatch(/,\(#\d+,#21\)\);$/)
  })

  it('several elements to the same value share one copy; all of them, no copy', () => {
    const src = file(schema, [prop(20, 'LoadBearing'), pset(30, 'Pset_WallCommon', [20]), rel(40, [10, 11, 12], '#30')])
    const two = run(src, [edit(10, 20, 'false'), edit(12, 20, 'false')])
    expect(values(two)).toEqual(['F', 'T', 'F'])
    expect(two.added).toHaveLength(3)
    const all = run(src, [edit(10, 20, 'false'), edit(11, 20, 'false'), edit(12, 20, 'false')])
    expect(all).toMatchObject({ rewritten: [20], added: [] })
    expect(values(all)).toEqual(['F', 'F', 'F'])
  })

  it('each element keeps its own value, the last typed on it; put back, nothing changes', () => {
    const src = file(schema, [prop(20, 'Mark', "IFCLABEL('a')"), prop(21, 'Tag', "IFCLABEL('t')"), pset(30, 'P', [20, 21]), rel(40, [10, 11, 12], '#30')])
    const r = run(src, [edit(10, 20, 'x'), edit(11, 20, 'y'), edit(12, 20, "z'\\"), edit(10, 20, 'w'), edit(10, 21, 'u')])
    expect([10, 11, 12].map((id) => [r.after[id]['P.Mark'], r.after[id]['P.Tag']])).toEqual([['w', 'u'], ['y', 't'], ["z'\\", 't']])
    expect(run(src, [edit(10, 20, 'x'), edit(10, 20, 'a')]).text).toBe(src)
    expect(run(src, [edit(10, 20, 'x')]).text).toBe(run(src, [edit(10, 20, 'x')]).text)
  })

  const wallType = (sets: string): string => `#50= IFCWALLTYPE('${guid(50)}',#1,'WT',$,$,${sets},$,$,$,.STANDARD.);`
  const byType = `#51= IFCRELDEFINESBYTYPE('${guid(51)}',#1,$,$,(#10,#11),#50);`

  it('set of the type: the element gets a set of the same name', () => {
    const src = file(schema, [prop(20, 'LoadBearing'), prop(21, 'Other'), pset(30, 'Pset_WallCommon', [20, 21]), wallType('(#30)'), byType])
    const r = run(src, [edit(10, 20, 'false')])
    expect(values(r)).toEqual(['F', 'T', undefined])
    expect(r.after[10]['Pset_WallCommon.Other']).toBe('T')
    expect(r.rewritten).toEqual([])
    expect(r.added).toHaveLength(3)
    // Even when every wall of the type is edited: the type says what it said.
    const all = run(src, [edit(10, 20, 'false'), edit(11, 20, 'false')])
    expect(all.rewritten).toEqual([])
    expect(all.added).toHaveLength(3)
    expect(values(all)).toEqual(['F', 'F', undefined])
  })

  it('set of the type, and the element has one of that name', () => {
    const src = (own: string): string => file(schema, [prop(20, 'LoadBearing'), prop(21, own), pset(30, 'Pset_WallCommon', [20]), pset(31, 'Pset_WallCommon', [21]),
      wallType('(#30)'), byType, rel(40, [10, 11], '#31')])
    const r = run(src('Other'), [edit(10, 20, 'false')])
    expect(values(r)).toEqual(['F', 'T', undefined])
    expect([10, 11].map((id) => r.after[id]['Pset_WallCommon.Other'])).toEqual(['T', 'T'])
    // Its own value already applies: the type's cannot be edited for it.
    expect(run(src('LoadBearing'), [edit(10, 20, 'false')])).toMatchObject({ skipped: 1, rewritten: [], added: [] })
  })

  it('same set on the type and on the element', () => {
    const r = run(file(schema, [prop(20, 'LoadBearing'), pset(30, 'Pset_WallCommon', [20]), wallType('(#30)'), byType, rel(40, [10], '#30')]), [edit(10, 20, 'false')])
    expect(values(r)).toEqual(['F', 'T', undefined])
    expect(r.rewritten).toEqual([40])
  })

  it('property inside a complex property', () => {
    const r = run(file(schema, [prop(20, 'LoadBearing'), prop(21, 'Other'), "#25= IFCCOMPLEXPROPERTY('Group',$,'u',(#20,#21));", pset(30, 'P', [25]), rel(40, [10, 11], '#30')]), [edit(10, 20, 'false')])
    expect(r.after[10]).toEqual({ 'P.Group/LoadBearing': 'F', 'P.Group/Other': 'T' })
    expect(r.after[11]).toEqual({ 'P.Group/LoadBearing': 'T', 'P.Group/Other': 'T' })
  })

  it('a property of another element is refused; a fix of the property is for all', () => {
    const src = file(schema, [prop(20, 'LoadBearing', "IFCLABEL('Yes')"), pset(30, 'Pset_WallCommon', [20]), rel(40, [10, 11], '#30')])
    expect(run(src, [edit(12, 20, 'false')])).toMatchObject({ skipped: 1, rewritten: [], added: [] })
    const fix = edit(10, 20, 'true', { valueType: 'IfcBoolean', scope: 'all' })
    const r = run(src, [fix])
    expect(r).toMatchObject({ rewritten: [20], added: [] })
    expect(values(r)).toEqual(['T', 'T', undefined])
    // A value typed for one element stays, whichever came first.
    for (const diffs of [[fix, edit(10, 20, 'false', { valueType: 'IfcBoolean' })], [edit(10, 20, 'false', { valueType: 'IfcBoolean' }), fix]]) {
      expect(values(run(src, diffs))).toEqual(['F', 'T', undefined])
    }
  })

  it('a value typed as text takes the type of the fix; one that is no boolean stays and the fix is not counted', () => {
    const fix = edit(10, 20, 'true', { valueType: 'IfcBoolean', scope: 'all' })
    const typed = (text: string): EditDiff => edit(10, 20, text, { valueType: 'IFCLABEL' })
    const alone = file(schema, [prop(20, 'LoadBearing', "IFCLABEL('Yes')"), pset(30, 'Pset_WallCommon', [20]), rel(40, [10], '#30')])
    const shared = alone.replace("',$,(#10),#30", "',$,(#10,#11),#30")
    for (const flip of [false, true]) {
      const order = (d: EditDiff): EditDiff[] => (flip ? [fix, d] : [d, fix])
      for (const word of ['false', 'No']) {
        const r = run(alone, order(typed(word)))
        expect(r.skipped).toBe(0)
        expect(line(r.text, 20)).toContain('IFCBOOLEAN(.F.)')
        expect(values(run(shared, order(typed(word))))).toEqual(['F', 'T', undefined])
      }
      const r = run(alone, order(typed('maybe')))
      expect(r.skipped).toBe(1)
      expect(line(r.text, 20)).toContain("IFCLABEL('maybe')")
      const both = run(shared, order(typed('maybe')))
      expect(both.skipped).toBe(0)
      expect(values(both)).toEqual(['maybe', 'T', undefined])
    }
  })

  it('property in two sets of one element: only the set edited changes', () => {
    const src = file(schema, [prop(20, 'Reference', "IFCLABEL('a')"), pset(30, 'Pset_SlabCommon', [20]), pset(31, 'Pset_QuantityTakeOff', [20]), rel(40, [10], '#30'), rel(41, [10], '#31')])
    const one = run(src, [edit(10, 20, 'b', { psetName: 'Pset_SlabCommon' })])
    expect(one.after[10]).toEqual({ 'Pset_SlabCommon.Reference': 'b', 'Pset_QuantityTakeOff.Reference': 'a' })
    expect(one.rewritten).toEqual([30])
    const each = run(src, [edit(10, 20, 'b', { psetName: 'Pset_SlabCommon' }), edit(10, 20, 'c', { psetName: 'Pset_QuantityTakeOff' })])
    expect(each.after[10]).toEqual({ 'Pset_SlabCommon.Reference': 'b', 'Pset_QuantityTakeOff.Reference': 'c' })
  })

  it('a rename and a fix that rewrites the same line keep both, in either order', () => {
    const src = file(schema, [`#13= IFCBUILDINGELEMENTPROXY('${guid(13)}',#1,'P','it''s',$,$,$,'t''g',$);`,
      `#14= IFCBUILDINGSTOREY('${guid(14)}',#1,'S','it''s',$,$,$,'L',.ELEMENT.,3.);`])
    const rename = (expressId: number): EditDiff => ({ type: 'RENAME', expressId, field: 'Name', oldValue: '', newValue: "O'Brien\\x" })
    const cases: Array<[number, EditDiff, RegExp]> = [
      [13, { type: 'RECLASSIFY', expressId: 13, toClass: 'IFCWALL' } as EditDiff, /=IFCWALL\(/],
      [14, { type: 'SET_STOREY_ELEVATION', expressId: 14, oldValue: 3, newValue: 4 } as EditDiff, /,4\.\);$/],
    ]
    for (const [id, fix, fixed] of cases) {
      for (const diffs of [[rename(id), fix], [fix, rename(id)]]) {
        const { text, skipped } = run(src, diffs)
        expect(skipped).toBe(0)
        expect(line(text, id)).toMatch(fixed)
        expect(line(text, id)).toContain("'O''Brien\\\\x','it''s'")
      }
    }
  })

  it('leaves text the reader cannot read alone, and counts the edit', () => {
    const src = file(schema, [prop(20, 'LoadBearing'), pset(30, 'Pset_WallCommon', [20]).replace("it''s", 'a\\b'), rel(40, [10, 11], '#30')])
    const r = run(src, [edit(10, 20, 'false')])
    expect(r.skipped).toBe(1)
    expect(r.text).toBe(src)
    expect(values(run(src, [edit(10, 20, 'false'), edit(11, 20, 'false')]))).toEqual(['F', 'F', undefined])
  })

  it('together with a new GlobalId on the same set and relation', () => {
    const r = run(file(schema, [prop(20, 'LoadBearing'), pset(30, 'Pset_WallCommon', [20]), rel(40, [10, 11], '#30')]),
      [{ type: 'FIX_GUID', expressId: 30, oldGuid: guid(30), newGuid: guid(99) }, edit(10, 20, 'false')])
    expect(r.skipped).toBe(0)
    expect(line(r.text, 30)).toContain(guid(99))
    expect(values(r)).toEqual(['F', 'T', undefined])
  })
})

it('IFC2x3 map conversion fix: a value typed after it is the last word, and a shared property is not dragged along', () => {
  const real = 'IFCLENGTHMEASURE(1.)'
  const src = file('IFC2X3', [`#13= IFCSITE('${guid(13)}',#1,'S',$,$,$,$,$,.ELEMENT.,$,$,$,$,$);`,
    prop(20, 'Eastings', real), prop(21, 'Northings', real), pset(30, 'ePset_MapConversion', [20, 21]), rel(40, [13], '#30'),
    pset(31, 'Other', [21]), rel(41, [10], '#31')])
  const fix = { type: 'SET_MAP_CONVERSION', mode: 'update', contextId: 5, siteId: 13, crsName: 'EPSG:25831', eastings: 7, northings: 8,
    orthogonalHeight: null, xAxisAbscissa: null, xAxisOrdinate: null, scale: null } as unknown as EditDiff
  const typed = edit(13, 20, '9', { psetName: 'ePset_MapConversion', propName: 'Eastings', valueType: 'IFCLENGTHMEASURE' })
  const after = (diffs: EditDiff[]): Record<string, string> => {
    const r = run(src, diffs)
    expect(r.after[10]).toEqual({ 'Other.Northings': '1.' })
    return Object.fromEntries(Object.entries(r.after[13]).map(([k, v]) => [k, String(Number(v))]))
  }
  expect(after([fix, typed])).toEqual({ 'ePset_MapConversion.Eastings': '9', 'ePset_MapConversion.Northings': '8' })
  expect(after([typed, fix])).toEqual({ 'ePset_MapConversion.Eastings': '7', 'ePset_MapConversion.Northings': '8' })
})

describe('IFC4 relation with several sets', () => {
  it.each(['(#30,#31)', 'IFCPROPERTYSETDEFINITIONSET((#30,#31))'])('%s: the other set still applies to everyone', (sets) => {
    const r = run(file('IFC4', [prop(20, 'LoadBearing'), prop(21, 'Other'), pset(30, 'Pset_WallCommon', [20]), pset(31, 'Q', [21]), rel(40, [10, 11], sets)]), [edit(10, 20, 'false')])
    expect(r.after[10]).toEqual({ [LB]: 'F', 'Q.Other': 'T' })
    expect(r.after[11]).toEqual({ [LB]: 'T', 'Q.Other': 'T' })
  })
})

describe('Duplex: LoadBearing #4645, shared by 35 elements', () => {
  const src = readFileSync('public/Ifc2x3_Duplex_Architecture.ifc', 'latin1')
  const PROP = /\.LoadBearing$/
  const differing = (r: Run): number[] => Object.keys(r.before).map(Number).filter((id) => JSON.stringify(r.before[id]) !== JSON.stringify(r.after[id]))
  const sharers = (): number[] => {
    const model = api.OpenModel(new TextEncoder().encode(src))
    try {
      const args = (id: number): Any[] => api.GetRawLineData(model, id).arguments
      const sets = new Set(ids(model, IFCPROPERTYSET).filter((s) => refs(args(s)[4]).includes(4645)))
      return [...new Set(ids(model, IFCRELDEFINESBYPROPERTIES).filter((r) => sets.has(refs(args(r)[5])[0])).flatMap((r) => refs(args(r)[4])))]
    } finally { api.CloseModel(model) }
  }

  it('one edited: one changes', () => {
    const all = sharers()
    expect(all).toHaveLength(35)
    const r = run(src, [edit(all[0], 4645, 'false')])
    expect(r.skipped).toBe(0)
    expect(differing(r)).toEqual([all[0]])
    const changed = Object.entries(r.after[all[0]]).filter(([k, v]) => r.before[all[0]][k] !== v)
    expect(changed).toHaveLength(1)
    expect(changed[0][0]).toMatch(PROP)
  }, 60_000)

  it('all edited: one line changes', () => {
    const all = sharers()
    const r = run(src, all.map((id) => edit(id, 4645, 'false')))
    expect(r).toMatchObject({ skipped: 0, rewritten: [4645], added: [] })
    expect(differing(r).sort()).toEqual([...all].sort())
  }, 60_000)
})
