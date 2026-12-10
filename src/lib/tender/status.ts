// ─── Tender Compliance: status rules (TC-1) ──────────────────────────────────
// Pure. A record's status comes from its evidence; a person can only override
// with "waived" or "not applicable", and must give a reason (D-39). A record
// verified by a machine (ids / naming / gate) can never be set to "met" by hand.

import type { Evidence, RequirementRecord, RequirementRegister, RequirementStatus, StatusOverride } from './types'

export const MACHINE_METHODS = new Set(['ids', 'naming', 'gate'])

export function isMachineVerified(r: Pick<RequirementRecord, 'method'>): boolean {
  return MACHINE_METHODS.has(r.method.kind)
}

/**
 * The evidence that counts now: for each model (modelKey, else file name), the
 * newest entry. A newer revision of a model supersedes what an older one proved.
 * Sign-offs count as one "model" of their own: the newest decides.
 */
export function currentEvidence(evidence: readonly Evidence[], machine: boolean): Evidence[] {
  const latest = new Map<string, Evidence>()
  for (const e of evidence) {
    if (machine && e.kind === 'signoff') continue
    if (!machine && e.kind !== 'signoff') continue
    const key = e.kind === 'signoff' ? 'signoff' : (e.modelKey ?? e.fileName ?? e.fileSha256 ?? '?')
    const prev = latest.get(key)
    if (!prev || e.at >= prev.at) latest.set(key, e)
  }
  return [...latest.values()]
}

/** Status from evidence alone (no override). */
export function evidenceStatus(r: Pick<RequirementRecord, 'method' | 'evidence'>): RequirementStatus {
  const cur = currentEvidence(r.evidence, isMachineVerified(r))
  if (cur.length === 0) return 'open'
  if (cur.some((e) => e.passed === false)) return 'not_met'
  if (cur.some((e) => e.passed === null)) return 'in_progress'
  return 'met'
}

export function deriveStatus(r: Pick<RequirementRecord, 'method' | 'evidence' | 'override'>): RequirementStatus {
  return r.override ? r.override.status : evidenceStatus(r)
}

/** Recomputes every stored status. */
export function refreshStatuses(reg: RequirementRegister): RequirementRegister {
  return { ...reg, records: reg.records.map((r) => ({ ...r, status: deriveStatus(r) })) }
}

export type OverrideError = 'reason_required' | 'not_allowed'

/**
 * Sets or clears a person's override. `null` clears it (status goes back to the
 * evidence). Anything but waived / not_applicable is refused.
 */
export function setOverride(r: RequirementRecord, o: Omit<StatusOverride, 'at'> & { at?: string } | null): RequirementRecord | OverrideError {
  if (o === null) {
    const { override: _gone, ...rest } = r
    return { ...rest, status: evidenceStatus(rest) }
  }
  if (o.status !== 'waived' && o.status !== 'not_applicable') return 'not_allowed'
  const reason = o.reason.trim()
  if (!reason) return 'reason_required'
  const override: StatusOverride = { status: o.status, reason: reason.slice(0, 500), at: o.at ?? new Date().toISOString(), ...(o.by ? { by: o.by } : {}) }
  return { ...r, override, status: override.status }
}

/** Sign-off for manual / document records. Refused for machine-verified ones. */
export function signOff(r: RequirementRecord, s: { passed: boolean; by: string; detail?: string; at?: string }): RequirementRecord | OverrideError {
  if (isMachineVerified(r)) return 'not_allowed'
  if (!s.by.trim()) return 'reason_required'
  const e: Evidence = { at: s.at ?? new Date().toISOString(), kind: 'signoff', passed: s.passed, by: s.by.trim().slice(0, 80), ...(s.detail ? { detail: s.detail.slice(0, 500) } : {}) }
  const next = { ...r, evidence: [...r.evidence, e] }
  return { ...next, status: deriveStatus(next) }
}

export interface RegisterTotals {
  total: number
  byStatus: Record<RequirementStatus, number>
  proposed: number
}

/** Totals over accepted records; proposed ones are counted apart, never in the statuses. */
export function registerTotals(reg: RequirementRegister): RegisterTotals {
  const byStatus: Record<RequirementStatus, number> = { open: 0, in_progress: 0, met: 0, not_met: 0, waived: 0, not_applicable: 0 }
  let proposed = 0, total = 0
  for (const r of reg.records) {
    if (r.origin === 'proposed') { proposed++; continue }
    total++
    byStatus[deriveStatus(r)]++
  }
  return { total, byStatus, proposed }
}
