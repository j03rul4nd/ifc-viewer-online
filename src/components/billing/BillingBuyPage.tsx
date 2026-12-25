// ─── /billing/buy?plan=pro|project|report|api ─────────────────────────────────
// The one place a paid plan is bought: the /pricing/ cards, the dashboard and
// the return pages all link here. The buyer sees the exact price (VAT
// included), the founder offer when Stripe says it is still open, and leaves
// for Stripe Checkout with one click. Errors open /billing/return; "you
// already have it", "wait a moment" and "company needed" are said in place.
//
// Pro needs no account to pay (T-500): signed out, it is a guest checkout and
// /billing/return puts it on an account afterwards. With &go=1 payment opens by
// itself, once: the flag leaves the address first, so Back from Stripe lands on
// the card. All of this only while billing is on (isBillingEnabled).
//
// Lazy, same chunk and `billing` namespace as /billing/return. noindex.
// CLERK-FREE (I-1): session and token come from cloudAccountStore.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import {
  claimPurchase, getEntitlement, getFounderStatus, getGuestSession, type CheckoutOrder, type FounderStatus,
} from '../../lib/cloud/account-client'
import { startCheckout, startGuestCheckout, inPlaceNav, openPortal, finishPayment, type CheckoutOutcome } from '../../lib/billing/billing-actions'
import { billingBuyUrl, founderOffer, orderPrice, parseBuyParams, rememberOrder, wantsAutoStart } from '../../lib/billing/buy'
import { rememberBillingLang } from '../../lib/billing/billing-lang'
import { GUEST_CLAIM_URL } from '../../lib/billing/billing-return'
import { isBillingBuyPath } from '../../lib/billing/billing-paths'
import { forgetGuestPurchase, guestPurchaseIsOpen, noteGuestPurchase, readGuestPurchase } from '../../lib/billing/guest-purchase'
import { claimGuestPurchase, takeGuestSession } from '../../lib/billing/guest-claim'
import { isBillingEnabled } from '../../lib/cloud/pro-reserve'
import { conversionLimitValues, proConversionLive } from '../../lib/plans/conversion-limits'
import { PRICES, formatEur, formatNumber, planName } from '../../lib/pricing/plans'
import { founderOfferOpen } from '../../lib/pricing/founder-offer'
import { founderTerms } from '../../lib/pricing/founder-terms'
import { pricingPath } from '../../lib/pricing/pricing-paths'
import {
  isBotTraffic, trackCheckoutBlocked, trackCheckoutCompleted, trackCheckoutPageViewed, trackCheckoutSigninRequired,
  noteCheckoutSource, trackCheckoutStarted, trackGuestClaimed,
  type CheckoutInterval,
} from '../../lib/analytics'
import { Actions, Card, primaryCls, quietCls } from './billing-ui'
import WithdrawalLink from './WithdrawalLink'

const CONTACT_EMAIL = 'hola@ifcvieweronline.eu'

type T = (key: string, opts?: Record<string, unknown>) => string

interface Props {
  onNavigateHome: () => void
  onOpenViewer: () => void
  onNavigate: (path: string) => void
}

type Notice =
  | { kind: 'conflict' | 'company_required' | 'orgs_unavailable' | 'forbidden' | 'not_opened' | 'guest_limit' | 'payment_processing' | 'contact_support' | 'other_tab' | 'offer_ended' } | { kind: 'payment_pending'; payUrl: string | null }
  | { kind: 'rate_limited'; until: number | null }

const intervalOf = (o: CheckoutOrder): CheckoutInterval => (o.plan === 'report' ? 'once' : o.interval ?? 'month')

const linkCls = 'underline underline-offset-2 text-[var(--text-dim)] hover:text-[var(--text)]'
/** The long label wraps on a phone instead of leaving the card. */
const wrapCls = `${quietCls} !h-auto min-h-[40px] py-2 !whitespace-normal text-left`

const segCls = (on: boolean) =>
  `flex-1 h-[34px] px-3 rounded-[6px] text-[13px] font-medium ${on ? 'bg-[var(--bg)] text-[var(--text)] shadow-[0_0_0_1px_var(--border)]' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`

