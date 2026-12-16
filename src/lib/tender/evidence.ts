// ─── Tender Compliance: check results → record evidence (TC-1) ───────────────
// Pure. One checked file (its delivery report, IDS result and gate result)
// becomes one evidence entry on every record that was compiled into the
// package. The mapping is by id, never by guessing:
//   ids    → spec name "[<record id>] …" (compile.ts)
//   gate   → check id = record id
//   naming → the report's naming result
// Checking the same file again replaces its earlier entry; a newer revision of
// the same model supersedes it in the status (status.ts) but stays in history.

import type { IdsResult } from '../ids/ids-types'
import type { SubmissionReport } from '../delivery/submission'
import type { GateResult } from '../quality-gate/gate'
import { recordIdFromSpecName } from './compile'
import { deriveStatus } from './status'
import type { Evidence, RequirementRecord, RequirementRegister } from './types'

export interface CheckedFile {
  at: string
  fileName: string
  fileSha256: string
  modelKey?: string
  report?: SubmissionReport | null
  ids?: IdsResult | null
  gate?: GateResult | null
}

function idsEvidence(r: RequirementRecord, ids: IdsResult | null | undefined): Pick<Evidence, 'passed' | 'detail' | 'failing'> {
  if (!ids) return { passed: null, detail: 'IDS not run' }
  const spec = ids.specs.find((s) => recordIdFromSpecName(s.name) === r.id)
  if (!spec) return { passed: null, detail: 'Not in the IDS that ran' }
  if (spec.status === 'na') {
    // Nothing of this kind in the file: an optional rule has nothing to check here.
    return spec.skippedReason ? { passed: null, detail: `Skipped (${spec.skippedReason})` } : { passed: true, detail: 'Nothing to check in this file' }
  }
  const failing = [...new Set(spec.failures.map((f) => f.globalId).filter((g): g is string => !!g && /^[0-9A-Za-z_$]{22}$/.test(g)))].slice(0, 500)
  return { passed: spec.status === 'pass', detail: `${spec.passedCount}/${spec.applicableCount}`, ...(failing.length ? { failing } : {}) }
}

function namingEvidence(report: SubmissionReport | null | undefined): Pick<Evidence, 'passed' | 'detail'> {
  const n = report?.naming
  if (!n) return { passed: null, detail: 'Name not checked' }
  return { passed: n.state === 'pass', detail: n.state === 'pass' ? n.stem : `${n.issues.length} issue(s)` }
}

function gateEvidence(r: RequirementRecord, gate: GateResult | null | undefined): Pick<Evidence, 'passed' | 'detail' | 'gateFingerprint'> {
  if (!gate) return { passed: null, detail: 'Gate not run' }
  const c = gate.checks.find((x) => x.id === r.id)
  if (!c) return { passed: null, detail: 'Not in the gate that ran', gateFingerprint: gate.fingerprint }
  const measured = c.actual === null ? '' : ` (${c.actual}${c.expected === null ? '' : ` / ${c.expected}`})`
  const passed = c.outcome === 'pass' ? true : c.outcome === 'fail' ? false : null
  return { passed, detail: `${c.outcome}${measured}`, gateFingerprint: gate.fingerprint }
}

/**
 * The compiled records this file's check actually measured: an IDS spec with
 * the record's id ran, the gate had the record's check, the name was checked.
 * A file checked against some other package leaves the register untouched.
 */
export function measuredBy(file: CheckedFile, compiled: ReadonlyMap<string, 'ids' | 'naming' | 'gate'>): Map<string, 'ids' | 'naming' | 'gate'> {
  const out = new Map<string, 'ids' | 'naming' | 'gate'>()
  for (const [id, kind] of compiled) {
    const hit = kind === 'ids' ? !!file.ids?.specs.some((s) => recordIdFromSpecName(s.name) === id)
      : kind === 'gate' ? !!file.gate?.checks.some((c) => c.id === id)
      : !!file.report?.naming
    if (hit) out.set(id, kind)
  }
  return out
}

/** Adds the evidence of one checked file to every compiled record. Returns a new register. */
export function applyEvidence(reg: RequirementRegister, file: CheckedFile, compiled: ReadonlyMap<string, 'ids' | 'naming' | 'gate'>): RequirementRegister {
  const records = reg.records.map((r) => {
    const target = compiled.get(r.id)
    if (!target || r.origin === 'proposed' || r.method.kind !== target) return r
    const measured = target === 'ids' ? idsEvidence(r, file.ids) : target === 'naming' ? namingEvidence(file.report) : gateEvidence(r, file.gate)
    const e: Evidence = {
      at: file.at, kind: target, fileName: file.fileName, fileSha256: file.fileSha256,
      ...(file.modelKey ? { modelKey: file.modelKey } : {}),
      ...measured,
    }
    // Same bytes checked again: the new entry replaces the old one.
    const evidence = [...r.evidence.filter((x) => !(x.kind === target && x.fileSha256 === file.fileSha256)), e]
    const next = { ...r, evidence }
    return { ...next, status: deriveStatus(next) }
  })
  return { ...reg, records, updatedAt: file.at > reg.updatedAt ? file.at : reg.updatedAt }
}
