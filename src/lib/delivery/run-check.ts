// ─── Delivery control: check one IFC file against a package ──────────────────
// Headless: the file never enters the 3D scene or the validation store. Uses
// the isolated validator (lib/fix/validate-bytes, its own worker) and the IDS
// worker (lib/ids/ids-runner), then hands everything to buildSubmissionReport.
// Callers queue files one at a time — two WASM heaps at once is how a phone
// tab dies.

import { DEFAULT_RULES, VALIDATION_PROFILES, type RulesConfig, type ValidationIssue, type ValidationResult } from '../../types'
import { validateBytes } from '../fix/validate-bytes'
import { runIds } from '../ids/ids-runner'
import type { IdsResult } from '../ids/ids-types'
import { checkNaming } from '../requirements/iso-naming'
import type { RequirementsPayload } from '../requirements/requirements-link'
import { sha256Hex } from '../certify/canonical'
import { APP_VERSION } from '../app-version'
import { buildSubmissionReport, type SubmissionReport } from './submission'

/** The report plus what stays in memory for BCF (element issues are never in the report). */
export interface CheckOutput {
  report: SubmissionReport
  issues: ValidationIssue[]
  ids: IdsResult | null
}

export type CheckPhase = 'hash' | 'rules' | 'ids' | 'report'

export interface RunCheckOptions {
  signal?: AbortSignal
  onPhase?: (phase: CheckPhase, pct: number) => void
}

export function rulesForPackage(payload: RequirementsPayload): RulesConfig {
  const profile = payload.p ? VALIDATION_PROFILES.find((p) => p.id === payload.p) : undefined
  return profile ? profile.rules : DEFAULT_RULES
}

export async function runSubmissionCheck(
  file: { name: string; bytes: Uint8Array },
  payload: RequirementsPayload,
  pkgId: string,
  opts: RunCheckOptions = {},
): Promise<CheckOutput> {
  const { signal, onPhase } = opts
  onPhase?.('hash', 0)
  const fileSha256 = await sha256Hex(file.bytes)

  let validation: ValidationResult | null = null
  let validationError = false
  // The validator runs whenever there is a minimum score, and also without
  // one, because its failing rules are the fix list the supplier needs.
  onPhase?.('rules', 0)
  try {
    validation = await validateBytes(file.bytes, {
      modelId: `delivery-${fileSha256.slice(0, 12)}`,
      rules: rulesForPackage(payload),
      signal,
      onProgress: (pct) => onPhase?.('rules', pct),
    })
  } catch (err) {
    if (signal?.aborted) throw err
    validationError = true
  }

  let ids: IdsResult | null = null
  let idsError = false
  if (typeof payload.x === 'string') {
    onPhase?.('ids', 0)
    try {
      ids = (await runIds(payload.x, file.bytes, { signal, onProgress: (pct) => onPhase?.('ids', pct) })).result
    } catch (err) {
      if (signal?.aborted) throw err
      idsError = true
    }
  }

  onPhase?.('report', 100)
  const report = await buildSubmissionReport({
    fileName: file.name,
    fileSha256,
    fileSize: file.bytes.byteLength,
    payload,
    packageId: pkgId,
    validation,
    validationError: validationError && typeof payload.s === 'number',
    ids,
    idsError,
    naming: payload.n ? checkNaming(payload.n, file.name) : null,
    checkedAt: new Date().toISOString(),
    app: `IFC Viewer Online ${APP_VERSION}`,
  })
  return { report, issues: validation?.issues ?? [], ids }
}
