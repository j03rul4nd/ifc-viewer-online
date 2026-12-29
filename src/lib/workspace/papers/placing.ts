// What is being put in the 3D now, and if its panel is open. Apart from the
// panel, because "Add data" starts it too, and it is not the same window.

import { create } from 'zustand'

interface State {
  open: boolean
  /** The papers and photos that wait to be pressed somewhere. `seat`: one that is there already, and is moved. */
  placing: { ids: readonly string[]; names: string; seat?: string } | null
  set(p: Partial<Omit<State, 'set'>>): void
}
export const useIn3d = create<State>()((set) => ({ open: false, placing: null, set: (p) => set(p) }))
