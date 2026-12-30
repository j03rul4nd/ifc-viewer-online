// ─── /billing/return?status=… ─────────────────────────────────────────────────
// The one page every way back from Stripe lands on (see lib/billing/
// billing-return.ts for the states). Lazy: it ships in its own chunk with its
// own `billing` namespace, never in the free bundle. noindex.
//
// CLERK-FREE (I-1): session and token come from cloudAccountStore; every call
// goes through account-client (Result, never throws).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { rememberBillingLang } from '../../lib/billing/billing-lang'
import { claimPurchase, getCredits, getEntitlement, getGuestSession, getSubscription, planInUse, type SubscriptionSummary } from '../../lib/cloud/account-client'
import {
  PORTAL_SNAPSHOT_KEY, describePortalReturn, isApiPlan, parseReturnParams,
  readPortalSnapshot, reportCreditsOf, waitForCredits, waitForPaidPlan, type PortalOutcome,
} from '../../lib/billing/billing-return'
import { openPortal } from '../../lib/billing/billing-actions'
import {
  claimGuestPurchase, forgetClaimToken, forgetGuestSession, takeClaimToken, takeGuestSession, waitForGuestSession, withoutClaim, type ClaimOutcome,
} from '../../lib/billing/guest-claim'
import { forgetGuestPurchase, noteGuestPurchase, readGuestPurchase } from '../../lib/billing/guest-purchase'
import { buyUrlAgain, isBillingBuyPath, type BuyPlan } from '../../lib/billing/buy'
import { PRICES, formatNumber, planName } from '../../lib/pricing/plans'
import BillingBuyPage from './BillingBuyPage'
import { joinProWaitlist, PRO_WAITLIST_SOURCE } from '../../lib/cloud/pro-reserve'
import { subscribeEmail } from '../../lib/subscribe'
import { pricingPath } from '../../lib/pricing/pricing-paths'
import { isDoorOn } from '../../lib/pricing/door'
import { trackCheckoutCompleted, trackGuestClaimed, trackGuestClaimFailed } from '../../lib/analytics'

const CONTACT_EMAIL = 'hola@ifcvieweronline.eu'

type T = (key: string, opts?: Record<string, unknown>) => string

interface Props {
  onNavigateHome: () => void
  onOpenViewer: () => void
  /** SPA navigation (pushState + route) for /dashboard and /sign-in. */
  onNavigate: (path: string) => void
}

import { formatEur } from '../../lib/pricing/plans'
import WithdrawalLink from './WithdrawalLink'
import { Actions, Card, Facts, primaryCls, quietCls, type Tone } from './billing-ui'

// ── helpers ──────────────────────────────────────────────────────────────────

function useFormatters(lang: string) {
  return useMemo(() => {
    const date = (iso: string | null) => {
      if (!iso) return null
      try { return new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }) } catch { return iso.slice(0, 10) }
    }
    const money = (minor: number | null, currency: string | null) => {
      if (minor == null || !currency) return null
      if (currency.toLowerCase() === 'eur') return formatEur(minor / 100, lang)
      try {
        return new Intl.NumberFormat(lang, { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: minor % 100 === 0 ? 0 : 2 }).format(minor / 100)
      } catch { return null }
    }
    return { date, money }
  }, [lang])
}

function priceLine(t: T, sub: SubscriptionSummary | null, money: (m: number | null, c: string | null) => string | null): string | null {
  if (!sub?.interval) return null
  const amount = money(sub.amount, sub.currency)
  return amount ? t(`price.${sub.interval}`, { amount }) : null
}

// ── the page ─────────────────────────────────────────────────────────────────

/**
 * The lazy billing chunk: /billing/buy (choose and pay) and /billing/return
 * (every way back). The path is followed, not read once: the buy page sends
 * itself to /billing/return?status=error|disabled with pushState.
 */
