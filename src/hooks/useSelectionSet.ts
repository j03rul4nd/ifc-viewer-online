import { useEffect, useMemo, type RefObject } from 'react'
import type { ViewerAPI } from '../lib/viewer'
import type { TakeoffScope } from '../lib/measure/takeoff-scope'
import { severalSelected } from '../lib/selection-actions'
import { clearsSelection } from '../lib/ui/selection-escape'
import { openPanels } from '../lib/ui/panel-registry'
import { useEditorStore } from '../stores/editorStore'
import { useValidationStore } from '../stores/validationStore'

/** The elements selected when they are several, by model; null for one or none. */
export function useSeveralSelected(): TakeoffScope | null {
  const selection = useEditorStore((s) => s.selection)
  const spatialTrees = useValidationStore((s) => s.spatialTrees)
  const decompMaps = useValidationStore((s) => s.decompMaps)
  return useMemo(() => severalSelected({ selection, spatialTrees, decompMaps }), [selection, spatialTrees, decompMaps])
}

/** Lights up in 3D everything selected in the app, and lets Escape drop it. */
export function useSelectionSet(viewerApiRef: RefObject<ViewerAPI | null>, active: boolean): void {
  const several = useSeveralSelected()
  useEffect(() => {
    viewerApiRef.current?.setSelectionSet(several?.byModel ?? null)
  }, [several, viewerApiRef])

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent): void => {
      const api = viewerApiRef.current
      if (!api || useEditorStore.getState().selection.length === 0) return
      if (!clearsSelection(e, { panels: openPanels(), walking: api.isWalkMode() })) return
      e.preventDefault()
      api.clearSelection()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [active, viewerApiRef])
}
