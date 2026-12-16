// ─── RequirePlan ──────────────────────────────────────────────────────────────
// The single gating wrapper (CONFORMANCE_PATTERNS §1.2):
//   <RequirePlan plan="pro" fallback={<ProUpsellModal …/>}>…paid UI…</RequirePlan>
//
// `checking` (Clerk chunk still loading) renders the fallback too — a paid
// surface may flicker in late, but a free user never sees paid UI by accident,
// and the viewer itself is NEVER gated (nothing core sits behind this).
// No @clerk/* imports here — plan comes from useEntitlement (I-1 safe).

import React from 'react'
import { useEntitlement } from '../../hooks/useEntitlement'
import { planFromStored } from '../../lib/plans/entitlements'
import { planIncludes } from '../../lib/plans/plans'
import type { PlanKey } from '../../lib/plans/types'

interface RequirePlanProps {
  plan: Exclude<PlanKey, 'free'>
  /** Shown to anonymous/free/checking users. Defaults to nothing. */
  fallback?: React.ReactNode
  children: React.ReactNode
}

export default function RequirePlan({ plan, fallback = null, children }: RequirePlanProps) {
  const entitlement = useEntitlement()
  const entitled =
    planIncludes(planFromStored(entitlement.plan), plan) &&
    // past_due keeps Pro alive through the 14-day grace; canceled does not.
    (entitlement.status === 'active' || entitlement.status === 'past_due')
  return <>{entitled ? children : fallback}</>
}
