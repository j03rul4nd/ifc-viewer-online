// ─── Check one delivery ──────────────────────────────────────────────────────
// The same engines as the viewer and delivery control, on a file that never
// enters the 3D scene: the validator in its own worker, then the IDS when the
// project has one. Runs in the browser; the file is not sent anywhere.

import { VALIDATION_PROFILES, DEFAULT_RULES, type RulesConfig } from '../../../types'
import { validateBytes } from '../../fix/validate-bytes'
import { listedFailures } from '../../ids/ids-failures'
import { runIds } from '../../ids/ids-runner'
import type { IdsSpecification } from '../../ids/ids-types'
import { translateXsdPattern } from '../../ids/ids-value'
import { sha256Hex } from '../../certify/canonical'
import { withRetry } from '../../delivery/run-check'
import { checkKey, fromSpecs, storable, type CheckedFile, type ProjectCheck, type StoredIssue } from './model'

export type Phase = 'read' | 'rules' | 'ids'

/** Not an IFC at all: said before an engine spends a minute on it. */
export class NotIfcError extends Error {}

export interface CheckResult {
  file: CheckedFile; issues: StoredIssue[]; requirements?: StoredIssue[]
  /** What was asked and could not be looked at, besides `file.notRun`: lines of the file nobody could read, and requirements that are for another kind of IFC or ask in a way that is not understood. */
  blind?: { lines: number; asks: string[] }
}

/** The rules a check runs. Of a profile that is not there any more, the usual ones. */
export const rulesOf = (c: ProjectCheck): RulesConfig => (c.kind === 'profile' ? (VALIDATION_PROFILES.find((p) => p.id === c.id)?.rules ?? DEFAULT_RULES) : DEFAULT_RULES)

const isPattern = (p: string): boolean => { const t = translateXsdPattern(p); try { return t !== null && !!new RegExp(`^(?:${t})$`) } catch { return false } }
/** It asks with a pattern the check cannot follow: which elements it is about, or what it wants of them, is then not known. */
function isBeyond(s: IdsSpecification): boolean {
  let odd = false
  JSON.stringify(s, (k, v: unknown) => { if (k === 'pattern' && typeof v === 'string' && !isPattern(v)) odd = true; return v })
  return odd
}

export async function hashFile(file: File): Promise<{ bytes: Uint8Array; sha256: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  // STEP files open with ISO-10303-21; a byte-order mark or blank lines may come first.
  if (!new TextDecoder('latin1').decode(bytes.subarray(0, 512)).includes('ISO-10303-21')) throw new NotIfcError(file.name)
  return { bytes, sha256: await sha256Hex(bytes) }
}

export async function checkFile(
  file: { name: string; bytes: Uint8Array; sha256: string },
  check: ProjectCheck,
  opts: { signal?: AbortSignal; onPhase?: (p: Phase, pct: number) => void; /** The ones that were asked for then, when they come in a link (../round-send/rules-open): not the ones of today. */ rules?: RulesConfig } = {},
): Promise<CheckResult> {
  const { signal, onPhase, rules = rulesOf(check) } = opts
  onPhase?.('rules', 0)
  const v = await withRetry(signal, () => validateBytes(file.bytes, { modelId: `project-${file.sha256.slice(0, 12)}`, rules, signal, onProgress: (n) => onPhase?.('rules', n) }))
  const out: CheckedFile = {
    fileName: file.name, size: file.bytes.byteLength, sha256: file.sha256,
    score: Math.round(v.qualityScore ?? 0), total: v.stats.total, errors: v.stats.errors, warnings: v.stats.warnings, byRule: v.stats.byRule,
    checkKey: checkKey(check), ...(check.kind === 'ids' ? { rules: check.name } : {}),
  }
  // A rule that failed leaves no problems behind, the same as one that found none: said apart, or the next version reads "fixed".
  const { coverage, clashCapped, cutRules } = v.metadata ?? {}
  const notRun = (coverage?.entries ?? []).filter((e) => e.status !== 'ok').map((e) => e.ruleId)
  if (clashCapped && !notRun.includes('RULE_CLASH_MEP_STRUCTURAL')) notRun.push('RULE_CLASH_MEP_STRUCTURAL')
  // One that read only part of the elements did not run to the end either.
  for (const [r, c] of Object.entries(cutRules ?? {})) if (c.sampled && !notRun.includes(r)) notRun.push(r)
  if (notRun.length) out.notRun = notRun
  let requirements: StoredIssue[] | undefined, lines = coverage?.unreadableEntities ?? 0, asks: string[] = []
  if (check.kind === 'ids') {
    onPhase?.('ids', 0)
    const { doc, result } = await withRetry(signal, () => runIds(check.xml, file.bytes, { signal, fullList: true, anyVersion: true, onProgress: (n) => onPhase?.('ids', n) }))
    const failed = result.specs.filter((s) => s.status === 'fail').slice(0, 50)
    // The names come with the whole IFC schema: loaded here, not with the screens.
    const { ifcClassNameFromUpper } = await import('../../ifc-class-names')
    // Every element that fails, not only the first 200 of each rule.
    requirements = fromSpecs(failed.map((s) => ({ name: s.name, failures: [...listedFailures(s)] })), ifcClassNameFromUpper)
    lines = Math.max(lines, result.unreadableEntities ?? 0)
    asks = [...new Set([...doc.specifications.filter(isBeyond), ...result.specs.filter((x) => x.skippedReason || x.unsupported.length)].map((x) => x.name))]
    out.ids = {
      passed: result.passedSpecs, failed: result.failedSpecs, total: result.totalSpecs,
      failing: failed.map((s) => ({ name: s.name, failed: s.failedCount })),
    }
  }
  return { file: out, issues: storable(v.issues), ...(requirements?.length ? { requirements } : {}), ...(lines || asks.length ? { blind: { lines, asks } } : {}) }
}
