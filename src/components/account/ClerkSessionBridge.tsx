// ─── ClerkSessionBridge ───────────────────────────────────────────────────────
// Lives INSIDE the lazy vendor-auth chunk (mounted by main.tsx next to the
// ClerkProvider, only when a publishable key exists). It is the single writer
// of cloudAccountStore: the rest of the app reads the store and never imports
// @clerk/*.
//
// The return-from-checkout flow lives on /billing/return (T-490); this bridge
// only forwards the legacy /?billing=… returns there.

import { useEffect, useRef } from 'react'
import { useClerk, useSession, useUser } from '@clerk/react'
import { useCloudAccountStore, type PlanCache } from '../../stores/cloudAccountStore'
import { companyIs, getEntitlement, planInUse } from '../../lib/cloud/account-client'
import { STORED_PLANS } from '../../lib/plans/entitlements'
import { companyToOpen } from '../../lib/cloud/active-company'
import { isDoorOn } from '../../lib/pricing/door'
import { legacyBillingReturn } from '../../lib/billing/billing-return'
import LegacyAccountNotice from './LegacyAccountNotice'

function planFromMetadata(meta: unknown): PlanCache | null {
  const m = meta as { plan?: string; planStatus?: string } | null
  if (!m || typeof m.plan !== 'string') return null
  const plan = STORED_PLANS.find((p) => p === m.plan) ?? 'free'
  const planStatus = (['active', 'past_due', 'canceled'] as const).find((s) => s === m.planStatus) ?? 'active'
  return { plan, planStatus }
}

export default function ClerkSessionBridge() {
  const { user, isLoaded } = useUser()
  const { session } = useSession()
  const clerk = useClerk()
  const setSession = useCloudAccountStore((s) => s.setSession)
  const setPlanCache = useCloudAccountStore((s) => s.setPlanCache)
  // Read once, on arrival (before the legacy ?billing= redirect rewrites it).
  const boughtFor = useRef(window.location.search)

  // ── Sync Clerk state → store ────────────────────────────────────────────
  useEffect(() => {
    if (!isLoaded) return
    if (!user || !session) {
      setSession({ status: 'anonymous', userId: null, email: null, createdAt: null, planCache: null, getToken: null, signOut: null,
        // Someone who signed in on another tab (after paying there) is found without reloading this one.
        findSession: async () => {
          const client = await clerk.client?.reload()
          if (client?.lastActiveSessionId) await clerk.setActive({ session: client.lastActiveSessionId })
        } })
      return
    }
    setSession({
      status: 'signed-in',
      userId: user.id,
      email: user.primaryEmailAddress?.emailAddress ?? null,
      createdAt: user.createdAt ? new Date(user.createdAt).getTime() : null,
      planCache: planFromMetadata(user.publicMetadata),
      getToken: () => session.getToken(),
      signOut: () => clerk.signOut(),
      findSession: null,
    })
  }, [isLoaded, user, session, clerk, setSession])

  // ── Which company is open ───────────────────────────────────────────────
  // A company's plan only counts while that company is the active one in the
  // session. Coming back from paying for Project it is the one just bought;
  // otherwise, someone with no plan of their own opens their company.
  const orgId = session?.lastActiveOrganizationId ?? null
  const chosen = useRef(false)
  useEffect(() => {
    if (!isLoaded || !user || !session || chosen.current) return
    chosen.current = true
    const next = companyToOpen({
      search: boughtFor.current, active: orgId,
      personalPlan: planFromMetadata(user.publicMetadata)?.plan ?? 'free',
      companies: user.organizationMemberships.map((m) => m.organization.id),
      toWorkspace: isDoorOn() && /\/workspace(\/|$)/.test(window.location.pathname),
    })
    if (next) void clerk.setActive({ organization: next }).catch(() => { /* stays on the personal account */ })
  }, [isLoaded, user, session, orgId, clerk])

  // Clerk's metadata only knows the personal plan; a company's comes from the API.
  useEffect(() => {
    if (!session || !orgId) return
    let cancelled = false
    void session.getToken().then((token) => (token ? getEntitlement(token) : null)).then((r) => {
      if (!cancelled && r?.ok) { setPlanCache(planInUse(r.value)); useCloudAccountStore.setState({ company: companyIs(r.value) }) }
    })
    return () => { cancelled = true }
  }, [session, orgId, setPlanCache])

  // ── Legacy ?billing= returns → the dedicated page ───────────────────────
  // Stripe sessions created before T-490 still come back to /?billing=…; the
  // polling and the wording now live on /billing/return (lazy chunk).
  const redirected = useRef(false)
  useEffect(() => {
    if (redirected.current) return
    const next = legacyBillingReturn(window.location.search)
    if (!next) return
    redirected.current = true
    history.replaceState(null, '', next)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, [])

  // Accounts carried over from the development instance get a one-time notice.
  return <LegacyAccountNotice />
}