export default function BillingPage(props: Props) {
  const [path, setPath] = useState(() => (typeof window === 'undefined' ? '' : window.location.pathname))
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  // Moves between the two pages stay inside this chunk (pushState + popstate,
  // which both pages follow); anything else goes through the app's router.
  const { onNavigate } = props
  // For the way back from Stripe, a reload and signing in halfway.
  const { i18n } = useTranslation('billing')
  useEffect(() => { rememberBillingLang(i18n.language || 'en') }, [i18n.language])
  const navigate = useCallback((to: string) => {
    if (to.startsWith('/billing/')) {
      history.pushState(null, '', to)
      window.dispatchEvent(new PopStateEvent('popstate'))
      window.scrollTo?.(0, 0)
    } else onNavigate(to)
  }, [onNavigate])
  const p = { ...props, onNavigate: navigate }
  return isBillingBuyPath(path) ? <BillingBuyPage {...p} /> : <BillingReturnPage {...p} />
}

function BillingReturnPage({ onNavigateHome, onOpenViewer, onNavigate }: Props) {
  const { t: tRaw, i18n } = useTranslation('billing')
  const t: T = useCallback((k, o) => tRaw(k as never, o as never) as unknown as string, [tRaw])
  const lang = i18n.language || 'en'
  const fmt = useFormatters(lang)
  // The page can send itself to another status (a retry that fails opens
  // ?status=error), so the query is followed, not read once.
  const [search, setSearch] = useState(() => (typeof window === 'undefined' ? '' : window.location.search))
  useEffect(() => {
    const onPop = () => setSearch(window.location.search)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const params = useMemo(() => parseReturnParams(search), [search])
  useEffect(() => { if (params.status === 'canceled' && params.guest) forgetGuestPurchase('started') }, [params])

  const status = useCloudAccountStore((s) => s.status)
  const getToken = useCloudAccountStore((s) => s.getToken)
  const email = useCloudAccountStore((s) => s.email)
  const setPlanCache = useCloudAccountStore((s) => s.setPlanCache)

  // noindex + title, restored on leave.
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'; meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    const prevTitle = document.title
    document.title = t('meta.title')
    return () => { meta.remove(); document.title = prevTitle }
  }, [t])

  const [contactBefore, contactAfter = ''] = t('contact', { email: '\u0000' }).split('\u0000')
  const contact = (
    <p className="mt-6 text-[12.5px] text-[var(--text-dim)]">
      {contactBefore}<a className="underline hover:text-[var(--text)]" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>{contactAfter}
    </p>
  )

  const pricingHref = pricingPath(lang.slice(0, 2))
  const signInHref = `/sign-in?redirect_url=${encodeURIComponent(window.location.pathname + window.location.search)}`

  const body = (() => {
    if (params.status === 'canceled') return <Canceled t={t} pricingHref={pricingHref} kind={params.kind} onNavigate={onNavigate} onNavigateHome={onNavigateHome} />
    if (params.status === 'error') return <Failed t={t} from={params.from} kind={params.kind} getToken={getToken} onNavigate={onNavigate} />
    if (params.status === 'disabled') return <Disabled t={t} email={email} lang={lang} kind={params.kind} from={params.from} onNavigateHome={onNavigateHome} />
    // Paid without an account: it says so before asking for one.
    if (params.status === 'success' && params.guest) {
      return <GuestReturn t={t} lang={lang} fmt={fmt} setPlanCache={setPlanCache} onOpenViewer={onOpenViewer} onNavigate={onNavigate} />
    }
    // success / portal need the session.
    if (status === 'loading') return <Card state="loading" tone="busy" title={params.status === 'success' ? t('success.checkingTitle') : t('portal.loading')} />
    if (status !== 'signed-in' || !getToken) {
      return (
        <Card state="signed-out" tone="info" title={t('signedOut.title')} body={t('signedOut.body')}>
          <Actions><a className={primaryCls} href={signInHref} onClick={(e) => { e.preventDefault(); onNavigate(signInHref) }}>{t('signedOut.cta')}</a></Actions>
        </Card>
      )
    }
    if (params.status === 'success') {
      if (params.kind === 'report') return <ReportSuccess t={t} lang={lang} getToken={getToken} onOpenViewer={onOpenViewer} onNavigate={onNavigate} />
      return <Success t={t} lang={lang} kind={params.kind} org={params.org} getToken={getToken} fmt={fmt} setPlanCache={setPlanCache} onOpenViewer={onOpenViewer} onNavigate={onNavigate} />
    }
    return <Portal t={t} getToken={getToken} fmt={fmt} setPlanCache={setPlanCache} onOpenViewer={onOpenViewer} onNavigate={onNavigate} />
  })()

  return (
    <div className="min-h-full flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="px-5 sm:px-8 h-14 flex items-center border-b border-[var(--border)]">
        <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome() }} className="text-[14px] font-semibold tracking-[-0.01em] hover:opacity-80">{t('brand')}</a>
      </header>
      <main key={search} className="flex-1 flex flex-col items-center justify-center px-5 py-12">
        {body}
        <div className="w-full max-w-[480px] px-1">{contact}</div>
      </main>
    </div>
  )
}

