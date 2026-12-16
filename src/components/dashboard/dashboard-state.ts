// Which variant of /dashboard a user sees. Kept apart from the view so it can
// be tested without React.

import { planFromStored, type StoredPlan } from '../../lib/plans/entitlements'
import { planIncludes } from '../../lib/plans/plans'

export type DashboardState = 'anonymous' | 'free_empty' | 'free_active' | 'pro' | 'team' | 'past_due'

export function pageState(
  status: string,
  plan: StoredPlan,
  planStatus: string,
  certCount: number,
): DashboardState {
  if (status !== 'signed-in') return 'anonymous'
  if (planStatus === 'past_due') return 'past_due'
  if (planIncludes(planFromStored(plan), 'reception')) return 'team'
  if (planFromStored(plan) !== 'free') return 'pro'
  return certCount > 0 ? 'free_active' : 'free_empty'
}
