// ─── cloudAccountStore ────────────────────────────────────────────────────────
// Eager, tiny, and CLERK-FREE by design (I-1): this store is the only thing the
// anonymous bundle knows about accounts. The lazy ClerkSessionBridge (inside
// the vendor-auth chunk, mounted by main.tsx only when a publishable key
// exists) is the single writer of the session fields.
//
// Components never import @clerk/* — they read this store (or the
// useEntitlement() hook built on it) and call the injected callbacks.

import type { StoredPlan } from '../lib/plans/entitlements'
import type { TrialInfo } from '../lib/cloud/account-client'
import { create } from 'zustand'
import { rememberAccount } from '../lib/site-nav/account-hint'
import { isViewerFrame } from '../lib/url-params'

export type CloudAccountStatus =
  | 'disabled' // no VITE_CLERK_PUBLISHABLE_KEY — accounts do not exist
  | 'loading' // key present, Clerk chunk still initialising
  | 'anonymous' // Clerk ready, no session
  | 'signed-in'

export interface PlanCache {
  plan: StoredPlan
  planStatus: 'active' | 'past_due' | 'canceled'
}

interface CloudAccountState {
  status: CloudAccountStatus
  userId: string | null
  /** Display-only (shown to the signed-in user themself; never sent anywhere). */
  email: string | null
  /** Account creation time (ms epoch) from Clerk — drives the once-only welcome. */
  createdAt?: number | null
  /** Clerk publicMetadata cache — instant, no network (PATTERNS §1.1). */
  planCache: PlanCache | null
  /** What the server last said of the company besides its plan: only reading, or in a free trial. */
  company: { readUntil: string | null; trial: TrialInfo | null } | null
  /** Session JWT getter, injected by the bridge. */
  getToken: (() => Promise<string | null>) | null
  /** Injected by the bridge. */
  signOut: (() => Promise<void>) | null
  /** Injected by the bridge while nobody is signed in: looks for a session opened in another tab. */
  findSession?: (() => Promise<void>) | null
  /** Whether the account modal is open — any component can request it (I-1: no
   *  Clerk import needed to trigger the lazy modal). */
  accountModalOpen: boolean
  /** Whether the "what would help you most" form is open. Anonymous users can
   *  fill it too; sending asks them to sign in and keeps their answer. */
  featureRequestOpen: boolean
  /** Where the form was opened from ("account", "large_file:320"…): context for the answer. */
  featureRequestSource: string
  /** What the form starts on: a chosen feature, words already written, or the user's list. */
  featureRequestPreset: FeatureRequestPreset

  // ── Writers (bridge only) ────────────────────────────────────────────────
  setSession: (s: Pick<CloudAccountState, 'status' | 'userId' | 'email' | 'planCache' | 'getToken' | 'signOut'> & { createdAt?: number | null; findSession?: (() => Promise<void>) | null }) => void
  /** refresh() result lands here so every consumer re-renders. */
  setPlanCache: (p: PlanCache | null) => void
  setAccountModalOpen: (open: boolean) => void
  setFeatureRequestOpen: (open: boolean) => void
}

/** Open the account modal from anywhere (upsell CTAs, ruleset picker). */
export const openAccountModal = (): void =>
  useCloudAccountStore.getState().setAccountModalOpen(true)

export interface FeatureRequestPreset {
  feature?: string
  need?: string
  view?: 'form' | 'mine'
  /** The answer came back after signing in: say so and make sending one tap. */
  resumed?: boolean
  /** The optional answers to restore with it (validated by the form). */
  detail?: Record<string, unknown>
}

/** Open "what would help you most". Works signed in or not: anonymous users
 *  choose first and sign in only to send. `source` says where it was opened
 *  from; `preset` lets that place start the form on the right answer. */
export const openFeatureRequest = (source = 'unknown', preset: FeatureRequestPreset = {}): void => {
  useCloudAccountStore.setState({ featureRequestSource: source, featureRequestPreset: preset, featureRequestOpen: true })
}

/** Apps built with the SDK may sign customers in: the /connect page and its workspace screen. Off until the API is. */
export const isConnectOpen = (): boolean => import.meta.env.VITE_FEATURE_SDK_CONNECT === 'true'

// Read once: the address may change while the app runs, what kind of window it is does not.
const viewerFrame = isViewerFrame()

export const isAccountEnabled = (): boolean =>
  Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY) && !viewerFrame

export const useCloudAccountStore = create<CloudAccountState>()((set) => ({
  status: isAccountEnabled() ? 'loading' : 'disabled',
  userId: null,
  email: null,
  createdAt: null,
  planCache: null,
  company: null,
  getToken: null,
  signOut: null,
  accountModalOpen: false,
  featureRequestOpen: false,
  featureRequestSource: 'unknown',
  featureRequestPreset: {},

  setSession: (s) => set(s),
  setPlanCache: (planCache) => set({ planCache }),
  setAccountModalOpen: (accountModalOpen) => set({ accountModalOpen }),
  setFeatureRequestOpen: (featureRequestOpen) => set({ featureRequestOpen }),
}))

// The header of every page (static ones too) shows "Sign in" or the dashboard from this.
rememberAccount(useCloudAccountStore.getState().status)
useCloudAccountStore.subscribe((s, prev) => { if (s.status !== prev.status) rememberAccount(s.status) })
