// ─── Honey offer gate ─────────────────────────────────────────────────────────
// Offers follow the feedback gate: top-level full viewer only — never in
// embeds/SDK/WordPress/Shopify/blog frames, client mode, tours, studios or quiet
// chrome. Never forces login: anonymous users see offers too.
//
// Two rules live here:
//  · canShowOffer: free suggestions ("compare these two versions"). A dismissed
//    one stays hidden for that feature for the rest of the session.
//  · claimNotice: everything that offers something paid. One a session for all
//    of them together, none for 14 days after closing one, none for someone who
//    already pays, none over an open dialog.

import { feedbackAllowed, type FeedbackSurface } from '../feedback-gate'
import type { PaidIntentFeature } from './events'

export type OfferSurface = FeedbackSurface & {
  /** Another modal is open: never stack an offer on top of it. */
  modalOpen?: boolean
}

/** Billing opens January 2027. */
export const BILLING_OPENS = '2027-01'

/** Founder discount lasts the first year — never say "lifetime". */
export const FOUNDER_DISCOUNT_TERM = 'first year' as const

const DISMISSED_KEY = 'ifc.honey.dismissed'

function readDismissed(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(DISMISSED_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

export function noteOfferDismissed(feature: PaidIntentFeature): void {
  try {
    const set = new Set(readDismissed())
    set.add(feature)
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify([...set]))
  } catch { /* storage blocked */ }
}

export function canShowOffer(surface: OfferSurface, feature?: PaidIntentFeature): boolean {
  if (!feedbackAllowed(surface)) return false
  if (surface.modalOpen) return false
  if (feature && readDismissed().includes(feature)) return false
  return true
}

// ── Where the app is now (App.tsx publishes it on every render) ──────────────

let current: OfferSurface | null = null
export function setOfferSurface(s: OfferSurface | null): void { current = s }
export function offerSurface(): OfferSurface | null { return current }
/** The full viewer, not presenting, not embedded: we may talk to the person here. */
export function offerSurfaceOk(): boolean { return current !== null && feedbackAllowed(current) }

// ── Paid notices ─────────────────────────────────────────────────────────────

export const PAID_MOMENTS = ['large_file', 'score_low', 'ids_fail', 'measure_report', 'auto_fix', 'certified_send', 'revision_report'] as const
export type PaidMoment = (typeof PAID_MOMENTS)[number]

/** What these three offer is in no plan yet, so with payments open there is nothing to sell. */
const NOT_IN_A_PLAN: readonly PaidMoment[] = ['auto_fix', 'certified_send', 'revision_report']

/** Each export would be a new one: these do not come back even as 'again'. */
const ONCE: readonly PaidMoment[] = ['certified_send', 'measure_report']

export const NOTICE_PAUSE_MS = 14 * 86_400_000
const TURN_KEY = 'ifc.notice.turn'
const CLOSED_KEY = 'ifc.notice.closedAt'

export interface NoticeContext {
  surface: OfferSurface | null
  /** Known to be on no paid plan. While the plan is unknown, false. */
  free: boolean
  /** Payments are open. */
  billing: boolean
  /** It is drawn inside the dialog the person is using, not on top of it. */
  hosted?: boolean
  now?: number
}

const dialogOpen = (): boolean => typeof document !== 'undefined' && document.querySelector('[role="dialog"], [aria-modal="true"]') !== null

/** 'new': may appear. 'again': this session's notice, whose panel was closed and opened. */
export function noticeTurn(moment: PaidMoment, c: NoticeContext): 'new' | 'again' | null {
  if (!c.surface || !feedbackAllowed(c.surface) || !c.free) return null
  if (c.billing && NOT_IN_A_PLAN.includes(moment)) return null
  if (!c.hosted && (c.surface.modalOpen || dialogOpen())) return null
  try {
    const turn = sessionStorage.getItem(TURN_KEY)
    if (turn) return turn === moment && !ONCE.includes(moment) ? 'again' : null
    const closed = Number(localStorage.getItem(CLOSED_KEY))
    return closed > 0 && (c.now ?? Date.now()) - closed < NOTICE_PAUSE_MS ? null : 'new'
  } catch {
    return null // storage blocked: we could not keep our word
  }
}

/** Takes the session's turn when it is free. */
export function claimNotice(moment: PaidMoment, c: NoticeContext): 'new' | 'again' | null {
  const turn = noticeTurn(moment, c)
  if (turn === 'new') takeNoticeTurn(moment)
  return turn
}

/** The answer to a file that does not open always shows, and is the session's notice. */
export function takeNoticeTurn(moment: PaidMoment): void {
  try { sessionStorage.setItem(TURN_KEY, moment) } catch { /* storage blocked: nothing else shows either */ }
}

/** Closed, or answered: nothing paid for 14 days. */
export function closeNotice(now = Date.now()): void {
  try {
    sessionStorage.setItem(TURN_KEY, 'closed')
    localStorage.setItem(CLOSED_KEY, String(now))
  } catch { /* storage blocked */ }
}
