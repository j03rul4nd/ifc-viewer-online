// ─── siteStore ────────────────────────────────────────────────────────────────
// Site (construction) tab of the sidebar: which sub-tab shows, the snags drawn
// as pins in 3D, a pin's request to open its snag, and the progress element
// index and the units list (plus its colour toggle) cached per project key so
// switching sub-tabs neither re-reads the models nor drops the 3D colouring.
import { create } from 'zustand'
import type { Snag } from '../lib/site/snags'
import type { ProgressElement } from '../lib/site/progress'
import type { Unit } from '../lib/site/units'

export type SiteTab = 'snags' | 'units' | 'progress' | 'inspections' | 'daily'

interface SiteState {
  tab: SiteTab
  setTab: (tab: SiteTab) => void
  /** True while the site tab is on screen: the pins show only then. */
  active: boolean
  setActive: (active: boolean) => void
  snags: readonly Snag[]
  setSnags: (snags: readonly Snag[]) => void
  openSnagId: string | null
  requestOpenSnag: (id: string | null) => void
  elementsKey: string | null
  elements: readonly ProgressElement[]
  setElements: (key: string | null, elements: readonly ProgressElement[]) => void
  unitsKey: string | null
  /** Units read for `unitsKey`; null until read. */
  units: Unit[] | null
  setUnits: (key: string | null, units: Unit[] | null) => void
  /** "Colour by status" toggle of the units panel; survives its unmount. */
  unitsColorOn: boolean
  setUnitsColorOn: (on: boolean) => void
}

export const useSiteStore = create<SiteState>((set) => ({
  tab: 'snags',
  setTab: (tab) => set({ tab }),
  active: false,
  setActive: (active) => set({ active }),
  snags: [],
  setSnags: (snags) => set({ snags }),
  openSnagId: null,
  requestOpenSnag: (openSnagId) => set(openSnagId ? { openSnagId, tab: 'snags' } : { openSnagId }),
  elementsKey: null,
  elements: [],
  setElements: (elementsKey, elements) => set({ elementsKey, elements }),
  unitsKey: null,
  units: null,
  setUnits: (unitsKey, units) => set({ unitsKey, units }),
  unitsColorOn: false,
  setUnitsColorOn: (unitsColorOn) => set({ unitsColorOn }),
}))
