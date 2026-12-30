// ─── Momento 3: "Are you going to send it?" (50-honey-funnel) ────────────────
// When the user shares a report link, exports the validation report or exports
// an IFC, a small inline offer suggests sending it certified. It never blocks
// or delays the action itself: it renders after the action has started.
// How often: lib/honey/offer-gate.ts.

import type { PaidIntentFeature, SendSurface } from './events'

export type { SendSurface }

/** Paid feature this offer maps to (corrected IFC pack + report). */
export const CERTIFIED_SEND_FEATURE: PaidIntentFeature = 'fixed_model_pack'
/** `/subscribe` source tag. */
export const CERTIFIED_SEND_SOURCE = 'honey:certified_send'