// ── states ───────────────────────────────────────────────────────────────────

type Fmt = ReturnType<typeof useFormatters>
type GetToken = () => Promise<string | null>
type SetPlanCache = ReturnType<typeof useCloudAccountStore.getState>['setPlanCache']

function Success({ t, lang, kind, org, getToken, fmt, setPlanCache, onOpenViewer, onNavigate, counted = true }: {
  /** False: this purchase was completed on an earlier visit. */
  counted?: boolean
  t: T; lang: string; kind: BuyPlan | null; org: string | null; getToken: GetToken; fmt: Fmt; setPlanCache: SetPlanCache
  onOpenViewer: () => void; onNavigate: (p: string) => void
}) {
  const [phase, setPhase] = useState<'checking' | 'done' | 'slow'>('checking')
  const [sub, setSub] = useState<SubscriptionSummary | null>(null)
  const [attempt, setAttempt] = useState(0)
  const tracked = useRef(!counted)

  useEffect(() => {
    let cancelled = false
    setPhase('checking')
    void (async () => {
      // Someone already on Pro who buys Project or the API waits for that
      // plan, not for the one they already had.
      // Project is the company's plan: wait on the company, not on the person.
      const accept = kind === 'api' ? isApiPlan : undefined
      const out = await waitForPaidPlan({ getToken, getEntitlement, cancelled: () => cancelled }, { org, accept, project: kind === 'project' })
      if (cancelled) return
      if (out.kind === 'active') {
        setPlanCache(planInUse(out.entitlement))
        if (!tracked.current) { tracked.current = true; trackCheckoutCompleted({ plan: out.entitlement.plan }) }
        setPhase('done')
        const token = await getToken()
        const s = token ? await getSubscription(token) : null
        if (cancelled) return
        if (s?.ok) setSub(s.value.subscription)
      } else {
        setPhase('slow')
      }
    })()
    return () => { cancelled = true }
  }, [attempt, getToken, kind, org, setPlanCache])

  const plan = planName(kind === 'project' ? 'project' : kind === 'api' ? 'api' : 'pro', lang)
  if (phase === 'checking') return <Card state="success-checking" tone="busy" title={t('success.checkingTitle')} body={t('success.checkingBody', { plan })} />
  if (phase === 'slow') {
    return (
      <Card state="success-slow" tone="info" title={t('success.slowTitle')} body={t('success.slowBody')}>
        <Actions>
          <button type="button" className={primaryCls} onClick={() => setAttempt((n) => n + 1)}>{t('success.check')}</button>
          <a className={quietCls} href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </Actions>
      </Card>
    )
  }
  const price = priceLine(t, sub, fmt.money)
  const renews = sub?.currentPeriodEnd ? fmt.date(sub.currentPeriodEnd) : null
  const done = kind === 'project'
    ? { state: 'success-done-project', title: t('success.projectDoneTitle'), body: t('success.projectDoneBody') }
    : kind === 'api'
      ? { state: 'success-done-api', title: t('success.apiDoneTitle'), body: t('success.apiDoneBody', { checks: formatNumber(PRICES.api.includedChecks, lang) }) }
      : { state: 'success-done', title: t('success.doneTitle'), body: t('success.doneBody') }
  return (
    <Card state={done.state} tone="ok" title={done.title} body={done.body}>
      <Facts rows={[
        price ? [t('facts.plan'), `${plan} · ${price}`] : false,
        renews ? [t('facts.renewal'), renews] : false,
        // The API plan is billed per check on Stripe's meter: what is included, never a credit balance.
        kind === 'api' ? [t('facts.checks'), formatNumber(PRICES.api.includedChecks, lang)] : false,
      ]} />
      <Actions>
        {kind === 'api' ? (
          <button type="button" className={primaryCls} onClick={() => onNavigate('/dashboard')}>{t('success.apiKey')}</button>
        ) : kind === 'project' && isDoorOn() ? (
          <button type="button" className={primaryCls} onClick={() => onNavigate('/workspace')}>{t('openProjects')}</button>
        ) : (
          <button type="button" className={primaryCls} onClick={onOpenViewer}>{t('openViewer')}</button>
        )}
        {kind !== 'api' && <button type="button" className={quietCls} onClick={() => onNavigate('/dashboard')}>{t('account')}</button>}
      </Actions>
      <p className="mt-4 text-[12.5px] text-[var(--text-dim)]"><WithdrawalLink /></p>
    </Card>
  )
}

