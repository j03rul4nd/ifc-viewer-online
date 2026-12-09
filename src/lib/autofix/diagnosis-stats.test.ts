import { describe, it, expect } from 'vitest'
import type { ValidationIssue } from '../../types'
import { diagnosisStats, issuesForModel, proxyRatioFromIssues } from './diagnosis-stats'
import { countEncodingIssues, isHeaderEmpty, parseIfcHeader } from './ifc-header'
import { detectAuthoringTool } from './origin'

const issue = (ruleId: string, modelId?: string, message = ''): ValidationIssue =>
  ({ id: ruleId + (modelId ?? ''), ruleId, severity: 'warning', message, modelId } as unknown as ValidationIssue)

const hdr = (fileName: string, extra = '') =>
  `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION((''),'2;1');\n${fileName}\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n${extra}`

describe('issuesForModel', () => {
  const issues = [issue('A', 'm1'), issue('B', 'm2'), issue('C')]
  it('keeps unattributed issues with a single model', () => {
    expect(issuesForModel(issues, 'm1', 1).map((i) => i.ruleId)).toEqual(['A', 'C'])
  })
  it('ignores unattributed issues in a federation', () => {
    expect(issuesForModel(issues, 'm1', 2).map((i) => i.ruleId)).toEqual(['A'])
    expect(issuesForModel(issues, 'm2', 3).map((i) => i.ruleId)).toEqual(['B'])
  })
})

describe('stats', () => {
  it('reads the proxy share from the validator message', () => {
    const p = issue('RULE_PROXY_OVERUSE', 'm1', 'Proxy element not converted to a proper IFC type (42% of model elements are proxies).')
    expect(proxyRatioFromIssues([issue('X'), p])).toBe(0.42)
    expect(proxyRatioFromIssues([issue('X')])).toBeUndefined()
  })
  it('derives headerEmpty and encodingIssues from the header only', () => {
    const empty = hdr("FILE_NAME('a.ifc','2026',(''),(''),'','','');")
    const full = hdr("FILE_NAME('a.ifc','2026',('Ana'),(''),'x','Revit','');")
    expect(isHeaderEmpty(parseIfcHeader(empty))).toBe(true)
    expect(isHeaderEmpty(parseIfcHeader(full))).toBe(false)
    expect(countEncodingIssues("'Caf\\X2\\00E9\\X0\\'")).toBe(0)
    expect(countEncodingIssues("'Caf\\X2\\00E\\X0\\' 'x\\X2\\00E9' 'CafÃ©'")).toBe(3)
    const s = diagnosisStats([], { parsed: parseIfcHeader(empty), text: empty })
    expect(s).toEqual({ headerEmpty: true, encodingIssues: 0 })
    expect(diagnosisStats([])).toEqual({})
  })
})

describe('origin (unified detection)', () => {
  it('recognises the Revit exporter signature and Graphisoft', () => {
    const o = detectAuthoringTool({ originatingSystem: '21.1.0.0 - Exporter 21.1.0.0 - Alternate UI 21.1.0.0' })
    expect(o.tool).toBe('revit')
    expect(o.exporterVersion).toBe('21.1.0.0')
    expect(detectAuthoringTool({ preprocessorVersion: 'GRAPHISOFT IFC' }).tool).toBe('archicad')
  })
})
