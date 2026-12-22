// Open the right-hand properties panel on a scan, splat or capture.
// One entry point for the scene tree, a click in 3D and the point cloud panel,
// so all three land in the same place.

import { publishInspectorTarget, type LayerTarget } from '../../lib/inspector'
import { useUIStore } from '../../stores/uiStore'

export function openLayerInspector(layerKind: LayerTarget['layerKind'], id: string): void {
  publishInspectorTarget({ kind: 'layer', layerKind, id })
  const ui = useUIStore.getState()
  ui.setPendingSidebarTab('props')
  ui.setSidebarExpanded(true)
  let phone = false
  try { phone = window.matchMedia('(max-width: 767px)').matches } catch { /* no window */ }
  if (phone) ui.setMobileSidebarOpen(true)
}
