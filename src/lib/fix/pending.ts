// ─── Pending edits by element ─────────────────────────────────────────────────
// Which elements carry an edit that has not been exported yet, scoped to the
// model the edit was made in. Built from the editor HISTORY rather than the
// flattened `diffs`: the modelId lives on the command, and flattening drops
// it — which is how a rename of #348 in one model used to mark #348 "edited"
// in every other loaded model.

import { retypedText } from '../ifc-value'
import type { EditDiff, EditorCommand, ValidationIssue } from '../../types'

export interface PendingIndex {
  /** The element has a pending rename (any field) or one-click fix. */
  has(modelId: string | undefined, expressId: number): boolean
  /** The element has a pending rename of its Name — what the batch rename skips. */
  hasName(modelId: string | undefined, expressId: number): boolean
  /** This very issue already has its one-click fix pending: do not offer it again. */
  hasFix(issue: Pick<ValidationIssue, 'modelId' | 'ruleId' | 'expressId' | 'propertyId' | 'psetId'>): boolean
  /** Distinct edited elements, counted per model. */
  size: number
}

/** Commands without a modelId (single-model or older sessions) match every model. */
const ANY_MODEL = '\u0000any'

/** The line a one-click fix writes: a property or pset fix is not about the whole element. */
function fixKey(issue: Pick<ValidationIssue, 'ruleId' | 'expressId' | 'propertyId' | 'psetId'>): string | null {
  switch (issue.ruleId) {
    case 'RULE_ORPHAN_ELEMENT':       return `REPARENT:${issue.expressId}`
    case 'RULE_DUPLICATE_GUID':
    case 'RULE_INVALID_GUID_FORMAT':  return `FIX_GUID:${issue.expressId}`
    case 'RULE_PSET_BOOLEAN_AS_TEXT': return issue.propertyId === undefined ? null : `SET_PROPERTY:${issue.propertyId}`
    case 'RULE_EMPTY_PSET':           return issue.psetId === undefined ? null : `DELETE:${issue.psetId}`
    default:                          return null
  }
}

class Index implements PendingIndex {
  private readonly edited = new Map<string, Set<number>>()
  private readonly named  = new Map<string, Set<number>>()
  private readonly fixes  = new Map<string, Set<string>>()
  /** Fixes an element does not take, because its own edit cannot be read as the new type. */
  private readonly kept   = new Map<string, Set<string>>()
  size = 0

  keep(modelId: string | undefined, fix: string, expressId: number): void {
    const key = modelId ?? ANY_MODEL
    this.kept.set(key, (this.kept.get(key) ?? new Set<string>()).add(`${fix}|${expressId}`))
  }

  add(modelId: string | undefined, expressId: number, isName: boolean): void {
    const key = modelId ?? ANY_MODEL
    let set = this.edited.get(key)
    if (!set) this.edited.set(key, (set = new Set()))
    if (!set.has(expressId)) { set.add(expressId); this.size++ }
    if (isName) {
      let names = this.named.get(key)
      if (!names) this.named.set(key, (names = new Set()))
      names.add(expressId)
    }
  }

  addFix(modelId: string | undefined, fix: string): void {
    const key = modelId ?? ANY_MODEL
    const set = this.fixes.get(key) ?? new Set<string>()
    this.fixes.set(key, set.add(fix))
  }

  hasFix(issue: Pick<ValidationIssue, 'modelId' | 'ruleId' | 'expressId' | 'propertyId' | 'psetId'>): boolean {
    const fix = fixKey(issue)
    return fix !== null && this.lookup(this.fixes, issue.modelId, fix) && !this.lookup(this.kept, issue.modelId, `${fix}|${issue.expressId}`)
  }

  private lookup<T>(map: Map<string, Set<T>>, modelId: string | undefined, expressId: T): boolean {
    if (map.get(ANY_MODEL)?.has(expressId)) return true
    // An issue that does not know its model (older result) cannot be told apart:
    // any model's edit on that number counts.
    if (modelId === undefined) {
      for (const set of map.values()) if (set.has(expressId)) return true
      return false
    }
    return map.get(modelId)?.has(expressId) ?? false
  }

  has(modelId: string | undefined, expressId: number): boolean {
    return this.lookup(this.edited, modelId, expressId)
  }

  hasName(modelId: string | undefined, expressId: number): boolean {
    return this.lookup(this.named, modelId, expressId)
  }
}

/** Index the commands that are applied (up to `historyIndex`). Counts renames and one-click fixes. */
export function buildPendingIndex(history: readonly EditorCommand[], historyIndex: number): PendingIndex {
  const index = new Index()
  const fixedType = new Map<string, string>()
  const own = new Map<string, { modelId: string | undefined; line: string; diff: Extract<EditDiff, { type: 'SET_PROPERTY' }> }>()
  for (let i = 0; i <= historyIndex && i < history.length; i++) {
    const cmd = history[i]
    for (const d of cmd.diffs) {
      if (d.type === 'RENAME')        index.add(cmd.modelId, d.expressId, d.field === 'Name')
      else if (d.type === 'FIX_GUID' || d.type === 'REPARENT') {
        index.add(cmd.modelId, d.expressId, false)
        index.addFix(cmd.modelId, `${d.type}:${d.expressId}`)
      } else if (d.type === 'SET_PROPERTY') {
        index.add(cmd.modelId, d.expressId, false)
        // An edit on one element leaves the property as it was for the others.
        const line = `${cmd.modelId ?? ANY_MODEL}|${d.propExpressId}`
        if (d.scope === 'all') {
          index.addFix(cmd.modelId, `SET_PROPERTY:${d.propExpressId}`)
          if (d.valueType) fixedType.set(line, d.valueType)
        } else own.set(`${line}|${d.expressId}|${d.psetName}`, { modelId: cmd.modelId, line, diff: d })
      } else if (d.type === 'DELETE') {
        index.add(cmd.modelId, d.expressId, false)
        index.addFix(cmd.modelId, `DELETE:${d.expressId}`)
      }
    }
  }
  for (const { modelId, line, diff } of own.values()) {
    const type = fixedType.get(line)
    if (type && retypedText(diff.newValue, type) === null) index.keep(modelId, `SET_PROPERTY:${diff.propExpressId}`, diff.expressId)
  }
  return index
}

/** An index with nothing in it. */
export const EMPTY_PENDING: PendingIndex = buildPendingIndex([], -1)
