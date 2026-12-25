import type { EditorCommand, ValidationIssue } from '../../types'
import { generateIfcGuid } from '../diffStore'
import type { ConfirmFixer, ConfirmKind, DiffCommand, FixContext, Fixer } from './types'
import type { FixerBatch } from './verify-loop'
import { GEO_CONFIRM_FIXERS } from './confirm/geo'
import { PROXY_CONFIRM_FIXERS } from './confirm/proxy-class'
import { QTO_CONFIRM_FIXERS } from './confirm/qto'
import { PROXY_TARGET_LABEL } from './proxy'

const guidFixer = (ruleId: string): Fixer => ({
  ruleId,
  safety: 'safe',
  kind: 'auto',
  plan: (issue, ctx) => {
    if (!issue.globalId) return []
    const newGuid = (ctx.generateGuid ?? generateIfcGuid)()
    return [{ type: 'FIX_GUID', expressId: issue.expressId, oldGuid: issue.globalId, newGuid }]
  },
})

const nameFixer = (ruleId: string, field: 'Name' | 'LongName'): Fixer => ({
  ruleId,
  safety: 'manual',
  kind: 'name-edit',
  field,
  plan: (issue, ctx) => {
    const newValue = ctx.newValue?.trim()
    if (!newValue) return []
    const oldValue = issue.elementName === '(empty)' ? '' : issue.elementName
    return [{ type: 'RENAME', expressId: issue.expressId, field, oldValue, newValue }]
  },
})

/** Orphan → contain it in the storey the validator suggested (placement/elevation). */
const orphanFixer: Fixer = {
  ruleId: 'RULE_ORPHAN_ELEMENT',
  safety: 'confirm',
  kind: 'auto',
  plan: (issue, ctx) => {
    if (issue.suggestedContainerId === undefined) return []
    return [{
      type: 'REPARENT',
      expressId: issue.expressId,
      oldParentExpressId: 0,
      newParentExpressId: issue.suggestedContainerId,
      relation: 'contain',
      newRelGuid: (ctx.generateGuid ?? generateIfcGuid)(),
    }]
  },
}

/** Boolean-as-text → rewrite the property's NominalValue as IfcBoolean. */
const booleanTextFixer: Fixer = {
  ruleId: 'RULE_PSET_BOOLEAN_AS_TEXT',
  safety: 'safe',
  kind: 'auto',
  plan: (issue) => {
    if (issue.propertyId === undefined || issue.parsedBoolean === undefined) return []
    return [{
      type: 'SET_PROPERTY',
      expressId: issue.expressId,
      psetName: issue.psetName ?? '',
      propName: issue.propName ?? '',
      propExpressId: issue.propertyId,
      oldValue: issue.rawValue ?? '',
      newValue: issue.parsedBoolean ? 'true' : 'false',
      valueType: 'IfcBoolean',
      // One issue per property line, whoever shares it: the fix is for all of them.
      scope: 'all',
    }]
  },
}

/** Empty pset → delete it (and any rel that defined only it). */
const emptyPsetFixer: Fixer = {
  ruleId: 'RULE_EMPTY_PSET',
  safety: 'safe',
  kind: 'auto',
  plan: (issue) => {
    if (issue.psetId === undefined || !issue.relIds?.length) return []
    return [{ type: 'DELETE', expressId: issue.psetId, relIds: [...issue.relIds] }]
  },
}

const FIXERS: readonly Fixer[] = [
  booleanTextFixer,
  emptyPsetFixer,
  orphanFixer,
  guidFixer('RULE_DUPLICATE_GUID'),
  guidFixer('RULE_INVALID_GUID_FORMAT'),
  nameFixer('RULE_EMPTY_NAME', 'Name'),
  nameFixer('RULE_DUPLICATE_NAME', 'Name'),
  nameFixer('RULE_NAMING_CONVENTION', 'Name'),
  nameFixer('RULE_EMPTY_LONGNAME', 'LongName'),
]

const REGISTRY = new Map(FIXERS.map((f) => [f.ruleId, f]))

export function getFixer(ruleId: string): Fixer | undefined {
  return REGISTRY.get(ruleId)
}

/** True if the issue can be fixed with one click (no user input). */
export function isAutoFixable(issue: ValidationIssue): boolean {
  return getFixer(issue.ruleId)?.kind === 'auto' && !!issue.globalId
}

/** True if the rule lets the user type a new Name/LongName. */
export function isNameEditable(ruleId: string): boolean {
  return getFixer(ruleId)?.kind === 'name-edit'
}

/** Field a name-edit rule writes ('Name' by default, as before). */
export function getEditField(ruleId: string): 'Name' | 'LongName' {
  return getFixer(ruleId)?.field ?? 'Name'
}

/**
 * Auto-fixable issues flagged by the validator, one per element (modelId + expressId).
 * Batch fixes take 'safe' fixers only: a 'confirm' fix (an orphan's guessed
 * storey) is applied one issue at a time, where the user sees it.
 */
