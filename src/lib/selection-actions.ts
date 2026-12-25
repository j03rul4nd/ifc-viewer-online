// ─── Acting on everything that is selected ────────────────────────────────────
// Isolate, hide and show start from ONE element: the row, the element on screen,
// the one in the panel. When it belongs to a selection of several, the action is
// for all of them; a storey stands for the elements in it.

import { takeoffScope, type DecompMap, type TakeoffScope } from './measure/takeoff-scope'
import { expandWithDecomp } from './visibility'
import { useEditorStore, type SelectionRef } from '../stores/editorStore'
import { useValidationStore } from '../stores/validationStore'
import type { SpatialNode } from '../types'

export interface SelectionSources {
  selection: readonly SelectionRef[]
  spatialTrees: Readonly<Record<string, SpatialNode[]>>
  decompMaps: Readonly<Record<string, DecompMap | undefined>>
}

/** The selected elements, by model, or null when it is one element (or none). */
export function severalSelected({ selection, spatialTrees, decompMaps }: SelectionSources): TakeoffScope | null {
  if (selection.length === 0) return null
  const scope = takeoffScope(selection, Object.entries(spatialTrees).map(([modelId, tree]) => ({ modelId, tree })), decompMaps)
  if (scope.count === 0) return null
  if (scope.count > 1) return scope
  // One element left: a storey holding a single one still stands for it.
  return [...scope.byModel.values()][0][0] === selection[selection.length - 1].expressId ? null : scope
}

/** What an action on this element covers, by model. `several`: it is the whole selection. */
export function actionGroups(
  sources: SelectionSources, expressId: number, modelId: string,
): { several: boolean; groups: Array<[modelId: string, ids: number[]]> } {
  const scope = severalSelected(sources)
  if (scope) {
    const picked = sources.selection.some((r) => r.expressId === expressId && (r.modelId ?? modelId) === modelId)
    const inScope = (): boolean => (scope.byModel.get(modelId) ?? [])
      .some((id) => id === expressId || expandWithDecomp(id, sources.decompMaps[modelId]).includes(expressId))
    if (picked || inScope()) return { several: true, groups: [...scope.byModel] }
  }
  return { several: false, groups: [[modelId, [expressId]]] }
}

export function currentSelectionSources(): SelectionSources {
  const { spatialTrees, decompMaps } = useValidationStore.getState()
  return { selection: useEditorStore.getState().selection, spatialTrees, decompMaps }
}

/** Hides or shows the element, or the whole selection it is part of; parts follow their assembly. */
export function setSelectedVisible(
  setElementsVisible: (ids: number[], visible: boolean, modelId: string) => void,
  expressId: number, visible: boolean, modelId: string,
  /** What it stands for when it is not part of a selection of several. */
  alone?: number[],
): void {
  const sources = currentSelectionSources()
  const { several, groups } = actionGroups(sources, expressId, modelId)
  if (!several && alone) { setElementsVisible(alone, visible, modelId); return }
  for (const [id, ids] of groups) {
    setElementsVisible([...new Set(ids.flatMap((x) => expandWithDecomp(x, sources.decompMaps[id])))], visible, id)
  }
}
