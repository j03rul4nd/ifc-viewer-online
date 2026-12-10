// ─── Verified fix loop ────────────────────────────────────────────────────────
// Apply a set of fixer diffs, re-validate the patched bytes, and keep only the
// fixers that did not make the file worse. Everything heavy runs in workers:
// the export worker writes the file (web-ifc WriteLine + SaveModel) and the
// validator worker checks it. The main thread only compares issue lists.
//
// Regression guard: a fixer whose touched elements pick up new issues, or a
// run whose score drops with no fixer to blame, is rolled back and the export
// is re-run once without it. The rejected fixers are reported, never retried.
//
// Memory: steps are strictly serial (one worker, one web-ifc heap alive at a
// time; each worker is terminated when its step ends). Each export copies the
// model buffer once into its worker and transfers the result back.
//  - 'full' (desktop): the check gets a copy of the patched bytes, so the
//    original + patched + check copy coexist; a rollback costs one more
//    export + check, run after the first ones are released.
//  - 'lean' (phones, iPad, <= 4 GB): the patched bytes are TRANSFERRED to the
//    check (no copy), no rollback re-run (a regressing fixer is reported as
//    'review'), and no bytes are kept: the caller re-exports on Download.
//    One extra copy of the JS bytes at a time.
// Pending edits (baseDiffs) are written into every export; "before" is then
// measured on original + pending edits, so only fixer diffs are judged.
//  - 'blocked': too big for this device; the caller shows why.
// The real peak is inside the worker: web-ifc holds the parsed model at roughly
// 3-4x the file size (plus the input copy), so a 80 MB file can reach ~400 MB
// in one worker. Copy-avoidance only trims the edges; the size gate
// (verifyLoopGate) is what protects phones.

import type { EditDiff, RulesConfig, ValidationIssue, ValidationResult } from '../../types'
import { calculateQualityScore } from '../quality-score'
import { APP_VERSION } from '../app-version'
import { exportAsIfcDetailed, generateIfcGuid } from '../diffStore'
import type { AutoFixAudit } from '../../workers/export-apply'
import { HEADER_RULES } from '../fix/score-delta'
import { HEAVY_CONVERT_BYTES, isMemoryConstrained } from '../loading/device-profile'
import { getFixer, selectAutoFixable } from './registry'
import { BROWSER_AUTOFIX_LIMIT_MB } from './run'
import type { FixContext } from './types'

export type VerifyLoopMode = 'full' | 'lean' | 'blocked'
export interface VerifyLoopGate { mode: VerifyLoopMode; reason?: 'too_large' | 'device_too_large' }

/**
 * How the loop may run for a model of `sizeBytes` on this device. Pure given
 * `constrained` (isMemoryConstrained: iOS/iPadOS, any mobile, <= 4 GB).
 */
export function verifyLoopGate(sizeBytes: number, constrained: boolean = isMemoryConstrained()): VerifyLoopGate {
  if (sizeBytes > BROWSER_AUTOFIX_LIMIT_MB * 1024 * 1024) return { mode: 'blocked', reason: 'too_large' }
  if (constrained && sizeBytes >= HEAVY_CONVERT_BYTES) return { mode: 'blocked', reason: 'device_too_large' }
  return { mode: constrained ? 'lean' : 'full' }
}

/** The diffs one fixer produced for one run. */
export interface FixerBatch { ruleId: string; diffs: EditDiff[] }

export interface ScoreSnapshot { score: number; issueCountsByRule: Record<string, number> }

export interface PerFixerOutcome {
  ruleId: string
  /** Issues of this fixer's rule gone in the final file. */
  resolved: number
  /** New issues on elements this fixer touched (measured on the first run). */
  introduced: number
  /**
   * Issues that appeared on elements this fixer reclassified from a proxy,
   * from rules that never checked proxies (missing type, material, psets...).
   * The facts were already true; only the check is new. Not a regression.
   */
  exposed?: number
  /** 'review': regressed on a lean (mobile) run, kept but flagged for the user. */
  status: 'accepted' | 'rejected' | 'review'
}

export interface VerifyLoopResult {
  /**
   * The bytes to download (pending edits + kept fixes + audit). Null in lean
   * mode: call `rebuild` on Download instead of keeping a copy alive.
   */
  patchedBuffer: Uint8Array | null
  /** Everything the downloaded file is written from. */
  finalDiffs: EditDiff[]
  finalAudit?: AutoFixAudit
  before: ScoreSnapshot
  after: ScoreSnapshot
  resolved: string[]
  introduced: string[]
  perFixer: PerFixerOutcome[]
  /** Rule ids whose fixes were rolled back. */
  rejected: string[]
  /** Rule ids that regressed on a lean run and were kept for the user to review. */
  review: string[]
  mode: Exclude<VerifyLoopMode, 'blocked'>
  /** Diffs web-ifc refused in the final export. */
  skippedDiffs: number
  /** Validation result of the final file. */
  afterResult: ValidationResult
}

