// ─── Tender Compliance: data model (TC-1) ─────────────────────────────────────
// A register of requirement records. Each record points back to where it was
// written (document, page, clause, quote) and forward to the evidence that it
// is met. Plain JSON: structured-clone safe, kept in the browser, shared as a
// .register.json file. Design: docs/product/TENDER_COMPLIANCE.md, D-39.

import type { EirRule } from '../eir/eir-types'
import type { GateCheck } from '../quality-gate/gate'

export const REGISTER_FORMAT = 'ifc-requirement-register'
export const REGISTER_VERSION = 1

export type RequirementCategory = 'model_data' | 'naming' | 'quality' | 'coordination' | 'delivery' | 'document' | 'other'

export type RequirementStatus = 'open' | 'in_progress' | 'met' | 'not_met' | 'waived' | 'not_applicable'

/** How a requirement is verified. The first three compile into the delivery package. */
export type VerificationMethod =
  | { kind: 'ids'; rule: EirRule }
  | { kind: 'naming' }
  | { kind: 'gate'; check: GateCheck }
  | { kind: 'manual' }
  | { kind: 'document' }

export type MethodKind = VerificationMethod['kind']

export interface SourceDoc {
  id: string
  name: string
  /** Pins the exact document revision when the file was opened here. */
  sha256?: string
  revision?: string
}

export interface Evidence {
  at: string
  kind: 'ids' | 'naming' | 'gate' | 'signoff'
  fileName?: string
  fileSha256?: string
  /** Same model across revisions (quality-gate/history modelKey). Newer revisions supersede older ones. */
  modelKey?: string
  gateFingerprint?: string
  /** null = could not be measured (missing evidence, waived gate check). */
  passed: boolean | null
  detail?: string
  by?: string
  /** IFC GlobalIds of the elements that failed (IDS evidence), for BCF. Capped at 500. */
  failing?: string[]
}

/** A person's decision that overrides the evidence: only waive or not applicable, always with a reason. */
export interface StatusOverride {
  status: 'waived' | 'not_applicable'
  reason: string
  by?: string
  at: string
}

export interface RequirementRecord {
  id: string
  /** Clause as written in the source: "4.3.2". */
  ref?: string
  source?: { doc: string; page?: number; quote?: string }
  text: string
  category: RequirementCategory
  method: VerificationMethod
  owner?: string
  due?: string
  /** Derived from evidence + override (see status.ts); stored for export and display. */
  status: RequirementStatus
  override?: StatusOverride
  evidence: Evidence[]
  /** `proposed` = suggested (PDF extraction, AI), not accepted by a person: never counts, never compiles. */
  origin: 'manual' | 'imported' | 'proposed'
}

export interface RequirementRegister {
  format: typeof REGISTER_FORMAT
  version: typeof REGISTER_VERSION
  id: string
  title: string
  sources: SourceDoc[]
  records: RequirementRecord[]
  updatedAt: string
}