/**
 * Pro paid without an account (T-500): the payment is in, then one button to
 * create the account or sign in, then the purchase goes to that account.
 */
function GuestReturn({ t, lang, fmt, setPlanCache, onOpenViewer, onNavigate }: {
  t: T; lang: string; fmt: Fmt; setPlanCache: SetPlanCache
  onOpenViewer: () => void; onNavigate: (p: string) => void
}) {
  // Out of the address before anything else can read it.
  const [claimToken] = useState(() => takeClaimToken())
  const [sessionId] = useState(() => takeGuestSession())
  // Back from a payment: until it is claimed, the buy page offers this instead of another one.
  useEffect(() => { if (sessionId || claimToken) noteGuestPurchase('paid') }, [sessionId, claimToken])
  const status = useCloudAccountStore((s) => s.status)
  const getToken = useCloudAccountStore((s) => s.getToken)
  const signOut = useCloudAccountStore((s) => s.signOut)
  const userId = useCloudAccountStore((s) => s.userId)
  const account = useCloudAccountStore((s) => s.email)
  const auth = status === 'loading' ? 'loading' : status === 'signed-in' && getToken ? 'in' : 'out'

  const [phase, setPhase] = useState<'checking' | 'slow' | 'received' | 'claiming' | ClaimOutcome['kind']>('checking')
  const [email, setEmail] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  // One claim per person and try: a second one would find nothing left to claim.
  const claim = useRef<{ key: string; out: Promise<ClaimOutcome> } | null>(null)

  useEffect(() => {
    if (auth === 'loading') return
    let cancelled = false
    void (async () => {
      // The mailed link is only sent once the payment is in.
      if (!claimToken) {
        setPhase('checking')
        const s = sessionId ? await waitForGuestSession(sessionId, { getSession: getGuestSession, cancelled: () => cancelled }) : null
        if (cancelled) return
        if (s) setEmail(s.emailHint)
        // Signed in, the purchase may still be there by email: the claim below asks.
        else if (auth === 'out' && (sessionId || readGuestPurchase() !== 'paid')) { setPhase('slow'); return }
        if (s?.status === 'claimed' && auth === 'out') { setPhase('already_claimed'); return }
      }
      if (auth === 'out') { setPhase('received'); return }
      setPhase('claiming')
      const key = `${userId}:${attempt}`
      if (claim.current?.key !== key) {
        claim.current = {
          key,
          out: claimGuestPurchase({
            getToken: () => useCloudAccountStore.getState().getToken?.() ?? Promise.resolve(null),
            claim: claimPurchase, getEntitlement, getSession: getGuestSession,
          }, { sessionId, claimToken }),
        }
      }
      const out = await claim.current.out
      if (cancelled) return
      if (out.kind === 'claimed') trackGuestClaimed()
      else if (out.kind !== 'already_yours') trackGuestClaimFailed({ reason: out.kind })
      // Used, or of no more use. In the other cases another try or another account may still need it.
      if (out.kind === 'claimed' || out.kind === 'already_yours' || out.kind === 'already_claimed') forgetClaimToken()
      if (out.kind === 'claimed' || out.kind === 'already_yours' || out.kind === 'already_claimed' || out.kind === 'conflict') forgetGuestPurchase()
      if (out.kind === 'claimed' || out.kind === 'already_yours') {
        setPlanCache(out.entitlement ? { plan: out.entitlement.plan, planStatus: out.entitlement.planStatus } : { plan: 'pro', planStatus: 'active' })
      }
      // Not a paid guest purchase, as far as anyone knows: the next visit goes straight to the email.
      if (out.kind === 'error' && out.nothing) { forgetGuestSession(); setPhase('slow'); return }
      setPhase(out.kind)
    })()
    return () => { cancelled = true }
  }, [auth, userId, attempt, sessionId, claimToken, setPlanCache])

  const signInHref = `/sign-in?redirect_url=${encodeURIComponent(window.location.pathname + withoutClaim(window.location.search))}`
  const signIn = (label: string) => (
    <a className={primaryCls} href={signInHref} data-guest-signin onClick={(e) => { e.preventDefault(); onNavigate(signInHref) }}>{label}</a>
  )
  const again = <button type="button" className={primaryCls} data-guest-retry onClick={() => setAttempt((n) => n + 1)}>{t('retry')}</button>
  const write = (cls: string) => <a className={cls} href={`mailto:${CONTACT_EMAIL}`}>{t('guest.write')}</a>
  const useAnother = async () => { await signOut?.(); onNavigate(signInHref) }

  switch (phase) {
    case 'checking':
      return <Card state="guest-checking" tone="busy" title={t('success.checkingTitle')} body={t('guest.checkingBody')} />
    case 'claiming':
      return <Card state="guest-claiming" tone="busy" title={t('guest.claimingTitle')} />
    case 'claimed':
    case 'already_yours':
      return <Success t={t} lang={lang} kind="pro" org={null} counted={phase === 'claimed'} getToken={getToken!} fmt={fmt} setPlanCache={setPlanCache} onOpenViewer={onOpenViewer} onNavigate={onNavigate} />
    case 'slow':
      return (
        <Card state="guest-slow" tone="info" title={t('guest.slowTitle')} body={t('guest.slowBody')}>
          <Actions>
            {/* Signed out and with no session, asking again finds nothing: the account's email does. */}
            {auth === 'out' && !sessionId ? signIn(t('guest.cta'))
              : <button type="button" className={primaryCls} data-guest-retry onClick={() => setAttempt((n) => n + 1)}>{t('success.check')}</button>}
            {write(quietCls)}
          </Actions>
        </Card>
      )
    case 'received':
    case 'signed_out':
      return (
        <Card state="guest-received" tone="ok" title={t('guest.receivedTitle')} body={email ? t('guest.receivedBody', { email }) : t('guest.receivedBodyLink')}>
          <Actions>{signIn(t('guest.cta'))}</Actions>
          <p className="mt-4 text-[12.5px] text-[var(--text-dim)]"><WithdrawalLink /></p>
        </Card>
      )
    case 'different_email':
      return (
        <Card state="guest-different" tone="warn" title={t('guest.differentTitle')} body={t('guest.differentBody', { email: email ?? '', account: account ?? '' })}>
          <Actions>
            <button type="button" className={primaryCls} onClick={() => void useAnother()}>{t('guest.switch')}</button>
            {write(quietCls)}
          </Actions>
        </Card>
      )
    case 'already_claimed':
      return (
        <Card state="guest-already" tone="info" title={t('guest.claimedTitle')} body={t('guest.claimedBody')}>
          <Actions>
            {auth === 'in' ? <button type="button" className={primaryCls} onClick={() => void useAnother()}>{t('guest.switch')}</button> : signIn(t('signedOut.cta'))}
            {write(quietCls)}
          </Actions>
        </Card>
      )
    case 'conflict':
      return (
        <Card state="guest-conflict" tone="warn" title={t('guest.conflictTitle')} body={t('guest.conflictBody')}>
          <Actions>
            {write(primaryCls)}
            <button type="button" className={quietCls} onClick={() => onNavigate('/dashboard')}>{t('account')}</button>
          </Actions>
        </Card>
      )
    default:
      return (
        <Card state="guest-failed" tone="warn" title={t('guest.failedTitle')} body={phase === 'rate_limited' ? t('buy.rateLimitedNoTime') : t('guest.failedBody')}>
          <Actions>{again}{write(quietCls)}</Actions>
        </Card>
      )
  }
}