/** Take `go` out of the address. False when the browser refuses: then nothing may start by itself. */
function dropGo(): boolean {
  try {
    const p = new URLSearchParams(window.location.search)
    p.delete('go')
    history.replaceState(history.state, '', `${window.location.pathname}?${p.toString()}`)
    return !wantsAutoStart(window.location.search)
  } catch { return false }
}

function Segmented<V extends string>({ label, value, options, onChange }: {
  label: string; value: V; options: Array<{ value: V; label: string }>; onChange: (v: V) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="mt-5 flex gap-1 p-1 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2,var(--surface))]">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={segCls(value === o.value)} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** How long the session may take before a person can pay without it. */
export const SESSION_WAIT_MS = 4_000
/** go=1: how long to wait for the payment page before showing the card. */
export const AUTO_WAIT_MS = 8_000
/** Told to leave for Stripe and still here: the browser did not follow. */
const STILL_HERE_MS = 15_000

/** Pro bought on this device without an account: paid, opened a short while ago ('open'), opened before that, or nothing. */
const remembered = () => (guestPurchaseIsOpen() ? 'open' : readGuestPurchase())

/** Payment may open by itself here: billing on, asked for, a person, and no Pro that is or may be paid. */
const autoStarts = (search: string): boolean =>
  isBillingEnabled() && wantsAutoStart(search) && !isBotTraffic() && !['paid', 'open'].includes(remembered() ?? '')

export default function BillingBuyPage({ onNavigateHome, onNavigate }: Props) {
  const { t: tRaw, i18n } = useTranslation('billing')
  const t: T = useCallback((k, o) => tRaw(k as never, o as never) as unknown as string, [tRaw])
  const lang = i18n.language || 'en'
  const eur = useCallback((n: number) => formatEur(n, lang), [lang])

  const [order, setOrder] = useState<CheckoutOrder>(() => parseBuyParams(typeof window === 'undefined' ? '' : window.location.search))
  // go=1: 'wait' for the session, then 'opening' until Stripe or an answer. 'off' is the card.
  const [auto, setAuto] = useState<'off' | 'wait' | 'opening'>(() => (typeof window !== 'undefined' && autoStarts(window.location.search) ? 'wait' : 'off'))
  const autoStarted = useRef(false)
  useEffect(() => {
    const onPop = () => {
      setOrder(parseBuyParams(window.location.search))
      if (autoStarts(window.location.search)) { autoStarted.current = false; setAuto('wait') }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  // The URL follows the choice, so sign-in and reloads come back to it.
  const change = (next: CheckoutOrder) => {
    // Payment for the previous choice must not open now.
    if (calling.current) { calling.current.abort(); calling.current = null; setBusy(false) }
    setOrder(next); setNotice(null)
    try { history.replaceState(null, '', billingBuyUrl(next)) } catch { /* sandboxed */ }
  }

  const status = useCloudAccountStore((s) => s.status)
  const getToken = useCloudAccountStore((s) => s.getToken)

  const [founder, setFounder] = useState<FounderStatus | null>(null)
  useEffect(() => {
    let cancelled = false
    void getFounderStatus().then((f) => { if (!cancelled) setFounder(f) })
    return () => { cancelled = true }
  }, [])

  const [company, setCompany] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const mounted = useRef(true)
  const calling = useRef<AbortController | null>(null)
  // Set on mount too: StrictMode mounts, unmounts and mounts again.
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      // Really gone (not StrictMode's second mount): a late answer opens nothing.
      queueMicrotask(() => { if (!mounted.current) calling.current?.abort() })
    }
  }, [])

  // The account code may never load (blocked, offline): do not wait for it for ever.
  const [tired, setTired] = useState(false)
  useEffect(() => {
    if (status !== 'loading') return
    const id = setTimeout(() => setTired(true), SESSION_WAIT_MS)
    return () => clearTimeout(id)
  }, [status])
  const loading = status === 'loading' && !tired

  // Paid on this device without an account, here or in another tab.
  const [bought, setBought] = useState(remembered)
  useEffect(() => {
    const read = () => setBought(remembered())
    const events = ['storage', 'focus', 'pageshow'] as const
    for (const e of events) window.addEventListener(e, read)
    return () => { for (const e of events) window.removeEventListener(e, read) }
  }, [])

  // Rate limit: count the wait down, and keep the button off until it ends.
  const waitUntil = notice?.kind === 'rate_limited' ? notice.until : null
  useEffect(() => {
    if (!waitUntil) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [waitUntil])
  const waitLeft = waitUntil ? Math.max(0, Math.ceil((waitUntil - now) / 1000)) : 0

  const plan = planName(order.plan, lang)
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'; meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    const prevTitle = document.title
    document.title = t('buy.metaTitle', { plan })
    return () => { meta.remove(); document.title = prevTitle }
  }, [t, plan])

  const price = orderPrice(order)
  const offer = useMemo(() => founderOffer(order, founder), [order, founder])
  const mayHaveOffer = (order.plan === 'pro' || order.plan === 'project') && order.interval === 'year'
  // Announced everywhere until its day, but the server says no (its places are taken): say so beside the full price.
  const offerGone = mayHaveOffer && founder != null && !offer && founderOfferOpen()
  // Monthly Pro/Project while the offer is open: say yearly takes it.
  const yearlyOffer = useMemo(() => (
    (order.plan === 'pro' || order.plan === 'project') && order.interval === 'month'
      ? founderOffer({ ...order, interval: 'year' }, founder) : null
  ), [order, founder])

  const signInHref = `/sign-in?redirect_url=${encodeURIComponent(billingBuyUrl(order, { lang }))}`
  const signedIn = status === 'signed-in' && !!getToken
  const guest = (status === 'anonymous' || (status === 'loading' && tired)) && order.plan === 'pro' && isBillingEnabled()

  // Counted once per plan, and only when the session is known: while the
  // account code loads, a signed-in buyer would look signed out.
  const viewedPlan = useRef<string | null>(null)
  useEffect(() => noteCheckoutSource(new URLSearchParams(window.location.search).get('from')), [])
  useEffect(() => {
    if (status === 'loading' || viewedPlan.current === order.plan) return
    viewedPlan.current = order.plan
    trackCheckoutPageViewed({ plan: order.plan, interval: intervalOf(order), signed_in: signedIn })
  }, [status, signedIn, order])

  const goToSignIn = () => {
    trackCheckoutSigninRequired({ plan: order.plan })
    onNavigate(signInHref)
  }

  /** `auto`: payment opened by itself (go=1), and the page stops waiting when it fires. */
  const pay = async (auto?: AbortController) => {
    const ctl = auto ?? new AbortController()
    const { signal } = ctl
    if (busy || waitLeft > 0) return
    calling.current = ctl
    setBusy(true); setNotice(null)
    const token = guest ? null : await getToken?.()
    if (signal.aborted) return
    if (!guest && !token) {
      setBusy(false)
      if (auto) setAuto('off')
      else goToSignIn()
      return
    }
    rememberOrder(order)
    rememberBillingLang(lang) // what the checkout call sends
    trackCheckoutStarted({ plan: order.plan, interval: intervalOf(order), guest })
    const gone = () => !isBillingBuyPath(window.location.pathname)
    // A page that opens payment by itself was reached from one that announces the offer.
    const expectFounder = Boolean(offer) || (Boolean(auto) && mayHaveOffer && founderOfferOpen())
    const deps = auto ? { signal, gone, expectFounder, nav: inPlaceNav } : { signal, gone, expectFounder }
    const name = company.trim().slice(0, 120)
    const sent: CheckoutOrder = order.plan === 'project' && name ? { ...order, company: name } : order
    const out: CheckoutOutcome = token
      ? await startCheckout(token, sent, deps)
      : await startGuestCheckout(order.plan === 'pro' ? order.interval : 'year', deps)
    if (out.kind === 'abandoned') return // the card is already on screen
    // Before the mounted check: an error has already opened /billing/return.
    if (out.kind === 'redirected' && guest) noteGuestPurchase('started')
    if (out.kind !== 'redirected' && out.kind !== 'busy' && out.kind !== 'other_tab' && out.kind !== 'offer_ended') {
      trackCheckoutBlocked({ plan: order.plan, reason: out.kind === 'disabled' ? 'error' : out.kind === 'guest_limit' ? 'rate_limited' : out.kind })
    }
    if (!mounted.current) return
    // Paid before without an account: the return page claims it, with its own retry.
    if (out.kind === 'claim_available') { onNavigate(GUEST_CLAIM_URL); return }
    if (out.kind === 'redirected') return // leaving for Stripe: the button stays off
    setBusy(false)
    if (auto) {
      setAuto('off')
      if (out.kind === 'error' || out.kind === 'disabled') setNotice({ kind: 'not_opened' })
    }
    // The card now says the full price; paying it takes another click.
    if (out.kind === 'offer_ended') { setFounder({ open: false, remaining: 0, closesOn: '' }); setNotice({ kind: 'offer_ended' }) }
    else if (out.kind === 'conflict' || out.kind === 'company_required' || out.kind === 'orgs_unavailable' || out.kind === 'forbidden' || out.kind === 'guest_limit'
      || out.kind === 'payment_processing' || out.kind === 'contact_support' || out.kind === 'other_tab') setNotice({ kind: out.kind })
    else if (out.kind === 'payment_pending') setNotice(out)
    else if (out.kind === 'rate_limited') {
      const s = out.retryAfterSeconds && out.retryAfterSeconds > 0 ? Math.min(out.retryAfterSeconds, 600) : null
      setNow(Date.now()); setNotice({ kind: 'rate_limited', until: s ? Date.now() + s * 1000 : null })
    }
  }

  // An earlier payment decides: the pay button gives way to what that one needs.
  const earlier = notice?.kind === 'payment_pending' || notice?.kind === 'payment_processing' || notice?.kind === 'contact_support'
  // Already paid on this device: activating it comes first, paying again second.
  const memory = order.plan === 'pro' && isBillingEnabled() && !earlier ? bought : null
  const contact = <a className="underline hover:text-[var(--text)]" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>

  const [tab, setTab] = useState<'opened' | 'blocked' | null>(null)
  const [notYet, setNotYet] = useState(false)
  useEffect(() => { setTab(null); setNotYet(false) }, [notice])

  /** Is the earlier payment in? Claims it: this never opens a payment. */
  const checkPaid = async () => {
    if (busy) return
    setBusy(true); setNotYet(false)
    const out = await claimGuestPurchase({
      getToken: () => getToken?.() ?? Promise.resolve(null), claim: claimPurchase, getEntitlement, getSession: getGuestSession,
    }, { sessionId: takeGuestSession(), claimToken: null })
    if (out.kind === 'claimed') { forgetGuestPurchase(); trackGuestClaimed(); trackCheckoutCompleted({ plan: 'pro' }) }
    if (!mounted.current) return
    setBusy(false)
    if (out.kind === 'signed_out') { goToSignIn(); return }
    // The return page shows Pro active, or what to do about two subscriptions.
    if (out.kind === 'claimed' || out.kind === 'already_yours' || out.kind === 'conflict') { onNavigate(GUEST_CLAIM_URL); return }
    setNotYet(true)
  }

  const stopWaiting = useRef<(() => void) | null>(null)
  useEffect(() => {
    if (auto !== 'wait' || autoStarted.current) return
    if (status === 'loading') {
      const id = setTimeout(() => { dropGo(); setAuto('off') }, SESSION_WAIT_MS)
      return () => clearTimeout(id)
    }
    autoStarted.current = true
    // Back from Stripe opens this address again: without go it is only the card.
    if (!dropGo()) { setAuto('off'); return }
    setAuto('opening')
    const ctl = new AbortController()
    const slow = setTimeout(() => {
      ctl.abort()
      if (!mounted.current) return
      trackCheckoutBlocked({ plan: order.plan, reason: 'error' })
      setBusy(false); setAuto('off'); setNotice({ kind: 'not_opened' })
    }, AUTO_WAIT_MS)
    let still: ReturnType<typeof setTimeout> | null = null
    stopWaiting.current = () => { clearTimeout(slow); if (still) clearTimeout(still) }
    void pay(ctl).finally(() => {
      clearTimeout(slow)
      if (!ctl.signal.aborted && mounted.current) still = setTimeout(() => { setBusy(false); setAuto('off') }, STILL_HERE_MS)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, status])

  // Back from Stripe with the page kept in memory: the card, ready to use.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return
      stopWaiting.current?.()
      setBusy(false); setAuto('off'); setNotice(null)
    }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])

  const manage = async () => {
    const token = await getToken?.(); if (!token) return
    setBusy(true); await openPortal(token); if (mounted.current) setBusy(false)
  }

  // The monthly figure every other page gives for yearly billing.
  const perMonthYearly = order.plan === 'pro' && order.interval === 'year' ? PRICES.pro.perMonthYearly
    : order.plan === 'project' && order.interval === 'year' ? PRICES.project.perMonthYearly : null
  const unit = price.every === 'once' ? t('price.once', { amount: eur(price.amountEur) })
    : t(`price.${price.every}`, { amount: eur(price.amountEur) })

  // While payment opens by itself: what Stripe will charge, or nothing until it is known whether the founder offer applies.
  const charge = offer ? t('buy.founder.firstYear', { amount: eur(offer.firstYearEur), list: eur(offer.listEur) })
    : mayHaveOffer && !founder ? null : unit

  // Said before every payment, also the one that opens by itself: renewal, how to cancel, the 14 days.
  const conditions = (
    <div className="mt-4 flex flex-col gap-1.5 text-[12.5px] leading-relaxed text-[var(--text-dim)]" data-buy-conditions>
      {/* No amount while it opens and the founder offer is not known, as above. */}
      {price.every !== 'once' && <p>{auto !== 'off' && !charge ? t('buy.renews.auto') : t(`buy.renews.${price.every}`, { amount: eur(price.amountEur) })}</p>}
      <p>{order.plan === 'report' ? t('buy.secureOnce') : t('buy.secure')}</p>
      {(order.plan === 'pro' || order.plan === 'project') && (
        <p data-buy-limits>{t(`buy.limits.${order.plan}`, { ...conversionLimitValues(order.plan), soon: proConversionLive() ? '' : t('buy.limits.soon') })}</p>
      )}
      <p>{t('buy.withdraw')}{isBillingEnabled() && <> <WithdrawalLink /></>}</p>
    </div>
  )

  return (
    <div className="min-h-full flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="px-5 sm:px-8 h-14 flex items-center border-b border-[var(--border)]">
        <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome() }} className="text-[14px] font-semibold tracking-[-0.01em] hover:opacity-80">{t('brand')}</a>
      </header>
      <main className="flex-1 flex flex-col items-center justify-center px-5 py-12">
        {auto !== 'off' ? <Card state="buy-opening" tone="busy" title={t('buy.opening')} body={charge ?? ''}>{conditions}</Card> : <Card state={`buy-${order.plan}`} tone="info" title={t('buy.title', { plan })} body={t(`buy.intro.${order.plan}`)}>
          {(order.plan === 'pro' || order.plan === 'project') && (
            <Segmented label={t('buy.interval.label')} value={order.interval}
              options={[{ value: 'year', label: t('buy.interval.year') }, { value: 'month', label: t('buy.interval.month') }]}
              onChange={(v) => change({ ...order, interval: v })} />
          )}
          {order.plan === 'report' && (
            <Segmented label={t('buy.pack.label')} value={order.pack}
              options={[{ value: 'pack5', label: t('buy.pack.pack5', { n: 5 }) }, { value: 'single', label: t('buy.pack.single') }]}
              onChange={(v) => change({ ...order, pack: v })} />
          )}

          <div className="mt-5 rounded-[8px] border border-[var(--border)] px-4 py-4" data-buy-price>
            {offer ? (
              <>
                <p className="text-[12px] font-medium uppercase tracking-[0.04em] text-[var(--accent)]">{t('buy.founder.badge')}</p>
                <p className="mt-1 flex items-baseline gap-2 flex-wrap">
                  <span className="text-[26px] font-semibold tabular-nums tracking-[-0.02em]" data-first-year>{eur(offer.firstYearEur)}</span>
                  <s className="text-[15px] text-[var(--text-dim)] tabular-nums" data-list-price>{eur(offer.listEur)}</s>
                </p>
                <p className="mt-1 text-[13px] text-[var(--text)]">{t('buy.founder.firstYear', { amount: eur(offer.firstYearEur), list: eur(offer.listEur) })}</p>
                <p className="mt-2 text-[12.5px] text-[var(--text-dim)]" data-founder-line>
                  {founderTerms(lang, offer.closesOn).limit}
                </p>
              </>
            ) : (
              <p className="text-[22px] font-semibold tabular-nums tracking-[-0.02em]">{unit}</p>
            )}
            {offerGone && notice?.kind !== 'offer_ended' && (
              <p className="mt-1 text-[12.5px] text-[var(--text-dim)]" data-founder-gone>{t('buy.founder.notApplied', { amount: eur(price.amountEur) })}</p>
            )}
            {!offer && perMonthYearly != null && (
              <p className="mt-1 text-[12.5px] text-[var(--text-dim)]" data-per-month>{t('buy.perMonth', { amount: eur(perMonthYearly) })}</p>
            )}
            {!offer && price.twelveMonthlyEur != null && price.twelveMonthlyEur > price.amountEur && (
              <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{t('buy.saving', { amount: eur(price.twelveMonthlyEur) })}</p>
            )}
            {order.plan === 'api' && (
              <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{t('buy.apiChecks', { n: formatNumber(PRICES.api.includedChecks, lang), c: eur(PRICES.api.perCheck) })}</p>
            )}
            {order.plan === 'report' && (
              <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{t('buy.reportKept', { n: PRICES.report.keptMonths })}</p>
            )}
            {order.plan === 'project' && (
              <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{t('buy.seats', { n: PRICES.project.seats })}</p>
            )}
            {yearlyOffer && (
              <p className="mt-2 text-[12.5px] text-[var(--text-dim)]">
                <button type="button" className="underline hover:text-[var(--text)]" onClick={() => change({ ...order, interval: 'year' } as CheckoutOrder)}>
                  {t('buy.founder.monthlyHint', { pct: yearlyOffer.discountPct })}
                </button>
              </p>
            )}
          </div>

          {order.plan === 'project' && signedIn && (
            <div className="mt-4">
              <label htmlFor="buy-company" className="block text-[13px] text-[var(--text-dim)]">{t('buy.company')}</label>
              <input id="buy-company" type="text" autoComplete="organization" maxLength={120} value={company}
                onChange={(e) => { setCompany(e.target.value); if (notice?.kind === 'company_required') setNotice(null) }}
                aria-invalid={notice?.kind === 'company_required' || undefined}
                className="mt-1 w-full h-[40px] px-3 rounded-[8px] border border-[var(--border)] bg-[var(--bg)] text-[14px] focus:outline-none focus:border-[var(--accent)]" />
              <p className="mt-1 text-[12px] text-[var(--text-dim)]">{t('buy.companyHint')}</p>
            </div>
          )}

          {notice && (
            <div role="alert" data-buy-notice={notice.kind} className="mt-4 rounded-[8px] border border-[var(--border)] px-4 py-3 text-[13.5px]"
              style={{ borderColor: 'color-mix(in srgb, var(--warn) 40%, var(--border))' }}>
              {notice.kind === 'conflict' && (<>
                <p className="font-medium">{t('buy.conflict.title', { plan })}</p>
                <p className="mt-1 text-[var(--text-dim)]">{t('buy.conflict.body')}</p>
                <Actions><button type="button" className={quietCls} disabled={busy} onClick={() => void manage()}>{t('manage')}</button></Actions>
              </>)}
              {notice.kind === 'rate_limited' && (
                <p>{waitLeft > 0 ? t('buy.rateLimited', { seconds: waitLeft }) : t('buy.rateLimitedNoTime')}</p>
              )}
              {notice.kind === 'company_required' && <p>{t('buy.companyRequired')}</p>}
              {notice.kind === 'payment_pending' && (<>
                <p className="font-medium">{t('buy.pending.title')}</p>
                {!notice.payUrl ? <p className="mt-1 text-[var(--text-dim)]">{t('buy.support.body')} {contact}</p> : (<>
                  <p className="mt-1 text-[var(--text-dim)]">{t(tab === 'opened' ? 'buy.pending.opened' : tab === 'blocked' ? 'buy.pending.blocked' : 'buy.pending.body')}</p>
                  {tab === 'blocked' && <p className="mt-2"><a className="underline font-medium" data-buy-finish-link href={notice.payUrl} target="_blank" rel="noopener noreferrer">{t('buy.pending.cta')}</a></p>}
                  <Actions>
                    {tab !== 'blocked' && <button type="button" className={tab ? quietCls : primaryCls} data-buy-finish onClick={() => { if (notice.payUrl) setTab(finishPayment(notice.payUrl)) }}>{t('buy.pending.cta')}</button>}
                    {tab && <button type="button" className={primaryCls} data-buy-paid disabled={busy} aria-busy={busy || undefined} onClick={() => void checkPaid()}>{t('buy.pending.paid')}</button>}
                  </Actions>
                </>)}
              </>)}
              {notice.kind === 'payment_processing' && (<>
                <p className="font-medium">{t('buy.processing.title')}</p>
                <p className="mt-1 text-[var(--text-dim)]">{t('buy.processing.body')}</p>
                <Actions><button type="button" className={primaryCls} data-buy-recheck disabled={busy} aria-busy={busy || undefined} onClick={() => void checkPaid()}>{t('retry')}</button></Actions>
              </>)}
              {earlier && notYet && <p className="mt-3" data-buy-not-yet>{t('buy.pending.notYet')}</p>}
              {notice.kind === 'contact_support' && (<>
                <p className="font-medium">{t('buy.support.title')}</p>
                <p className="mt-1 text-[var(--text-dim)]">{t('buy.support.body')} {contact}</p>
              </>)}
              {notice.kind === 'offer_ended' && <p>{t('buy.founder.notApplied', { amount: eur(price.amountEur) })}</p>}
              {notice.kind === 'guest_limit' && <p>{t('buy.guestLimit')}</p>}
              {notice.kind === 'other_tab' && <p>{t('buy.otherTab')}</p>}
              {notice.kind === 'not_opened' && <p>{t('buy.notOpened')}</p>}
              {notice.kind === 'forbidden' && <p>{t('buy.forbidden')}</p>}
              {notice.kind === 'orgs_unavailable' && <p>{t('buy.orgsUnavailable')}</p>}
            </div>
          )}

          {memory === 'paid' && (
            <div data-buy-bought className="mt-4 rounded-[8px] border border-[var(--border)] px-4 py-3 text-[13.5px]">
              <p className="font-medium">{t('buy.bought.title')}</p>
              <p className="mt-1 text-[var(--text-dim)]">{t('buy.bought.body')}</p>
            </div>
          )}

          {conditions}
          <Actions>
            {memory === 'paid' && <button type="button" className={primaryCls} data-buy-activate onClick={() => onNavigate(GUEST_CLAIM_URL)}>{t('buy.bought.activate')}</button>}
            {earlier ? null : loading ? (
              <button type="button" className={primaryCls} disabled>{t('buy.pay')}</button>
            ) : signedIn || guest ? (
              <button type="button" className={memory === 'paid' ? quietCls : primaryCls} data-buy-pay disabled={busy || waitLeft > 0} aria-busy={busy || undefined} onClick={() => void pay()}>
                {busy ? t('buy.opening') : t('buy.pay')}
              </button>
            ) : (
              <a className={primaryCls} href={signInHref} onClick={(e) => { e.preventDefault(); goToSignIn() }}>{t('buy.signIn')}</a>
            )}
            {/* Opened but not known to be paid: most people only left Stripe. */}
            {(memory === 'open' || memory === 'started') && <button type="button" className={wrapCls} data-buy-activate onClick={() => onNavigate(GUEST_CLAIM_URL)}>{t('buy.bought.maybe')}</button>}
          </Actions>
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px]" data-buy-links>
            {guest && memory !== 'paid' && <a className={linkCls} href={signInHref} onClick={(e) => { e.preventDefault(); goToSignIn() }}>{t('buy.haveAccount')}</a>}
            <a className={linkCls} href={pricingPath(lang.slice(0, 2))}>{t('pricing')}</a>
          </p>
          {guest && <p className="mt-4 text-[13px] leading-relaxed text-[var(--text)]" data-guest-hint>{t('buy.guestHint')}</p>}
        </Card>}
        <div className="w-full max-w-[480px] px-1">
          <p className="mt-6 text-[12.5px] text-[var(--text-dim)]">
            {t('buy.questions')} <a className="underline hover:text-[var(--text)]" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </p>
        </div>
      </main>
    </div>
  )
}
