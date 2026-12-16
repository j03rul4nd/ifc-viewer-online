// ─── Project memory store ─────────────────────────────────────────────────────
// Holds the history of the project behind the latest validation run and
// whether the calm sign-in offer may show under it. App.tsx feeds it after
// each run (`recordValidationRun`); the validation panels read it.

import { create } from 'zustand'
import type { ValidationResult } from '../types'
import { buildSnapshot, trendOf, type HealthSnapshot } from '../lib/history/snapshot'
import { HISTORY_SYNC_ENABLED, accountBackend, localBackend, type HistoryBackend } from '../lib/history/history-store'
import { createAccountHistoryClient } from '../lib/history/account-history-client'
import { uploadLocalHistoryOnSignIn } from '../lib/history/signin-upload'
import { useCloudAccountStore } from './cloudAccountStore'
import { markOfferDismissed, markOfferShown, offerAllowed, readOfferState } from '../lib/history/signin-offer'
import { trackSigninOfferClicked, trackSigninOfferShown, trackSnapshotSaved } from '../lib/analytics'
import type { ContextOverride } from '../lib/context/types'

// E-CONTEXT C-6: the user's corrections of the detected context, per project, on this device.
const CONTEXT_KEY = 'ifc-context-overrides-v1'
const CONTEXT_MAX_PROJECTS = 50
function readContextOverrides(): Record<string, ContextOverride> {
  try {
    const raw = globalThis.localStorage?.getItem(CONTEXT_KEY)
    const v = raw ? JSON.parse(raw) : {}
    return v && typeof v === 'object' ? v : {}
  } catch { return {} }
}
function writeContextOverrides(v: Record<string, ContextOverride>): void {
  try { globalThis.localStorage?.setItem(CONTEXT_KEY, JSON.stringify(v)) } catch { /* quota / private mode */ }
}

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
  /** Context corrections keyed by project key (falls back to the file name). */
  contextOverrides: Record<string, ContextOverride>
  /** Merge a correction; `null` clears the project's override. */
  setContextOverride: (key: string, patch: ContextOverride | null) => void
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
  contextOverrides: readContextOverrides(),
  setContextOverride: (key, patch) => {
    const all = { ...get().contextOverrides }
    if (patch === null) delete all[key]
    else {
      const merged = { ...all[key], ...patch }
      for (const k of Object.keys(merged) as (keyof ContextOverride)[]) if (merged[k] === undefined) delete merged[k]
      delete all[key]
      if (Object.keys(merged).length) all[key] = merged
    }
    const keys = Object.keys(all)
    for (const k of keys.slice(0, Math.max(0, keys.length - CONTEXT_MAX_PROJECTS))) delete all[k]
    writeContextOverrides(all)
    set({ contextOverrides: all })
  },
}))

let backend: HistoryBackend | null = null
let local: HistoryBackend | null = null
let account: HistoryBackend | null = null

/** Re-picked per run: the user may sign in (or out) between runs. */
function getBackend(ctx: Pick<RunContext, 'signedIn' | 'accountEnabled'>): HistoryBackend {
  if (backend) return backend
  local ??= localBackend()
  if (HISTORY_SYNC_ENABLED && ctx.signedIn && ctx.accountEnabled) {
    return (account ??= accountBackend(createAccountHistoryClient(async () => {
      const fn = useCloudAccountStore.getState().getToken
      return fn ? fn() : null
    }), local))
  }
  return local
}

/** Sign-in: upload this device's local runs once per user (background, silent). */
let uploadedFor: string | null = null
function onAccountChange(status: string, userId: string | null): void {
  if (!HISTORY_SYNC_ENABLED || status !== 'signed-in' || !userId || uploadedFor === userId) return
  uploadedFor = userId
  local ??= localBackend()
  const client = createAccountHistoryClient(async () => {
    const fn = useCloudAccountStore.getState().getToken
    return fn ? fn() : null
  })
  void uploadLocalHistoryOnSignIn({ userId, local, client })
}
try {
  const s0 = useCloudAccountStore.getState()
  onAccountChange(s0.status, s0.userId)
  useCloudAccountStore.subscribe((s) => onAccountChange(s.status, s.userId))
} catch { /* never block the UI */ }

/** Test seam: force a backend, or null to restore the per-run pick. */
export function __setHistoryBackend(b: HistoryBackend | null): void { backend = b; account = null }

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
    const store = getBackend(ctx)
    const history = await store.add(snap)
    trackSnapshotSaved({ n_in_project: history.length, store: store.kind })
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
      storeKind: store.kind,
      showOffer: show || (s.showOffer && s.projectKey === snap.projectKey),
    }))
  } catch { /* history is a nicety; never break validation */ }
}

export { trendOf }