/** Certified reports, paid once: wait until the webhook has credited them. */
function ReportSuccess({ t, lang, getToken, onOpenViewer, onNavigate }: {
  t: T; lang: string; getToken: GetToken; onOpenViewer: () => void; onNavigate: (p: string) => void
}) {
  const [phase, setPhase] = useState<'checking' | 'done' | 'slow'>('checking')
  const [count, setCount] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const tracked = useRef(false)

  useEffect(() => {
    let cancelled = false
    setPhase('checking')
    void (async () => {
      const out = await waitForCredits({ getToken, getCredits, cancelled: () => cancelled }, reportCreditsOf)
      if (cancelled) return
      if (out.kind === 'active') {
        setCount(out.amount)
        if (!tracked.current) { tracked.current = true; trackCheckoutCompleted({ plan: 'report' }) }
        setPhase('done')
      } else setPhase('slow')
    })()
    return () => { cancelled = true }
  }, [attempt, getToken])

  if (phase === 'checking') return <Card state="success-checking" tone="busy" title={t('success.checkingTitle')} body={t('success.reportCheckingBody')} />
  if (phase === 'slow') {
    return (
      <Card state="success-slow" tone="info" title={t('success.slowTitle')} body={t('success.reportSlowBody')}>
        <Actions>
          <button type="button" className={primaryCls} onClick={() => setAttempt((n) => n + 1)}>{t('success.check')}</button>
          <a className={quietCls} href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </Actions>
      </Card>
    )
  }
  return (
    <Card state="success-done-report" tone="ok" title={t('success.reportDoneTitle', { count: formatNumber(count, lang) })} body={t('success.reportDoneBody', { months: formatNumber(PRICES.report.keptMonths, lang) })}>
      <Facts rows={[[t('facts.reports'), formatNumber(count, lang)]]} />
      <Actions>
        <button type="button" className={primaryCls} onClick={onOpenViewer}>{t('openViewer')}</button>
        <button type="button" className={quietCls} onClick={() => onNavigate('/dashboard')}>{t('account')}</button>
      </Actions>
      <p className="mt-4 text-[12.5px] text-[var(--text-dim)]"><WithdrawalLink /></p>
    </Card>
  )
}

