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
import { loadPolicy } from '../quality-gate/policy-store'
import { saveClashEvidence } from '../quality-gate/clash-scan'

/** The report plus what stays in memory for BCF (element issues are never in the report). */
export interface CheckOutput {
  report: SubmissionReport
  issues: ValidationIssue[]
  ids: IdsResult | null
}

export type CheckPhase = 'hash' | 'rules' | 'ids' | 'clashes' | 'report'

export interface RunCheckOptions {
  signal?: AbortSignal
  onPhase?: (phase: CheckPhase, pct: number) => void
}

/** Retries once after a short pause; an abort is never retried. */
export async function withRetry<T>(signal: AbortSignal | undefined, run: () => Promise<T>, attempts = 2, pauseMs = 800): Promise<T> {
  let last: unknown
  for (let i = 0; i < attempts; i++) {
    if (signal?.aborted) break
    try {
      return await run()
    } catch (err) {
      if (signal?.aborted) throw err
      last = err
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, pauseMs))
    }
  }
  throw last ?? new Error('aborted')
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

  // A worker that fails to start (WASM fetch refused, a flaky connection, a
  // worker killed under memory pressure) gets one fresh retry. If it still
  // fails, the check throws: a row that says "could not check, retry" is
  // honest, a report that says "does not meet" for an unchecked file is not.
  // The validator runs even without a minimum score: its failing rules are the
  // fix list the supplier needs.
  onPhase?.('rules', 0)
  const validation: ValidationResult = await withRetry(signal, () => validateBytes(file.bytes, {
    modelId: `delivery-${fileSha256.slice(0, 12)}`,
    rules: rulesForPackage(payload),
    signal,
    onProgress: (pct) => onPhase?.('rules', pct),
  }))

  let ids: IdsResult | null = null
  if (typeof payload.x === 'string') {
    onPhase?.('ids', 0)
    const xml = payload.x
    ids = (await withRetry(signal, () => runIds(xml, file.bytes, { signal, onProgress: (pct) => onPhase?.('ids', pct) }))).result
  }

  // QG-5: only when the package's gate asks for it (a second WASM heap).
  // A scan that fails leaves no evidence: the gate then says "missing", never "pass".
  const policy = loadPolicy(pkgId)
  if (policy.checks.some((c) => c.kind === 'clash_max')) {
    onPhase?.('clashes', 0)
    try {
      const { scanClashes } = await import('../quality-gate/clash-scan-runner')
      const evidence = await scanClashes(fileSha256, file.bytes, (pct) => onPhase?.('clashes', pct), signal)
      saveClashEvidence(policy.id, evidence)
    } catch (err) {
      if (signal?.aborted) throw err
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
    ids,
    naming: payload.n ? checkNaming(payload.n, file.name) : null,
    checkedAt: new Date().toISOString(),
    app: `IFC Viewer Online ${APP_VERSION}`,
  })
  return { report, issues: validation?.issues ?? [], ids }
}
