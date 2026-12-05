// ─── Project memory store ─────────────────────────────────────────────────────
// Holds the history of the project behind the latest validation run and
// whether the calm sign-in offer may show under it. App.tsx feeds it after
// each run (`recordValidationRun`); the validation panels read it.

import { create } from 'zustand'
import type { ValidationResult } from '../types'
import { buildSnapshot, trendOf, type HealthSnapshot } from '../lib/history/snapshot'
import { HISTORY_SYNC_ENABLED, localBackend, type HistoryBackend } from '../lib/history/history-store'
import { markOfferDismissed, markOfferShown, offerAllowed, readOfferState } from '../lib/history/signin-offer'
import { trackSigninOfferClicked, trackSigninOfferShown, trackSnapshotSaved } from '../lib/analytics'

interface ProjectMemoryState {
  projectKey: string | null
  projectLabel: string | null
  history: HealthSnapshot[]
  /** 'local' = this device only. */
  storeKind: 'local' | 'account'
  showOffer: boolean
  onSignIn: (() => void) | null
  setSignInHandler: (fn: (() => void) | null) => void
  acceptOffer: () => void
  dismissOffer: () => void
  reset: () => void
}

export const useProjectMemoryStore = create<ProjectMemoryState>()((set, get) => ({
  projectKey: null,
  projectLabel: null,
  history: [],
  storeKind: 'local',
  showOffer: false,
  onSignIn: null,
  setSignInHandler: (fn) => set({ onSignIn: fn }),
  acceptOffer: () => {
    trackSigninOfferClicked({ surface: 'validation_panel', action: 'sign_in' })
    set({ showOffer: false })
    get().onSignIn?.()
  },
  dismissOffer: () => {
    trackSigninOfferClicked({ surface: 'validation_panel', action: 'dismiss' })
    markOfferDismissed()
    set({ showOffer: false })
  },
  reset: () => set({ projectKey: null, projectLabel: null, history: [], showOffer: false }),
}))

let backend: HistoryBackend | null = null
function getBackend(): HistoryBackend {
  // HISTORY_SYNC_ENABLED is off until the account client (T-392a) ships;
  // then signed-in users get accountBackend(client) here.
  void HISTORY_SYNC_ENABLED
  return (backend ??= localBackend())
}

/** Test seam. */
export function __setHistoryBackend(b: HistoryBackend | null): void { backend = b }

export interface RunContext {
  fileName: string
  elementCount: number
  schema: string | null
  /** May the app talk to the user here (top-level full viewer, no client/tour/quiet)? */
  surfaceOk: boolean
  accountEnabled: boolean
  signedIn: boolean
}

/** Save a snapshot of this run and refresh the trend + offer. Never throws. */
export async function recordValidationRun(result: ValidationResult, ctx: RunContext): Promise<void> {
  try {
    const snap = buildSnapshot(result, ctx)
    const history = await getBackend().add(snap)
    trackSnapshotSaved({ n_in_project: history.length, store: getBackend().kind })
    const st = readOfferState()
    const show = offerAllowed({
      surfaceOk: ctx.surfaceOk, accountEnabled: ctx.accountEnabled, signedIn: ctx.signedIn,
      now: Date.now(), ...st,
    })
    if (show) { markOfferShown(); trackSigninOfferShown({ surface: 'validation_panel' }) }
    useProjectMemoryStore.setState((s) => ({
      projectKey: snap.projectKey,
      projectLabel: snap.projectLabel,
      history,
      storeKind: getBackend().kind,
      showOffer: show || (s.showOffer && s.projectKey === snap.projectKey),
    }))
  } catch { /* history is a nicety; never break validation */ }
}

export { trendOf }