function Portal({ t, getToken, fmt, setPlanCache, onOpenViewer, onNavigate }: {
  t: T; getToken: GetToken; fmt: Fmt; setPlanCache: SetPlanCache
  onOpenViewer: () => void; onNavigate: (p: string) => void
}) {
  const [out, setOut] = useState<{ outcome: PortalOutcome; sub: SubscriptionSummary | null } | 'loading' | 'failed'>('loading')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const token = await getToken()
      if (!token) { if (!cancelled) setOut('failed'); return }
      const [ent, sub] = await Promise.all([getEntitlement(token), getSubscription(token)])
      if (cancelled) return
      if (!ent.ok) { setOut('failed'); return }
      setPlanCache({ plan: ent.value.plan, planStatus: ent.value.planStatus })
      let before = null
      try { before = readPortalSnapshot(sessionStorage.getItem(PORTAL_SNAPSHOT_KEY)); sessionStorage.removeItem(PORTAL_SNAPSHOT_KEY) } catch { /* private mode */ }
      const s = sub.ok ? sub.value.subscription : null
      setOut({ outcome: describePortalReturn(before, s, ent.value, sub.ok), sub: s })
    })()
    return () => { cancelled = true }
  }, [getToken, setPlanCache])

  const manage = async () => {
    const token = await getToken(); if (!token) return
    setBusy(true); await openPortal(token); setBusy(false)
  }

  if (out === 'loading') return <Card state="portal-loading" tone="busy" title={t('portal.loading')} />
  if (out === 'failed') {
    return (
      <Card state="portal-failed" tone="warn" title={t('error.portalTitle')} body={t('error.portalBody')}>
        <Actions><button type="button" className={primaryCls} onClick={() => onNavigate('/dashboard')}>{t('account')}</button></Actions>
      </Card>
    )
  }
  const { outcome, sub } = out
  const price = priceLine(t, sub, fmt.money)
  const date = fmt.date(outcome.date)
  const map: Record<PortalOutcome['kind'], { tone: Tone; title: string; body: string }> = {
    active: { tone: 'ok', title: t('portal.active.title'), body: t('portal.active.body') },
    renewed: { tone: 'ok', title: t('portal.renewed.title'), body: t('portal.renewed.body') },
    cancel_scheduled: { tone: 'warn', title: t('portal.cancelScheduled.title'), body: t('portal.cancelScheduled.body') },
    changed: { tone: 'ok', title: t('portal.changed.title'), body: outcome.interval === 'year' ? t('portal.changed.year') : t('portal.changed.month') },
    past_due: { tone: 'danger', title: t('portal.pastDue.title'), body: t('portal.pastDue.body') },
    ended: { tone: 'info', title: t('portal.ended.title'), body: t('portal.ended.body') },
    none: { tone: 'info', title: t('portal.none.title'), body: t('portal.none.body') },
    updated: { tone: 'ok', title: t('portal.updated.title'), body: t('portal.updated.body') },
  }
  const view = map[outcome.kind]
  const dateRow: [string, string] | false = !!date && (
    outcome.kind === 'cancel_scheduled' ? [t('facts.end'), date]
      : outcome.kind === 'past_due' ? false
        : [t('facts.renewal'), date])
  return (
    <Card state={`portal-${outcome.kind}`} tone={view.tone} title={view.title} body={view.body}>
      <Facts rows={[price ? [t('facts.plan'), `Pro · ${price}`] : false, dateRow]} />
      <Actions>
        {outcome.kind === 'past_due' || outcome.kind === 'cancel_scheduled' ? (
          <button type="button" className={primaryCls} disabled={busy} onClick={() => void manage()}>{t('manage')}</button>
        ) : outcome.kind === 'ended' || outcome.kind === 'none' || outcome.kind === 'updated' ? (
          <button type="button" className={primaryCls} onClick={() => onNavigate('/dashboard')}>{t('account')}</button>
        ) : (
          <button type="button" className={primaryCls} onClick={onOpenViewer}>{t('openViewer')}</button>
        )}
        {outcome.kind === 'updated' && (
          <button type="button" className={quietCls} disabled={busy} onClick={() => void manage()}>{t('manage')}</button>
        )}
        {outcome.kind !== 'ended' && outcome.kind !== 'none' && outcome.kind !== 'updated' && (
          <button type="button" className={quietCls} onClick={() => onNavigate('/dashboard')}>{t('account')}</button>
        )}
      </Actions>
    </Card>
  )
}