export interface VerifyLoopOptions {
  modelId?: string
  rules?: RulesConfig
  /** The original file's result; validated here when omitted. */
  before?: ValidationResult
  /** Write the IFCVO_AutoFix pset into the file (default true). */
  audit?: boolean
  /** The user's earlier pending edits: written into every export, never judged. */
  baseDiffs?: readonly EditDiff[]
  /** Defaults to verifyLoopGate(size).mode; 'blocked' throws. */
  mode?: VerifyLoopMode
}

export interface VerifyLoopDeps {
  exportFn?: (buffer: ArrayBuffer, diffs: EditDiff[], audit: AutoFixAudit | undefined) => Promise<{ bytes: Uint8Array; skippedDiffs: number }>
  validateFn?: (bytes: Uint8Array, opts: { transfer: boolean }) => Promise<ValidationResult>
  now?: () => Date
  generateGuid?: () => string
}

/** Stable across a fix: expressIds survive web-ifc's save, GUIDs do not. */
export function verifyIssueKey(i: Pick<ValidationIssue, 'ruleId' | 'expressId' | 'propertyId' | 'psetId'>): string {
  return `${i.ruleId}::e${i.expressId}::${i.propertyId ?? i.psetId ?? ''}`
}

/**
 * The displayed issues minus those the verified loop measured as resolved
 * (`resolvedKeys` from VerifyLoopResult.resolved) on `modelId`, so the list
 * matches the "after" score without re-running validation.
 */
export function withoutVerifiedResolved<T extends ValidationIssue>(
  issues: T[],
  fixed: { modelId: string; resolvedKeys: readonly string[] } | null,
): T[] {
  if (!fixed || fixed.resolvedKeys.length === 0) return issues
  const keys = new Set(fixed.resolvedKeys)
  return issues.filter((i) => !((i.modelId === undefined || i.modelId === fixed.modelId) && keys.has(verifyIssueKey(i))))
}

/** Headline counts over the shown issues; the run's own stats when nothing was hidden. */
export function statsForShownIssues<S extends { total: number; errors: number; warnings: number; info: number }>(
  runStats: S,
  runIssueCount: number,
  shown: readonly ValidationIssue[],
): S {
  if (shown.length === runIssueCount) return runStats
  let errors = 0, warnings = 0, info = 0
  for (const i of shown) {
    if (i.severity === 'error') errors++
    else if (i.severity === 'warning') warnings++
    else info++
  }
  return { ...runStats, total: shown.length, errors, warnings, info }
}

export function snapshotOf(issues: readonly ValidationIssue[]): ScoreSnapshot {
  const issueCountsByRule: Record<string, number> = {}
  for (const i of issues) issueCountsByRule[i.ruleId] = (issueCountsByRule[i.ruleId] ?? 0) + 1
  return { score: calculateQualityScore({ issues: issues as ValidationIssue[] }), issueCountsByRule }
}

/** Every line a diff writes or points at. */
export function touchedIds(d: EditDiff): number[] {
  switch (d.type) {
    case 'SET_PROPERTY':           return [d.expressId, d.propExpressId]
    case 'REPARENT':               return [d.expressId, d.newParentExpressId]
    case 'DELETE':                 return [d.expressId, ...d.relIds]
    case 'SET_PLACEMENT_LOCATION': return [d.axisPlacementId]
    case 'SET_MAP_CONVERSION':     return [d.contextId, d.siteId]
    case 'RECLASSIFY':             return d.typeId === undefined ? [d.expressId] : [d.expressId, d.typeId]
    case 'SET_LENGTH_UNIT':        return d.oldUnitId === null ? [d.unitAssignmentId] : [d.unitAssignmentId, d.oldUnitId]
    default:                       return [d.expressId]
  }
}

/** Group the batch-safe auto fixes for these issues by fixer rule. */
export function planFixerBatches(issues: readonly ValidationIssue[], ctx: FixContext = {}): FixerBatch[] {
  const byRule = new Map<string, EditDiff[]>()
  for (const i of selectAutoFixable(issues)) {
    const diffs = getFixer(i.ruleId)!.plan(i, ctx)
    if (diffs.length === 0) continue
    const list = byRule.get(i.ruleId) ?? []
    list.push(...diffs)
    byRule.set(i.ruleId, list)
  }
  return [...byRule].map(([ruleId, diffs]) => ({ ruleId, diffs }))
}