export function selectAutoFixable(issues: readonly ValidationIssue[]): ValidationIssue[] {
  const seen = new Set<string>()
  const out: ValidationIssue[] = []
  for (const i of issues) {
    if (!i.autoFixable || !isAutoFixable(i) || getFixer(i.ruleId)?.safety !== 'safe') continue
    // One fix per element — except property-level fixes, keyed by their own line.
    const key = `${i.modelId ?? ''}:${i.expressId}:${i.propertyId ?? ''}:${i.psetId ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(i)
  }
  return out
}

/** Batch plan: diffs for every auto-fixable issue, deduplicated per element. */
export function planFixes(issues: readonly ValidationIssue[], ctx: FixContext = {}): DiffCommand[] {
  return selectAutoFixable(issues).flatMap((i) => getFixer(i.ruleId)!.plan(i, ctx))
}

function describe(d: DiffCommand): string {
  if (d.type === 'FIX_GUID') return `Fix GUID of #${d.expressId}: regenerated`
  if (d.type === 'REPARENT') return `Contain #${d.expressId} in #${d.newParentExpressId}`
  if (d.type === 'SET_PROPERTY') return `Set "${d.propName}" in ${d.psetName} to ${d.newValue}`
  if (d.type === 'DELETE') return `Delete empty property set #${d.expressId}`
  if (d.type === 'RENAME') return `Rename ${d.field} of #${d.expressId}: "${d.oldValue}" → "${d.newValue}"`
  if (d.type === 'RECLASSIFY') return `Reclassify #${d.expressId} as ${PROXY_TARGET_LABEL[d.toClass]}`
  if (d.type === 'SET_PLACEMENT_LOCATION') return `Move placement #${d.axisPlacementId} to (${d.newCoords.join(', ')})`
  if (d.type === 'SET_MAP_CONVERSION') return `${d.mode === 'create' ? 'Add' : 'Update'} map conversion (${d.crsName})`
  if (d.type === 'SET_LENGTH_UNIT') return `Set length unit to ${d.prefix === 'MILLI' ? 'millimetre' : d.prefix === 'CENTI' ? 'centimetre' : 'metre'}`
  if (d.type === 'SET_STOREY_ELEVATION') return `Set elevation of storey #${d.expressId} to ${d.newValue}`
  if (d.type === 'ADD_QTO') return `Add ${d.qtoName} to #${d.expressId}`
  return `Fix #${d.expressId}`
}

/** One undoable editor command per planned diff (same shape the panels built before). */
function toCommands(diffs: DiffCommand[], modelId: string | undefined): EditorCommand[] {
  return diffs.map((d) => ({
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    description: describe(d),
    diffs: [d],
    modelId,
  }))
}

/** Commands that fix one issue through its fixer; [] if no fixer or nothing to do. */
export function planFixCommands(issue: ValidationIssue, ctx: FixContext = {}): EditorCommand[] {
  const fixer = getFixer(issue.ruleId)
  return fixer ? toCommands(fixer.plan(issue, ctx), issue.modelId) : []
}

/** Batch commands for every auto-fixable issue, deduplicated per element. */
export function planBatchFixCommands(issues: readonly ValidationIssue[], ctx: FixContext = {}): EditorCommand[] {
  return selectAutoFixable(issues).flatMap((i) => planFixCommands(i, ctx))
}

// ── Confirm fixers (F4, D-444) ────────────────────────────────────────────────
// Kept out of REGISTRY on purpose: a confirm fix needs a probe and a preview,
// so it never reaches isAutoFixable / selectAutoFixable / planFixes.

export const CONFIRM_FIXERS: readonly ConfirmFixer[] = [
  ...GEO_CONFIRM_FIXERS,
  ...PROXY_CONFIRM_FIXERS,
  ...QTO_CONFIRM_FIXERS,
]

/** The confirm fixer offered for an issue of `ruleId`, if any. */
export function getConfirmFixer(ruleId: string, fixers: readonly ConfirmFixer[] = CONFIRM_FIXERS): ConfirmFixer | undefined {
  return fixers.find((f) => f.ruleIds.includes(ruleId))
}

export function getConfirmFixerByKind(kind: ConfirmKind, fixers: readonly ConfirmFixer[] = CONFIRM_FIXERS): ConfirmFixer | undefined {
  return fixers.find((f) => f.kind === kind)
}

/** True if issues of this rule show "Review and fix". */
export function hasConfirmFixer(ruleId: string, fixers: readonly ConfirmFixer[] = CONFIRM_FIXERS): boolean {
  return getConfirmFixer(ruleId, fixers) !== undefined
}

/**
 * Editor commands for the confirm batches the verified loop kept (rules in
 * `skip` — rolled back or left for review — are not added).
 */
export function confirmBatchesToCommands(
  batches: readonly FixerBatch[], modelId: string | undefined, skip: ReadonlySet<string> = new Set(),
): EditorCommand[] {
  return toCommands(batches.filter((b) => !skip.has(b.ruleId)).flatMap((b) => b.diffs), modelId)
}