function Canceled({ t, pricingHref, kind, onNavigate, onNavigateHome }: { t: T; pricingHref: string; kind: BuyPlan | null; onNavigate: (p: string) => void; onNavigateHome: () => void }) {
  // Back to the same choice (the buy page asks for sign-in if needed): never
  // a new Stripe session straight from here, so one click cannot pay twice.
  return (
    <Card state="canceled" tone="info" title={t('canceled.title')} body={t('canceled.body')}>
      <Actions>
        <button type="button" className={primaryCls} onClick={() => onNavigate(buyUrlAgain(kind))}>{t('retry')}</button>
        <a className={quietCls} href={pricingHref}>{t('pricing')}</a>
        <button type="button" className={quietCls} onClick={onNavigateHome}>{t('home')}</button>
      </Actions>
    </Card>
  )
}

function Failed({ t, from, kind, getToken, onNavigate }: { t: T; from: 'checkout' | 'portal' | null; kind: BuyPlan | null; getToken: GetToken | null; onNavigate: (p: string) => void }) {
  const [busy, setBusy] = useState(false)
  const portal = from === 'portal'
  const retry = async () => {
    if (!portal) { onNavigate(buyUrlAgain(kind)); return }
    const token = await getToken?.()
    if (!token) { onNavigate('/dashboard'); return }
    setBusy(true); await openPortal(token); setBusy(false)
  }
  return (
    <Card state="error" tone="danger" title={portal ? t('error.portalTitle') : t('error.title')} body={portal ? t('error.portalBody') : t('error.body')}>
      <Actions>
        <button type="button" className={primaryCls} disabled={busy} onClick={() => void retry()}>{t('retry')}</button>
        <button type="button" className={quietCls} onClick={() => onNavigate('/dashboard')}>{t('account')}</button>
      </Actions>
    </Card>
  )
}

