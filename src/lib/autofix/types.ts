import type { EditDiff, ValidationIssue } from '../../types'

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