/**
 * Rules that already evaluate IfcBuildingElementProxy (validator.worker.ts:
 * CONTAINMENT_ELEMENT_TYPES and the GUID scan). A new issue from one of these
 * on a reclassified element is a real regression; any other rule simply did
 * not look at the element while it was a proxy.
 */
export const RULES_CHECKING_PROXIES: ReadonlySet<string> = new Set([
  'RULE_DUPLICATE_GUID', 'RULE_INVALID_GUID_FORMAT', 'RULE_ORPHAN_ELEMENT', 'RULE_WRONG_CONTAINER', 'RULE_PROXY_OVERUSE',
])

/** Ids a batch turned from a proxy into a typed class. */
const reclassifiedIds = (b: FixerBatch): Set<number> =>
  new Set(b.diffs.flatMap((d) => (d.type === 'RECLASSIFY' ? [d.expressId] : [])))

const nonHeader = (issues: readonly ValidationIssue[]): ValidationIssue[] => issues.filter((i) => !HEADER_RULES.has(i.ruleId))

const keyed = (issues: readonly ValidationIssue[]): Map<string, ValidationIssue> =>
  new Map(issues.map((i) => [verifyIssueKey(i), i]))

function compare(before: readonly ValidationIssue[], after: readonly ValidationIssue[]): { resolved: ValidationIssue[]; introduced: ValidationIssue[] } {
  const b = keyed(before), a = keyed(after)
  return {
    resolved: [...b].filter(([k]) => !a.has(k)).map(([, i]) => i),
    introduced: [...a].filter(([k]) => !b.has(k)).map(([, i]) => i),
  }
}

function defaultDeps(opts: VerifyLoopOptions): Required<VerifyLoopDeps> {
  return {
    exportFn: (buffer, diffs, audit) => exportAsIfcDetailed(buffer, diffs, { stampHeader: true, ...(audit ? { audit } : {}) }),
    validateFn: async (bytes, { transfer }) => {
      const { validateBytes } = await import('../fix/validate-bytes')
      return validateBytes(bytes, { modelId: opts.modelId ?? 'fixed', transfer, ...(opts.rules ? { rules: opts.rules } : {}) })
    },
    now: () => new Date(),
    generateGuid: generateIfcGuid,
  }
}

/**
 * Apply `batches`, re-validate, roll back regressing fixers once, and report.
 * `modelBuffer` is not modified or transferred (each export works on a copy).
 */
