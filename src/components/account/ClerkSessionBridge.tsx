// ─── ClerkSessionBridge ───────────────────────────────────────────────────────
// Lives INSIDE the lazy vendor-auth chunk (mounted by main.tsx next to the
// ClerkProvider, only when a publishable key exists). It is the single writer
// of cloudAccountStore: the rest of the app reads the store and never imports
// @clerk/*.
//
// Also owns the return-from-checkout flow (docs-planning/01 §7): on
// ?billing=success it polls GET /entitlement every 2 s for up to 30 s until
// the Stripe webhook lands, then toasts and lets every <RequirePlan> re-render.

import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useClerk, useSession, useUser } from '@clerk/react'
import { useCloudAccountStore, type PlanCache } from '../../stores/cloudAccountStore'
import { getEntitlement } from '../../lib/cloud/account-client'
import { STORED_PLANS } from '../../lib/plans/entitlements'
import { companyToOpen } from '../../lib/cloud/active-company'
import { toast } from '../../stores/toastStore'
import { trackCheckoutCompleted } from '../../lib/analytics'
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
  const { t } = useTranslation('pro')
  // Read once, before the billing effect strips it from the URL.
  const boughtFor = useRef(window.location.search)

  // ── Sync Clerk state → store ────────────────────────────────────────────
  useEffect(() => {
    if (!isLoaded) return
    if (!user || !session) {
      setSession({ status: 'anonymous', userId: null, email: null, createdAt: null, planCache: null, getToken: null, signOut: null })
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
    })
    if (next) void clerk.setActive({ organization: next }).catch(() => { /* stays on the personal account */ })
  }, [isLoaded, user, session, orgId, clerk])

  // Clerk's metadata only knows the personal plan; a company's comes from the API.
  useEffect(() => {
    if (!session || !orgId) return
    let cancelled = false
    void session.getToken().then((token) => (token ? getEntitlement(token) : null)).then((r) => {
      if (!cancelled && r?.ok) setPlanCache({ plan: r.value.plan, planStatus: r.value.planStatus })
    })
    return () => { cancelled = true }
  }, [session, orgId, setPlanCache])

  // ── ?billing=success → poll the truth until the webhook lands ───────────
  const polled = useRef(false)
  useEffect(() => {
    if (polled.current || !isLoaded || !session) return
    const params = new URLSearchParams(window.location.search)
    const billing = params.get('billing')
    if (!billing) return
    polled.current = true

    // Strip the param either way so reloads don't re-trigger.
    params.delete('billing')
    const boughtCompany = params.get('org')
    params.delete('org')
    const query = params.toString()
    history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : '') + window.location.hash)

    if (billing !== 'success') return
    let cancelled = false
    void (async () => {
      const deadline = Date.now() + 30_000
      while (!cancelled && Date.now() < deadline) {
        const token = await session.getToken()
        if (!token) break
        const r = await getEntitlement(token)
        // Someone already on Pro who buys Project waits for the company's plan, not theirs.
        if (r.ok && r.value.plan !== 'free' && (!boughtCompany || r.value.orgId === boughtCompany)) {
          setPlanCache({ plan: r.value.plan, planStatus: r.value.planStatus })
          trackCheckoutCompleted({ plan: r.value.plan })
          toast(t('checkoutWelcome'), 'success', { duration: 8000 })
          return
        }
        await new Promise((resolve) => setTimeout(resolve, 2000))
      }
      if (!cancelled) toast(t('checkoutPending'), 'info', { duration: 10000 })
    })()
    return () => { cancelled = true }
  }, [isLoaded, session, setPlanCache, t])

  // Accounts carried over from the development instance get a one-time notice.
  return <LegacyAccountNotice />
}
