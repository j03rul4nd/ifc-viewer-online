// What the lifts and pistes of the map are doing now, for whoever shows one of them
// (MapObjectCard). Written by SkiOnMap; empty without a source.
import { create } from 'zustand'
import type { SkiStates } from '../lib/ski/ski-states'

interface SkiStateStore {
  states: SkiStates | null
  simulated: boolean
  /** Time of the answer, as it is shown. */
  time: string
  set(next: { states: SkiStates | null; simulated: boolean; time: string }): void
}
export const useSkiStateStore = create<SkiStateStore>((set) => ({ states: null, simulated: false, time: '', set: (next) => set(next) }))