function Disabled({ t, email: knownEmail, lang, kind, from, onNavigateHome }: { t: T; email: string | null; lang: string; kind: BuyPlan | null; from: 'checkout' | 'portal' | null; onNavigateHome: () => void }) {
  const [value, setValue] = useState(knownEmail ?? '')
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'failed'>('idle')
  const [saved, setSaved] = useState('')
  const locale = lang.slice(0, 2)
  useEffect(() => { if (knownEmail && !value) setValue(knownEmail) }, [knownEmail, value])

  // Clicking "Upgrade" already said "I want Pro": a signed-in buyer coming
  // from checkout joins the list once, without retyping the email (T-370).
  const auto = useRef(false)
  useEffect(() => {
    if (auto.current || from !== 'checkout' || !knownEmail) return
    auto.current = true
    setState('sending')
    void joinProWaitlist(knownEmail, locale).then((r) => {
      if (r === 'reserved') { setSaved(knownEmail); setState('done') } else setState('idle')
    })
  }, [from, knownEmail, locale])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const email = value.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setState('failed'); return }
    setState('sending')
    const r = knownEmail && email === knownEmail
      ? await joinProWaitlist(email, locale)
      : await subscribeEmail(email, PRO_WAITLIST_SOURCE, locale).then((x) => (x.ok || x.already ? 'reserved' : 'failed')).catch(() => 'failed' as const)
    if (r === 'reserved') { setSaved(email); setState('done') } else setState('failed')
  }

  return (
    <Card state="disabled" tone="info" title={t('disabled.title')} body={state === 'done' ? undefined : t('disabled.body', { plan: planName(kind ?? 'pro', lang) })}>
      {state === 'done' ? (
        <p role="status" className="mt-3 text-[14px] text-[var(--text)]">{t('disabled.done', { email: saved })}</p>
      ) : (
        <form className="mt-5 flex flex-col sm:flex-row gap-2" onSubmit={(e) => void submit(e)}>
          <label className="sr-only" htmlFor="billing-waitlist-email">{t('disabled.email')}</label>
          <input id="billing-waitlist-email" type="email" required autoComplete="email" value={value} placeholder={t('disabled.email')}
            onChange={(e) => { setValue(e.target.value); if (state === 'failed') setState('idle') }}
            className="flex-1 min-w-0 h-[40px] px-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] text-[14px] text-[var(--text)] focus:outline-none focus:border-[var(--accent)]" />
          <button type="submit" className={primaryCls} disabled={state === 'sending'}>{state === 'sending' ? t('disabled.sending') : t('disabled.submit')}</button>
        </form>
      )}
      {state === 'failed' && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{t('disabled.failed')}</p>}
      <Actions><button type="button" className={quietCls} onClick={onNavigateHome}>{t('home')}</button></Actions>
    </Card>
  )
}
