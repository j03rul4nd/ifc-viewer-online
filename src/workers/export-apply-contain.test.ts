// @vitest-environment node
// REPARENT with relation 'contain' (orphan fix) through the real web-ifc writer:
// joins an existing containment, or creates one when the storey has none.
import { describe, it, expect, beforeAll } from 'vitest'
import { IfcAPI, IFCRELCONTAINEDINSPATIALSTRUCTURE } from 'web-ifc'
import { applyDiffs } from './export-apply'
import type { EditDiff } from '../types'

const file = (extra: string[]) => [
  'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
  "FILE_NAME('','',(),(),'','','');", "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;',
  '#5=IFCOWNERHISTORY($,$,$,$,$,$,$,0);',
  "#8=IFCBUILDINGSTOREY('0aaaaaaaaaaaaaaaaaaaab',#5,'L0',$,$,$,$,$,.ELEMENT.,0.);",
  "#9=IFCBUILDINGSTOREY('0aaaaaaaaaaaaaaaaaaaaa',#5,'L1',$,$,$,$,$,.ELEMENT.,3.);",
  "#10=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',$,'W10',$,$,$,$,$,$);",
  "#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',$,'W11',$,$,$,$,$,$);",
  "#12=IFCWALL('1ccccccccccccccccccccc',$,'W12',$,$,$,$,$,$);",
  "#13=IFCRELAGGREGATES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,#9,(#12));",
  ...extra, 'ENDSEC;', 'END-ISO-10303-21;', '',
].join('\n')

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

const contain = (expressId: number, storey: number, guid = '2zzzzzzzzzzzzzzzzzzzzz'): EditDiff =>
  ({ type: 'REPARENT', expressId, oldParentExpressId: 0, newParentExpressId: storey, relation: 'contain', newRelGuid: guid })

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function containments(text: string): any[] {
  const id = api.OpenModel(new TextEncoder().encode(text))
  try {
    const ids = api.GetLineIDsWithType(id, IFCRELCONTAINEDINSPATIALSTRUCTURE)
    const out = []
    for (let i = 0; i < ids.size(); i++) out.push(api.GetLine(id, ids.get(i), false))
    return out
  } finally { api.CloseModel(id) }
}

function exportWith(src: string, diffs: EditDiff[]): { text: string; skipped: number } {
  const id = api.OpenModel(new TextEncoder().encode(src))
  try {
    const skipped = applyDiffs(api, id, diffs)
    return { text: new TextDecoder().decode(api.SaveModel(id)), skipped }
  } finally { api.CloseModel(id) }
}

const ids = (rel: { RelatedElements: { value: number }[] }) => rel.RelatedElements.map((r) => r.value)

describe('REPARENT relation contain', () => {
  it('creates a containment (new GUID, storey OwnerHistory) and reuses it for a second orphan', () => {
    const { text, skipped } = exportWith(file([]), [contain(10, 9), contain(11, 9, '2yyyyyyyyyyyyyyyyyyyyy')])
    expect(skipped).toBe(0)
    const rels = containments(text)
    expect(rels).toHaveLength(1)
    expect(rels[0].GlobalId.value).toBe('2zzzzzzzzzzzzzzzzzzzzz')
    expect(rels[0].OwnerHistory.value).toBe(5)
    expect(rels[0].RelatingStructure.value).toBe(9)
    expect(ids(rels[0])).toEqual([10, 11])
  })

  it('joins the existing containment and never the storey aggregation', () => {
    const src = file(["#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#11),#9);"])
    const { text } = exportWith(src, [contain(10, 9)])
    const rels = containments(text)
    expect(rels).toHaveLength(1)
    expect(ids(rels[0])).toEqual([11, 10])
    expect(text).toContain("IFCRELAGGREGATES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,#9,(#12));")
  })

  it('counts a contain edit with no GUID as skipped when it would need a new relationship', () => {
    const d: EditDiff = { type: 'REPARENT', expressId: 10, oldParentExpressId: 0, newParentExpressId: 8, relation: 'contain' }
    expect(exportWith(file([]), [d]).skipped).toBe(1)
  })
})

describe('SET_PROPERTY valueType IfcBoolean', () => {
  const src = file(["#30=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCLABEL('yes'),$);"])
  const set = (newValue: string, valueType?: 'IfcBoolean'): EditDiff =>
    ({ type: 'SET_PROPERTY', expressId: 10, psetName: 'Pset_WallCommon', propName: 'IsExternal', propExpressId: 30, oldValue: 'yes', newValue, valueType })

  it('writes a typed boolean', () => {
    const { text, skipped } = exportWith(src, [set('true', 'IfcBoolean')])
    expect(skipped).toBe(0)
    expect(text).toContain("#30=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCBOOLEAN(.T.),$);")
  })

  it('keeps text when no valueType is given, and refuses a non-boolean', () => {
    const plain = exportWith(src, [set('no')])
    expect(plain.skipped).toBe(0)
    expect(plain.text.split(/\r?\n/).find((l) => l.startsWith('#30='))).toContain("'no'")
    expect(plain.text).not.toContain('IFCBOOLEAN')
    expect(exportWith(src, [set('maybe', 'IfcBoolean')]).skipped).toBe(1)
  })
})
