// ─── site-report/pset-overlay ─────────────────────────────────────────────────
// `Pset_IfcvoSite` per GUID, held in memory for the properties panel (ADR
// D-343b: an in-viewer overlay, never written to the IFC file). Kept apart
// from the report code so the panel does not pull it into the main chunk.

import { create } from 'zustand'
import type { ProvenanceLabel } from '../geo/elevation/types'

export const SITE_PSET_NAME = 'Pset_IfcvoSite'

export interface OverlayProp { name: string; value: number | string | boolean | null; unit: string; label: ProvenanceLabel | null }

interface OverlayState {
  /** GUID → properties. */
  byGuid: Record<string, OverlayProp[]>
  setForGuid: (guid: string, props: OverlayProp[]) => void
  clear: () => void
}

export const useSitePsetOverlay = create<OverlayState>((set) => ({
  byGuid: {},
  setForGuid: (guid, props) => set((s) => ({ byGuid: { ...s.byGuid, [guid]: props } })),
  clear: () => set({ byGuid: {} }),
}))
