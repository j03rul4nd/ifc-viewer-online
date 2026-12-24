// ─── Honey funnel events (docs-planning/50-honey-funnel.md §8) ────────────────
// No personal data: enums, counts, durations and sizes only.

import { trackHoneyEvent } from '../analytics'

/** Paid features a user can signal intent for. */
export const PAID_INTENT_FEATURES = [
  'revision_report',
  'fixed_model_pack',
  'large_file',
  'federation_save',
  'measure_export',
  'clash',
  'steel_takeoff_export',
] as const
export type PaidIntentFeature = (typeof PAID_INTENT_FEATURES)[number]

export function isPaidIntentFeature(v: unknown): v is PaidIntentFeature {
  return typeof v === 'string' && (PAID_INTENT_FEATURES as readonly string[]).includes(v)
}

/** `/subscribe` source tag for a honey offer, e.g. `honey:revision_report`. */
export function honeySource(feature: PaidIntentFeature): `honey:${PaidIntentFeature}` {
  return `honey:${feature}`
}

/** Where the "send it certified" offer (Momento 3) appeared. */
export type SendSurface = 'share' | 'report_export' | 'ifc_export'

export type LimitKind = 'monthly' | 'expiry' | 'trial_end' | 'size'
export type EmailDomainType = 'business' | 'free' | 'edu' | 'unknown'

/** Event name → props. `undefined` = no props. */
export interface HoneyEvents {
  honey_offer_shown: { deliverable: PaidIntentFeature; signed_in: boolean }
  honey_offer_dismissed: { deliverable: PaidIntentFeature }
  honey_claimed: { deliverable: PaidIntentFeature }
  honey_queued: { position: number }
  honey_delivered: { ms: number; bytes: number }
  honey_failed: { error_kind: string }
  honey_email_sent: undefined
  honey_shared_open: { deliverable: PaidIntentFeature }
  bcf_downloaded: undefined
  limit_hit: { kind: LimitKind }
  paid_intent: { feature: PaidIntentFeature }
  dfy_requested: { feature: PaidIntentFeature }
  version_banner_shown: { reason: 'guids' | 'projectName' | 'fileName' }
  version_banner_accepted: { reason: 'guids' | 'projectName' | 'fileName' }
  version_banner_dismissed: undefined
  certified_send_shown: { surface: SendSurface; signed_in: boolean }
  certified_send_accepted: { surface: SendSurface }
  certified_send_dismissed: { surface: SendSurface }
  compare_completed: { kind: string; changes: number }
  version_revalidated: undefined
  federation_saved: { models: number }
  trial_started: undefined
  trial_feature_used: { feature: PaidIntentFeature }
  trial_ended: undefined
  waitlist_confirmed: undefined
  founder_seat_claimed: undefined
  demo_video_play: { page: string; pct: number }
  progress_step_done: { step: number }
  account_created: { email_domain_type: EmailDomainType }
  edu_ref_landed: undefined
  edu_signed_in: undefined
  honey_link_copied: { kind: string }
  honey_revoked: { kind: string }
  large_offer_shown: { source: 'precheck' | 'failure' }
  large_job_sent: { file_size_mb: number }
  large_job_ready: { ms: number }
  /** What the block offered and to whom. The size only as a band; `billing`: Pro is on sale. */
  large_file_offer_shown: { band: '<=150' | '150-600' | '>600'; plan: 'anonymous' | 'free' | 'pro'; billing: boolean }
  /** The upload did not finish (`canceled`: the user stopped it). `percent`: how far the last try got. */
  large_file_upload_failed: { reason: string; percent: number }
}
export type HoneyEventName = keyof HoneyEvents

export function trackHoney<E extends HoneyEventName>(
  event: E,
  ...props: HoneyEvents[E] extends undefined ? [] : [HoneyEvents[E]]
): void {
  trackHoneyEvent(event, props[0] as Record<string, unknown> | undefined)
}

export function trackPaidIntent(feature: PaidIntentFeature): void {
  trackHoney('paid_intent', { feature })
}
