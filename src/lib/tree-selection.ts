// ─── Selecting several rows of the model tree ─────────────────────────────────
// The usual list behaviour: a plain click picks one row, Ctrl/Cmd adds or
// removes one, Shift takes the range from the anchor. Pure: the tree hands in
// the rows it shows and gets back what the editor store should hold.

import type { SelectionRef } from '../stores/editorStore'
import { scopedElementKey, type FlatNode } from './spatial-tree'

export type SelectableRow = Extract<FlatNode, { kind: 'spatial' | 'element' }>

export const isSelectableRow = (row: { kind: string } | undefined): row is SelectableRow =>
  row?.kind === 'spatial' || row?.kind === 'element'

export const rowRef = (row: SelectableRow): Required<SelectionRef> =>
  ({ expressId: row.kind === 'spatial' ? row.node.expressId : row.element.expressId, modelId: row.modelId })

export interface PickModifiers {
  /** Ctrl or Cmd: add or remove this row, keep the rest. */
  toggle: boolean
  /** Shift: every row from the anchor to this one. */
  range: boolean
}

export interface TreePick {
  selection: Required<SelectionRef>[]
  /** Where the next Shift range starts. */
  anchor: string
  /** The element the 3D view and the properties panel show; null when nothing is left. */
  lead: Required<SelectionRef> | null
}

export function pickRow(
  rows: readonly { kind: string }[],
  current: readonly Required<SelectionRef>[],
  anchor: string | null,
  row: SelectableRow,
  mods: PickModifiers,
): TreePick {
  const ref = rowRef(row)
  if (mods.range && anchor !== null) {
    const at = (key: string): number => rows.findIndex((r) => isSelectableRow(r) && r.key === key)
    const from = at(anchor), to = at(row.key)
    // An anchor folded away or filtered out cannot start a range.
    if (from !== -1 && to !== -1) {
      const range = rows.slice(Math.min(from, to), Math.max(from, to) + 1).filter(isSelectableRow).map(rowRef)
      if (!mods.toggle) return { selection: range, anchor, lead: ref }
      const has = new Set(range.map((r) => scopedElementKey(r.modelId, r.expressId)))
      return {
        selection: [...current.filter((r) => !has.has(scopedElementKey(r.modelId, r.expressId))), ...range],
        anchor, lead: ref,
      }
    }
  }
  if (mods.toggle) {
    const rest = current.filter((r) => scopedElementKey(r.modelId, r.expressId) !== row.key)
    if (rest.length === current.length) return { selection: [...current, ref], anchor: row.key, lead: ref }
    return { selection: rest, anchor: row.key, lead: rest[rest.length - 1] ?? null }
  }
  return { selection: [ref], anchor: row.key, lead: ref }
}

/**
 * The selection after the 3D view reports what it shows as selected. A click in
 * the scene replaces it. Anything else is the echo of a selection made in a
 * list: it must not shrink the several rows picked there to one.
 */
export function selectionAfterView(
  current: SelectionRef[],
  info: { id: string; modelId?: string; picked?: boolean } | null,
): SelectionRef[] {
  if (!info) return current.length === 0 ? current : []
  const expressId = Number(info.id)
  if (!Number.isInteger(expressId)) return current
  const holds = current.some((r) => r.expressId === expressId && (r.modelId ?? info.modelId) === info.modelId)
  if (holds && (!info.picked || current.length === 1)) return current
  return [{ expressId, modelId: info.modelId }]
}
