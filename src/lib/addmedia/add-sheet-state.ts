// ─── Add sheet state machine ─────────────────────────────────────────────────
// Pure reducer so the flow is testable without a DOM: closed → menu → (picker
// open) → done | problem | drone review (track found or not, "Turn into 3D").

import type { AddKind } from './add-kinds'
import type { TrackPoint } from './dji-track'

export type AddSheetState =
  | { step: 'closed' }
  | { step: 'menu' }
  | { step: 'picking'; kind: AddKind }
  | { step: 'drone'; video: string; track: TrackPoint[] | null; placed: boolean }
  | { step: 'problem'; kind: AddKind; issues: { file: string; issue: 'heic-unsupported' | 'hevc-maybe' }[] }

export type AddSheetAction =
  | { type: 'open' }
  | { type: 'close' }
  | { type: 'pick'; kind: AddKind }
  | { type: 'cancelPick' }
  | { type: 'added' }
  | { type: 'drone'; video: string; track: TrackPoint[] | null; placed: boolean }
  | { type: 'problem'; kind: AddKind; issues: { file: string; issue: 'heic-unsupported' | 'hevc-maybe' }[] }
  | { type: 'back' }

export function addSheetReducer(state: AddSheetState, action: AddSheetAction): AddSheetState {
  switch (action.type) {
    case 'open': return { step: 'menu' }
    case 'close': return { step: 'closed' }
    case 'pick': return state.step === 'closed' ? state : { step: 'picking', kind: action.kind }
    // iOS fires no event when the picker is dismissed; the sheet returns to the menu on focus.
    case 'cancelPick': return state.step === 'picking' ? { step: 'menu' } : state
    // Files handed to the app: the sheet gets out of the way so the scene shows them.
    case 'added': return { step: 'closed' }
    case 'drone': return { step: 'drone', video: action.video, track: action.track, placed: action.placed }
    case 'problem': return { step: 'problem', kind: action.kind, issues: action.issues }
    case 'back': return state.step === 'closed' ? state : { step: 'menu' }
  }
}

export const isOpen = (s: AddSheetState): boolean => s.step !== 'closed'