export async function applyAndRevalidate(
  modelBuffer: ArrayBuffer,
  batches: readonly FixerBatch[],
  options: VerifyLoopOptions = {},
  deps: VerifyLoopDeps = {},
): Promise<VerifyLoopResult> {
  const mode = options.mode ?? verifyLoopGate(modelBuffer.byteLength).mode
  if (mode === 'blocked') throw new Error('This model is too large to fix and re-check on this device.')
  const lean = mode === 'lean'
  const d = { ...defaultDeps(options), ...deps }
  const base = options.baseDiffs ?? []
  // "Before" is the file as the user has it: original + pending edits. With
  // pending edits that means one export + check of them alone; without, a
  // given result is reused (or the original is checked from a copy).
  const beforeResult = base.length > 0
    ? await d.validateFn((await d.exportFn(modelBuffer, [...base], undefined)).bytes, { transfer: true })
    : options.before ?? await d.validateFn(new Uint8Array(modelBuffer), { transfer: false })
  const beforeIssues = beforeResult.issues
  const withAudit = options.audit !== false
  const appliedAt = d.now().toISOString()

  const run = async (accepted: readonly FixerBatch[]) => {
    const diffs = accepted.flatMap((b) => b.diffs)
    const audit: AutoFixAudit | undefined = withAudit ? {
      appliedAt,
      fixCount: diffs.length,
      rulesFixed: accepted.map((b) => b.ruleId),
      toolVersion: `IFC Viewer Online ${APP_VERSION}`,
      psetGuid: d.generateGuid(),
      relGuid: d.generateGuid(),
    } : undefined
    const exported = await d.exportFn(modelBuffer, [...base, ...diffs], audit)
    // Lean: the bytes move to the check (detached here) and are rewritten later.
    const result = await d.validateFn(exported.bytes, { transfer: lean })
    return { exported, result, diffs: [...base, ...diffs], audit }
  }

  const active = batches.filter((b) => b.diffs.length > 0)
  let { exported, result, diffs: lastDiffs, audit: lastAudit } = await run(active)

  // ── Regression guard ──
  const first = compare(nonHeader(beforeIssues), nonHeader(result.issues))
  const touchedBy = new Map(active.map((b) => [b.ruleId, new Set(b.diffs.flatMap(touchedIds))]))
  const reclassifiedBy = new Map(active.map((b) => [b.ruleId, reclassifiedIds(b)]))
  const introducedBy = new Map<string, number>()
  const exposedBy = new Map<string, number>()
  const exposedKeys = new Set<string>()
  let unattributed = 0
  for (const issue of first.introduced) {
    if (!RULES_CHECKING_PROXIES.has(issue.ruleId)) {
      const owner = [...reclassifiedBy].find(([, ids]) => ids.has(issue.expressId))
      if (owner) {
        exposedBy.set(owner[0], (exposedBy.get(owner[0]) ?? 0) + 1)
        exposedKeys.add(verifyIssueKey(issue))
        continue
      }
    }
    let hit = false
    for (const [ruleId, ids] of touchedBy) {
      if (ids.has(issue.expressId)) { introducedBy.set(ruleId, (introducedBy.get(ruleId) ?? 0) + 1); hit = true }
    }
    if (!hit) unattributed++
  }
  // Exposed issues are left out of the score comparison as well.
  const judged = nonHeader(result.issues).filter((i) => !exposedKeys.has(verifyIssueKey(i)))
  const scoreDropped = calculateQualityScore({ issues: judged })
    < calculateQualityScore({ issues: nonHeader(beforeIssues) })

  const suspects = new Set<string>(introducedBy.keys())
  // Worse with nobody to blame: trust none of it.
  if ((unattributed > 0 || scoreDropped) && suspects.size === 0) for (const b of active) suspects.add(b.ruleId)
  // Lean: no second export + check (that would double the peak); flag instead.
  const rejected = lean ? new Set<string>() : suspects
  const review = lean ? suspects : new Set<string>()

  let afterResult = result
  let patchedBuffer: Uint8Array | null = exported.bytes
  let finalDiffs = lastDiffs
  let finalAudit = lastAudit
  let skippedDiffs = exported.skippedDiffs
  if (rejected.size > 0) {
    const kept = active.filter((b) => !rejected.has(b.ruleId))
    if (kept.length === 0) {
      finalDiffs = [...base]
      finalAudit = undefined
      afterResult = beforeResult
      const plain = base.length > 0 ? await d.exportFn(modelBuffer, finalDiffs, undefined) : null
      patchedBuffer = plain ? plain.bytes : new Uint8Array(modelBuffer)
      skippedDiffs = plain?.skippedDiffs ?? 0
    } else {
      ;({ exported, result, diffs: finalDiffs, audit: finalAudit } = await run(kept))
      patchedBuffer = exported.bytes
      afterResult = result
      skippedDiffs = exported.skippedDiffs
    }
  } else if (lean) {
    // The checked bytes went to the check worker. Not rewritten here: a phone
    // keeps only the numbers and writes the file again on Download.
    patchedBuffer = null
    if (review.size > 0) {
      // Fixers to review stay out of the downloaded file and the editor; the
      // user applies them one by one. The measured "after" still includes them
      // (no second check on a phone), which the card's review count signals.
      const kept = active.filter((b) => !review.has(b.ruleId))
      const keptDiffs = kept.flatMap((b) => b.diffs)
      finalDiffs = [...base, ...keptDiffs]
      finalAudit = lastAudit && keptDiffs.length > 0
        ? { ...lastAudit, fixCount: keptDiffs.length, rulesFixed: kept.map((b) => b.ruleId) }
        : undefined
    }
  }

  const final = compare(beforeIssues, afterResult.issues)
  const resolvedByRule = new Map<string, number>()
  for (const i of final.resolved) resolvedByRule.set(i.ruleId, (resolvedByRule.get(i.ruleId) ?? 0) + 1)

  return {
    patchedBuffer,
    finalDiffs,
    ...(finalAudit ? { finalAudit } : {}),
    before: snapshotOf(beforeIssues),
    after: snapshotOf(afterResult.issues),
    resolved: final.resolved.map(verifyIssueKey),
    introduced: final.introduced.map(verifyIssueKey),
    perFixer: active.map((b) => ({
      ruleId: b.ruleId,
      resolved: rejected.has(b.ruleId) ? 0 : resolvedByRule.get(b.ruleId) ?? 0,
      introduced: introducedBy.get(b.ruleId) ?? 0,
      ...(exposedBy.has(b.ruleId) ? { exposed: exposedBy.get(b.ruleId)! } : {}),
      status: rejected.has(b.ruleId) ? 'rejected' : review.has(b.ruleId) ? 'review' : 'accepted',
    })),
    rejected: [...rejected],
    review: [...review],
    mode,
    skippedDiffs,
    afterResult,
  }
}

/** True when every fixer was rolled back: the "fixed" file equals the input. */
export function nothingKept(result: Pick<VerifyLoopResult, 'perFixer'>): boolean {
  return result.perFixer.length > 0 && result.perFixer.every((p) => p.status === 'rejected')
}
