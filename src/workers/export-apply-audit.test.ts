// @vitest-environment node
// IFCVO_AutoFix audit pset on IFC2x3: reuses an OwnerHistory, skipped without one.
import { describe, it, expect, beforeAll } from 'vitest'
import { IfcAPI, IFCPROPERTYSET, IFCRELDEFINESBYPROPERTIES } from 'web-ifc'
import { appendAuditPset, AUTOFIX_PSET_NAME } from './export-apply'

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

const AUDIT = {
  appliedAt: '2026-12-09T00:00:00.000Z', fixCount: 2, rulesFixed: ['RULE_DUPLICATE_GUID'],
  toolVersion: 'IFC Viewer Online test', psetGuid: '0Fix000000000000000000', relGuid: '0Fix000000000000000001',
}

const file = (lines: string[]) => new TextEncoder().encode([
  'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');", "FILE_NAME('','',(),(),'','','');",
  "FILE_SCHEMA(('IFC2X3'));", 'ENDSEC;', 'DATA;', ...lines, 'ENDSEC;', 'END-ISO-10303-21;', '',
].join('\n'))

const OH = [
  "#2=IFCPERSON($,'A',$,$,$,$,$,$);", "#3=IFCORGANIZATION($,'O',$,$,$);",
  '#4=IFCPERSONANDORGANIZATION(#2,#3,$);', "#5=IFCAPPLICATION(#3,'1','App','App');",
  '#6=IFCOWNERHISTORY(#4,#5,$,.ADDED.,$,$,$,0);',
]

function exportWithAudit(bytes: Uint8Array): { psetId: number | null; text: string } {
  const id = api.OpenModel(bytes)
  try {
    const psetId = appendAuditPset(api, id, AUDIT)
    return { psetId, text: new TextDecoder().decode(api.SaveModel(id)) }
  } finally { api.CloseModel(id) }
}

describe('appendAuditPset on IFC2x3', () => {
  it('reuses the project OwnerHistory and round-trips', () => {
    const { psetId, text } = exportWithAudit(file([...OH, "#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',#6,'P',$,$,$,$,$,$);"]))
    expect(psetId).not.toBeNull()
    const id = api.OpenModel(new TextEncoder().encode(text))
    try {
      const psets = api.GetLineIDsWithType(id, IFCPROPERTYSET)
      const pset = api.GetLine(id, psets.get(0))
      expect(pset.Name.value).toBe(AUTOFIX_PSET_NAME)
      expect(pset.OwnerHistory.value).toBe(6)
      expect(pset.HasProperties).toHaveLength(4)
      const rel = api.GetLine(id, api.GetLineIDsWithType(id, IFCRELDEFINESBYPROPERTIES).get(0))
      expect(rel.OwnerHistory.value).toBe(6)
      expect(rel.RelatedObjects[0].value).toBe(1)
    } finally { api.CloseModel(id) }
  })

  it('reuses the file OwnerHistory when the project has none', () => {
    const { psetId, text } = exportWithAudit(file([...OH, "#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',$,'P',$,$,$,$,$,$);"]))
    expect(psetId).not.toBeNull()
    expect(text).toMatch(/IFCPROPERTYSET\('0Fix000000000000000000',#6,/)
  })

  it('is skipped (nothing written) without any OwnerHistory', () => {
    const { psetId, text } = exportWithAudit(file(["#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',$,'P',$,$,$,$,$,$);"]))
    expect(psetId).toBeNull()
    expect(text).not.toContain(AUTOFIX_PSET_NAME)
    expect(text).not.toContain('IFCRELDEFINESBYPROPERTIES')
  })
})
