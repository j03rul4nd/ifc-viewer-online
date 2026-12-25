// ─── mapObjectStore ───────────────────────────────────────────────────────────
// The thing of the map that is selected, as the card shows it. The scene holds
// the outline (map-object-system); this holds only what is said.

import { create } from 'zustand'
import type { ObjectSelection } from '../lib/geo/map-object-system'

interface MapObjectStore {
  selection: ObjectSelection | null
  /** Just hidden from the card: it stays to offer it back. */
  hidden: { id: string; info: ObjectSelection['info'] } | null
  /** Opened from the keyboard: the card takes the focus. */
  focus: boolean
  gapShown: boolean
  /** Somebody else shows the card (the scene explorer): the floating one stands down. */
  hosted: boolean
  set: (s: ObjectSelection | null, focus?: boolean) => void
  setHidden: (h: MapObjectStore['hidden']) => void
  setGapShown: (v: boolean) => void
  setHosted: (v: boolean) => void
}

export const useMapObjectStore = create<MapObjectStore>()((set) => ({
  selection: null, hidden: null, focus: false, gapShown: true, hosted: false,
  set: (selection, focus = false) => set({ selection, focus, hidden: null }),
  setHidden: (hidden) => set({ hidden, selection: null }),
  setGapShown: (gapShown) => set({ gapShown }),
  setHosted: (hosted) => set({ hosted }),
}))
