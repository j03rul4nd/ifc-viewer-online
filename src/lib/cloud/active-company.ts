// Which company the session should open. Pure, so it is tested without Clerk.

import type { StoredPlan } from '../plans/entitlements'

/** The organization to activate, or null to leave the session as it is. */
export function companyToOpen(a: {
  /** location.search on arrival: ?status=success&org=… (/billing/return) or the legacy ?billing=success&org=… after paying for Project. */
  search: string
  active: string | null
  personalPlan: StoredPlan
  /** Organizations the person belongs to. */
  companies: string[]
  /** They come to the workspace, which is their company's: a Pro plan of their own does not open it. */
  toWorkspace?: boolean
}): string | null {
  const params = new URLSearchParams(a.search)
  const paid = params.get('billing') === 'success' || params.get('status') === 'success'
  // `joined`: they have just come in by an invitation (sections/company/JoinPage).
  const bought = paid ? params.get('org') : params.get('joined')
  // Membership is checked by Clerk too; a made-up id in the link does nothing.
  if (bought) return bought !== a.active && /^org_\w+$/.test(bought) ? bought : null
  if (a.active || (a.personalPlan !== 'free' && !a.toWorkspace)) return null
  return a.companies[0] ?? null
}
