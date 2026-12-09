import type { EditDiff, ValidationIssue } from '../../types'
import type { FixerBatch } from './verify-loop'

/** A diff command produced by a fixer (applied at export by the export worker). */
export type DiffCommand = EditDiff

/** How much a fix may be trusted to run without the user looking at it. */
export type FixSafety = 'safe' | 'confirm' | 'manual' | 'report'

/** 'auto' = one click, no input; 'name-edit' = the user types the new value. */
export type FixKind = 'auto' | 'name-edit'

export interface FixContext {
  /** New value typed by the user (name-edit fixers). */
  newValue?: string
  /** GUID generator; injected so plan() stays pure and testable. */
  generateGuid?: () => string
}

export interface Fixer {
  ruleId: string
  safety: FixSafety
  kind: FixKind
  /** Field a name-edit fixer writes. */
  field?: 'Name' | 'LongName'
  /** Pure: returns the diffs that fix the issue, or [] if it cannot. */
  plan: (issue: ValidationIssue, ctx: FixContext) => DiffCommand[]
  explainKey?: string
}

// ── Confirm fixers (F4, D-444) ────────────────────────────────────────────────
// Model-level fixes the user reviews before anything is written: georeference
// and units, proxy -> class, computed quantities. Each one reads a small JSON
// "probe" computed in the validation worker (src/workers/probes), shows a
// preview, and plans diffs that go through the verified loop (F3).

export type ConfirmKind = 'geo' | 'proxy' | 'qto'

export interface ConfirmContext {
  /** GUID generator; injected so planConfirmed() stays pure and testable. */
  generateGuid: () => string
  /** The issues of this fixer's rules on the model being fixed. */
  issues: readonly ValidationIssue[]
}

export interface ConfirmFixer<P = unknown, S = unknown> {
  kind: ConfirmKind
  /** Rules whose issues offer "Review and fix". */
  ruleIds: readonly string[]
  /**
   * Metadata only: a candidate for the paid tier once billing opens (Jan 2027,
   * D-437). Nothing is gated on it yet.
   */
  paidCandidate: boolean
  /** How many elements a free run would cover once gating exists (metadata only). */
  freeLimit?: number
  /** Element ids the probe should read; undefined lets the probe decide (model-level). */
  probeIds?: (issues: readonly ValidationIssue[]) => number[] | undefined
  /** Pure: the diffs for what the user selected in the preview, one batch per rule. */
  planConfirmed: (probe: P, selection: S, ctx: ConfirmContext) => FixerBatch[]
}

/** What a preview component receives from ConfirmFixDialog. */
export interface ConfirmPreviewProps<P = unknown, S = unknown> {
  probe: P
  issues: readonly ValidationIssue[]
  selection: S | null
  /** null = nothing to apply (Apply stays disabled). */
  onSelectionChange: (selection: S | null) => void
}
