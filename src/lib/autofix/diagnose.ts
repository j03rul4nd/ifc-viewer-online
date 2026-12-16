/**
 * Root-cause diagnosis from co-occurring validation issues (T-453 F1).
 *
 * Only ruleIds that exist in src/workers/validator.worker.ts are used. Signals
 * the validator does not emit as rules come from the optional `stats` input
 * (the caller computes them from the model; all optional):
 *   - proxyRatio: IfcBuildingElementProxy / all elements (0..1)
 *   - storeyCount: number of IfcBuildingStorey
 *   - assemblyCount: number of IfcElementAssembly
 *   - hasOwnerHistory: false when no IfcOwnerHistory exists
 *   - headerEmpty: FILE_NAME has no originating system / author
 *   - encodingIssues: count of mojibake / bad \X2\ strings
 *   - lengthUnitScale: metres per project length unit (0.001 for mm)
 *   - mapConversionScale: IfcMapConversion.Scale (undefined if absent)
 *   - siteOffsetMatchesMapConversion: IfcSite offset equals MapConversion E/N
 */
import type { ValidationIssue } from '../../types'
import { projectCauses, type AuthoringOrigin, type AuthoringTool, type ProjectAdviceInput, type ProjectCause } from './origin'

export interface DiagnosisStats {
  proxyRatio?: number
  storeyCount?: number
  assemblyCount?: number
  hasOwnerHistory?: boolean
  headerEmpty?: boolean
  encodingIssues?: number
  lengthUnitScale?: number
  mapConversionScale?: number
  siteOffsetMatchesMapConversion?: boolean
}

export type DiagnosisId =
  | 'revit-export-defaults'
  | 'revit-shared-coordinates'
  | 'tekla-no-storeys'
  | 'script-converter'
  | 'guid-copy-cluster'
  | 'mapconversion-scale'
  | 'project-georef-mismatch'
  | 'project-storey-offset'
  | 'project-origin-shift'
  | 'project-discipline-misplaced'

export interface Diagnosis {
  id: DiagnosisId
  /** Short machine-readable cause in English; UI should use adviceKey. */
  cause: string
  likelyTool: AuthoringTool
  evidenceRuleIds: string[]
  /** 0..1 */
  confidence: number
  /** i18n key: probableCause.advice.<id> */
  adviceKey: string
  /** E-PROJECT P8: the cross-model finding that explains (or is) this cause. Only with project context. */
  project?: ProjectCause
}

const AUTHORING_TOOLS: AuthoringTool[] = ['revit', 'tekla', 'archicad', 'allplan', 'vectorworks', 'civil3d']

const clamp = (x: number) => Math.max(0, Math.min(1, Math.round(x * 100) / 100))

function mk(id: DiagnosisId, cause: string, likelyTool: AuthoringTool, evidence: string[], confidence: number): Diagnosis {
  return { id, cause, likelyTool, evidenceRuleIds: evidence, confidence: clamp(confidence), adviceKey: `probableCause.advice.${id}` }
}

