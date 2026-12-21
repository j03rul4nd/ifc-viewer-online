// ─── When to offer official LiDAR ─────────────────────────────────────────────
// Follows the app's rule for anything that speaks unprompted (see
// feedback-gate.ts): only the top-level full viewer, never in embeds, client
// mode, tours, studios or quiet chrome; at most once per session; and a "no"
// for a project is remembered for good. The offer is also reachable on demand,
// so dismissing it never hides the feature.

import { feedbackAllowed, type FeedbackSurface } from '../../feedback-gate'

const DISMISS_KEY = 'ifc.lidarOffer.dismissed.v1'
const SESSION_KEY = 'ifc.lidarOffer.shown.v1'

export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void }

function safeLocal(): StorageLike | null { try { return localStorage } catch { return null } }
function safeSession(): StorageLike | null { try { return sessionStorage } catch { return null } }

/** Stable key for "this project": the model file name without extension, lower-cased. */
export function projectKey(fileName: string | null | undefined): string {
  return (fileName ?? '').replace(/\.[a-z0-9]+$/i, '').trim().toLowerCase() || 'untitled'
}

function readList(s: StorageLike | null, key: string): string[] {
  try {
    const v = JSON.parse(s?.getItem(key) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch { return [] }
}

export function isDismissed(project: string, store: StorageLike | null = safeLocal()): boolean {
  return readList(store, DISMISS_KEY).includes(project)
}

export function dismissOffer(project: string, store: StorageLike | null = safeLocal()): void {
  const list = readList(store, DISMISS_KEY)
  if (list.includes(project)) return
  list.push(project)
  try { store?.setItem(DISMISS_KEY, JSON.stringify(list.slice(-200))) } catch { /* storage blocked */ }
}

export function shownThisSession(session: StorageLike | null = safeSession()): string[] {
  return readList(session, SESSION_KEY)
}

export function markShown(project: string, session: StorageLike | null = safeSession()): void {
  const list = readList(session, SESSION_KEY)
  if (!list.includes(project)) list.push(project)
  try { session?.setItem(SESSION_KEY, JSON.stringify(list)) } catch { /* ok */ }
}

export interface OfferDecisionInput {
  surface: FeedbackSurface
  project: string
  hasOffer: boolean
  /** Another modal/dialog is open: never stack on top of it. */
  otherModalOpen: boolean
  /** A point cloud is already in the scene. */
  hasClouds: boolean
}

/**
 * Show the unprompted card? One per session: if this session already offered
 * LiDAR for ANOTHER project, stay silent (the on-demand entry remains).
 */
export function shouldOffer(i: OfferDecisionInput, store: StorageLike | null = safeLocal(), session: StorageLike | null = safeSession()): boolean {
  if (!i.hasOffer || i.hasClouds || i.otherModalOpen) return false
  if (!feedbackAllowed(i.surface)) return false
  if (isDismissed(i.project, store)) return false
  const shown = shownThisSession(session)
  return shown.length === 0 || shown.includes(i.project)
}
