// ─── Check one delivery ──────────────────────────────────────────────────────
// The same engines as the viewer and delivery control, on a file that never
// enters the 3D scene: the validator in its own worker, then the IDS when the
// project has one. Runs in the browser; the file is not sent anywhere.

import { VALIDATION_PROFILES, DEFAULT_RULES } from '../../../types'
import { validateBytes } from '../../fix/validate-bytes'
import { runIds } from '../../ids/ids-runner'
import { sha256Hex } from '../../certify/canonical'
import { withRetry } from '../../delivery/run-check'
import { checkKey, fromSpecs, storable, type CheckedFile, type ProjectCheck, type StoredIssue } from './model'

export type Phase = 'read' | 'rules' | 'ids'

/** Not an IFC at all: said before an engine spends a minute on it. */
export class NotIfcError extends Error {}

export interface CheckResult { file: CheckedFile; issues: StoredIssue[]; requirements?: StoredIssue[] }

export async function hashFile(file: File): Promise<{ bytes: Uint8Array; sha256: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  // STEP files open with ISO-10303-21; a byte-order mark or blank lines may come first.
  if (!new TextDecoder('latin1').decode(bytes.subarray(0, 512)).includes('ISO-10303-21')) throw new NotIfcError(file.name)
  return { bytes, sha256: await sha256Hex(bytes) }
}

export async function checkFile(
  file: { name: string; bytes: Uint8Array; sha256: string },
  check: ProjectCheck,
  opts: { signal?: AbortSignal; onPhase?: (p: Phase, pct: number) => void } = {},
): Promise<CheckResult> {
  const { signal, onPhase } = opts
  const rules = check.kind === 'profile' ? (VALIDATION_PROFILES.find((p) => p.id === check.id)?.rules ?? DEFAULT_RULES) : DEFAULT_RULES
  onPhase?.('rules', 0)
  const v = await withRetry(signal, () => validateBytes(file.bytes, { modelId: `project-${file.sha256.slice(0, 12)}`, rules, signal, onProgress: (n) => onPhase?.('rules', n) }))
  const out: CheckedFile = {
    fileName: file.name, size: file.bytes.byteLength, sha256: file.sha256,
    score: Math.round(v.qualityScore ?? 0), total: v.stats.total, errors: v.stats.errors, warnings: v.stats.warnings, byRule: v.stats.byRule,
    checkKey: checkKey(check),
  }
  // A rule that failed leaves no problems behind, the same as one that found none: said apart, or the next version reads "fixed".
  const { coverage, clashCapped } = v.metadata ?? {}
  const notRun = (coverage?.entries ?? []).filter((e) => e.status !== 'ok').map((e) => e.ruleId)
  if (clashCapped && !notRun.includes('RULE_CLASH_MEP_STRUCTURAL')) notRun.push('RULE_CLASH_MEP_STRUCTURAL')
  if (notRun.length) out.notRun = notRun
  let requirements: StoredIssue[] | undefined
  if (check.kind === 'ids') {
    onPhase?.('ids', 0)
    const { result } = await withRetry(signal, () => runIds(check.xml, file.bytes, { signal, onProgress: (n) => onPhase?.('ids', n) }))
    const failed = result.specs.filter((s) => s.status === 'fail').slice(0, 50)
    // The names come with the whole IFC schema: loaded here, not with the screens.
    const { ifcClassNameFromUpper } = await import('../../ifc-type-names')
    requirements = fromSpecs(failed, ifcClassNameFromUpper)
    out.ids = {
      passed: result.passedSpecs, failed: result.failedSpecs, total: result.totalSpecs,
      failing: failed.map((s) => ({ name: s.name, failed: s.failedCount })),
    }
  }
  return { file: out, issues: storable(v.issues), ...(requirements?.length ? { requirements } : {}) }
}