/** Returns diagnoses sorted by confidence, highest first. */
export function diagnose(
  issues: ValidationIssue[],
  origin: AuthoringOrigin,
  stats: DiagnosisStats = {},
  project?: ProjectAdviceInput,
): Diagnosis[] {
  const counts = new Map<string, number>()
  for (const i of issues) counts.set(i.ruleId, (counts.get(i.ruleId) ?? 0) + 1)
  const n = (r: string) => counts.get(r) ?? 0
  const present = (...rs: string[]) => rs.filter((r) => n(r) > 0)
  const tool = origin.tool
  const out: Diagnosis[] = []

  // 1. Revit defaults: many proxies + no quantities.
  const manyProxies = n('RULE_PROXY_OVERUSE') > 0 || (stats.proxyRatio ?? 0) >= 0.2
  if (manyProxies && n('RULE_LOD_QUANTITY_MISSING') > 0) {
    out.push(mk('revit-export-defaults', 'Default export settings: no IFC class mapping, base quantities off',
      tool, present('RULE_PROXY_OVERUSE', 'RULE_LOD_QUANTITY_MISSING'), tool === 'revit' ? 0.85 : 0.5))
  }

  // 2. Revit shared coordinates: large site offset duplicated in MapConversion.
  if (n('RULE_COORDINATE_OFFSET') > 0 && (stats.siteOffsetMatchesMapConversion || tool === 'revit')) {
    const conf = stats.siteOffsetMatchesMapConversion ? (tool === 'revit' ? 0.85 : 0.65) : 0.5
    out.push(mk('revit-shared-coordinates', 'Shared coordinates applied twice (site placement and MapConversion)',
      'revit', ['RULE_COORDINATE_OFFSET'], conf))
  }

  // 3. Tekla without storeys: one (or no) storey + assemblies.
  const singleStorey = stats.storeyCount !== undefined && stats.storeyCount <= 1
  if ((singleStorey || n('RULE_MISSING_STOREY') > 0) && (tool === 'tekla' || (stats.assemblyCount ?? 0) > 0)) {
    out.push(mk('tekla-no-storeys', 'Exported without storey mapping: all parts in one level',
      tool, present('RULE_MISSING_STOREY', 'RULE_ELEMENT_IN_BUILDING', 'RULE_ORPHAN_ELEMENT'),
      tool === 'tekla' ? 0.8 : 0.45))
  }

  // 4. Script / converter: empty header + no OwnerHistory + broken encoding (2 of 3).
  const headerRules = present('RULE_FILE_AUTHOR_MISSING', 'RULE_FILE_DESCRIPTION_MISSING', 'RULE_ISO19650_AUTHOR_INFO')
  const headerEmpty = stats.headerEmpty ?? headerRules.length >= 2
  const signals = [headerEmpty, stats.hasOwnerHistory === false, (stats.encodingIssues ?? 0) > 0].filter(Boolean).length
  if (signals >= 2 && !AUTHORING_TOOLS.includes(tool)) {
    out.push(mk('script-converter', 'Written by a script or converter: empty header, no OwnerHistory or broken encoding',
      tool, headerRules, signals === 3 ? 0.8 : 0.55))
  }

  // 5. Duplicate GUIDs in a cluster: copy/paste, groups, copy_class.
  const dup = n('RULE_DUPLICATE_GUID')
  if (dup >= 3) {
    out.push(mk('guid-copy-cluster', 'Duplicate GlobalIds in a cluster: copied elements kept their IDs',
      tool, ['RULE_DUPLICATE_GUID'], dup >= 10 ? 0.75 : 0.6))
  }

  // 6. MapConversion.Scale does not match project length unit (1000x off).
  const unit = stats.lengthUnitScale
  const mc = stats.mapConversionScale
  if (unit !== undefined && mc !== undefined && unit > 0 && unit !== 1 && Math.abs(mc - unit) / unit > 0.01) {
    out.push(mk('mapconversion-scale', `MapConversion.Scale ${mc} does not match project unit (${unit} m)`,
      tool, present('RULE_COORDINATE_OFFSET', 'RULE_UNIT_CONSISTENCY'), 0.8))
  }

  // 7. E-PROJECT P8: federation-level causes. Without project context nothing below runs.
  if (project) {
    for (const c of projectCauses(project)) {
      const cited = present(...c.explains)
      // An existing per-model diagnosis about the same rules links to the finding (confidence unchanged).
      const linked = out.find((d) => !d.project && d.evidenceRuleIds.some((r) => cited.includes(r)))
      if (linked) linked.project = c
      // A cause of its own only when the model shows the symptom or a verified source backs it.
      // A self-contained finding (X-05) has no validator symptom: the finding itself is the evidence.
      if (cited.length === 0 && c.confidence <= 0.4 && c.explains.length > 0) continue
      const d = mk(c.id, c.referenceFileName ? `${c.finding.id} against reference ${c.referenceFileName}` : `${c.finding.id} in this model`, tool, cited, c.confidence)
      d.project = c
      out.push(d)
    }
  }

  return out.sort((a, b) => b.confidence - a.confidence)
}
