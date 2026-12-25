// Who comes in to the paid workspace (door.ts).

import { planFromStored, type StoredPlan } from '../plans/entitlements'
import { planIncludes } from '../plans/plans'

export type Entry = 'in' | 'waiting' | 'sign-in' | 'ended' | 'no-plan'
export interface Who { plan: StoredPlan; status: 'anonymous' | 'checking' | 'active' | 'past_due' | 'canceled' }
/** `asked`: the server has said it, and not only what the session remembered. */
export function entryOf(who: Who, asked: boolean, trusted: boolean): Entry {
  if (who.status === 'checking') return trusted ? 'in' : 'waiting'
  if (who.status === 'anonymous') return 'sign-in'
  const has = planIncludes(planFromStored(who.plan), 'reception')
  // A card that failed keeps the plan while it is tried again; the server says when it is over.
  if (has && who.status !== 'canceled') return 'in'
  // The session may be older than the payment: it is not said that there is no plan before asking.
  if (!asked) return trusted ? 'in' : 'waiting'
  return who.status === 'canceled' ? 'ended' : 'no-plan'
}
