// The measuring buttons of the scan panel. They drive the measuring engine
// itself: the UI store only mirrors it, so writing the tool there lit the
// button and measured nothing.

import type { MeasureSystem } from '../../lib/measure/measure-system'
import { useUIStore } from '../../stores/uiStore'

export type ScanMeasureTool = 'distance' | 'area' | 'angle' | 'point'

/** Start `tool`, or stop it when it is already running. The engine goes first: the panel arms its last tool when it opens on none. */
export function toggleScanMeasure(system: Pick<MeasureSystem, 'getSnapshot' | 'setTool'> | null | undefined, tool: ScanMeasureTool): void {
  if (!system) return
  const next = system.getSnapshot().tool === tool ? 'none' : tool
  system.setTool(next)
  if (next !== 'none') useUIStore.getState().setMeasurementPanelOpen(true)
}
