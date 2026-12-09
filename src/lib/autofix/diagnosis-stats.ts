/**
 * Cheap DiagnosisStats for the probable-cause card (T-453 F1 polish).
 *
 * Nothing here walks the model on the main thread. Each stat comes from data
 * that already exists:
 *   - proxyRatio: the percentage the validator already writes into every
 *     RULE_PROXY_OVERUSE message (computed in the worker).
 *   - headerEmpty, encodingIssues: the parsed 64 KB header text.
 * Left out on purpose (no cheap source today; undefined = "unknown" for
 * diagnose): storeyCount, assemblyCount, hasOwnerHistory, lengthUnitScale,
 * mapConversionScale, siteOffsetMatchesMapConversion.
 */
import type { ValidationIssue } from '../../types'
import type { DiagnosisStats } from './diagnose'
import { countEncodingIssues, isHeaderEmpty, type IfcHeader } from './ifc-header'

/**
 * Issues that belong to `modelId`. Issues without a modelId are only kept
 * when a single model is loaded: in a federation they cannot be attributed,
 * so they are ignored rather than counted against every model.
 */
export function issuesForModel(issues: ValidationIssue[], modelId: string | null, modelCount: number): ValidationIssue[] {
  if (!modelId) return modelCount > 1 ? issues.filter((i) => i.modelId !== undefined) : issues
  return issues.filter((i) => i.modelId === modelId || (i.modelId === undefined && modelCount <= 1))
}

/** Proxy share (0..1) from the validator's RULE_PROXY_OVERUSE message, if any. */
export function proxyRatioFromIssues(issues: ValidationIssue[]): number | undefined {
  for (const i of issues) {
    if (i.ruleId !== 'RULE_PROXY_OVERUSE') continue
    const m = /(\d+(?:\.\d+)?)% of model elements/.exec(i.message ?? '')
    if (m) return Math.min(1, Number(m[1]) / 100)
  }
  return undefined
}

export function diagnosisStats(issues: ValidationIssue[], header?: { parsed: IfcHeader; text: string }): DiagnosisStats {
  const stats: DiagnosisStats = {}
  const proxyRatio = proxyRatioFromIssues(issues)
  if (proxyRatio !== undefined) stats.proxyRatio = proxyRatio
  if (header) {
    stats.headerEmpty = isHeaderEmpty(header.parsed)
    stats.encodingIssues = countEncodingIssues(header.text)
  }
  return stats
}
