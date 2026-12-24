// ─── /billing/buy?plan=pro|project|report|api ─────────────────────────────────
// The one place a paid plan is bought: the /pricing/ cards, the dashboard and
// the return pages all link here. The buyer sees the exact price (VAT
// included), the founder offer when Stripe says it is still open, and leaves
// for Stripe Checkout with one click. Errors open /billing/return; "you
// already have it", "wait a moment" and "company needed" are said in place.
//
// Lazy, same chunk and `billing` namespace as /billing/return. noindex.
// CLERK-FREE (I-1): session and token come from cloudAccountStore.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { getFounderStatus, type CheckoutOrder, type FounderStatus } from '../../lib/cloud/account-client'
import { startCheckout, openPortal, type CheckoutOutcome } from '../../lib/billing/billing-actions'
import { billingBuyUrl, founderOffer, formatClosesOn, orderPrice, parseBuyParams } from '../../lib/billing/buy'
import { PRICES, formatEur, formatNumber, planName } from '../../lib/pricing/plans'
import { MAX_PROJECTS_ONLINE } from '../../lib/pricing/checkout'
import { pricingPath } from '../../lib/pricing/pricing-paths'
import {
  trackCheckoutBlocked, trackCheckoutPageViewed, trackCheckoutSigninRequired, trackCheckoutStarted,
  type CheckoutInterval,
} from '../../lib/analytics'
import { Actions, Card, primaryCls, quietCls } from './billing-ui'

const CONTACT_EMAIL = 'hola@ifcvieweronline.eu'

type T = (key: string, opts?: Record<string, unknown>) => string

interface Props {
  onNavigateHome: () => void
  onOpenViewer: () => void
  onNavigate: (path: string) => void
}

type Notice =
  | { kind: 'conflict' | 'company_required' | 'orgs_unavailable' | 'forbidden' }
  | { kind: 'rate_limited'; until: number | null }

const intervalOf = (o: CheckoutOrder): CheckoutInterval => (o.plan === 'report' ? 'once' : o.interval ?? 'month')

const segCls = (on: boolean) =>
  `flex-1 h-[34px] px-3 rounded-[6px] text-[13px] font-medium ${on ? 'bg-[var(--bg)] text-[var(--text)] shadow-[0_0_0_1px_var(--border)]' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`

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

export default function BillingBuyPage({ onNavigateHome, onNavigate }: Props) {
  const { t: tRaw, i18n } = useTranslation('billing')
  const t: T = useCallback((k, o) => tRaw(k as never, o as never) as unknown as string, [tRaw])
  const lang = i18n.language || 'en'
  const eur = useCallback((n: number) => formatEur(n, lang), [lang])

  const [order, setOrder] = useState<CheckoutOrder>(() => parseBuyParams(typeof window === 'undefined' ? '' : window.location.search))
  useEffect(() => {
    const onPop = () => setOrder(parseBuyParams(window.location.search))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  // The URL follows the choice, so sign-in and reloads come back to it.
  const change = (next: CheckoutOrder) => {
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
  // Set on mount too: StrictMode mounts, unmounts and mounts again.
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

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
  // Monthly Pro/Project while the offer is open: say yearly takes it.
  const yearlyOffer = useMemo(() => (
    (order.plan === 'pro' || order.plan === 'project') && order.interval === 'month'
      ? founderOffer({ ...order, interval: 'year' }, founder) : null
  ), [order, founder])

  const signInHref = `/sign-in?redirect_url=${encodeURIComponent(billingBuyUrl(order))}`
  const signedIn = status === 'signed-in' && !!getToken

  // Counted once per plan, and only when the session is known: while the
  // account code loads, a signed-in buyer would look signed out.
  const viewedPlan = useRef<string | null>(null)
  useEffect(() => {
    if (status === 'loading' || viewedPlan.current === order.plan) return
    viewedPlan.current = order.plan
    trackCheckoutPageViewed({ plan: order.plan, interval: intervalOf(order), signed_in: signedIn })
  }, [status, signedIn, order])

  const goToSignIn = () => {
    trackCheckoutSigninRequired({ plan: order.plan })
    onNavigate(signInHref)
  }

  const pay = async () => {
    if (busy || waitLeft > 0) return
    const token = await getToken?.()
    if (!token) { goToSignIn(); return }
    setBusy(true); setNotice(null)
    trackCheckoutStarted({ plan: order.plan, interval: intervalOf(order) })
    const name = company.trim().slice(0, 120)
    const sent: CheckoutOrder = order.plan === 'project' && name ? { ...order, company: name } : order
    const out: CheckoutOutcome = await startCheckout(token, sent)
    // Before the mounted check: an error has already opened /billing/return.
    if (out.kind !== 'redirected' && out.kind !== 'busy') {
      trackCheckoutBlocked({ plan: order.plan, reason: out.kind === 'disabled' ? 'error' : out.kind })
    }
    if (!mounted.current) return
    if (out.kind === 'redirected') return // leaving for Stripe: the button stays off
    setBusy(false)
    if (out.kind === 'conflict' || out.kind === 'company_required' || out.kind === 'orgs_unavailable' || out.kind === 'forbidden') setNotice({ kind: out.kind })
    else if (out.kind === 'rate_limited') {
      const s = out.retryAfterSeconds && out.retryAfterSeconds > 0 ? Math.min(out.retryAfterSeconds, 600) : null
      setNow(Date.now()); setNotice({ kind: 'rate_limited', until: s ? Date.now() + s * 1000 : null })
    }
  }

  const manage = async () => {
    const token = await getToken?.(); if (!token) return
    setBusy(true); await openPortal(token); if (mounted.current) setBusy(false)
  }

  const unit = price.every === 'once' ? t('price.once', { amount: eur(price.amountEur) })
    : t(`price.${price.every}`, { amount: eur(price.amountEur) })

  return (
    <div className="min-h-full flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="px-5 sm:px-8 h-14 flex items-center border-b border-[var(--border)]">
        <a href="/" onClick={(e) => { e.preventDefault(); onNavigateHome() }} className="text-[14px] font-semibold tracking-[-0.01em] hover:opacity-80">{t('brand')}</a>
      </header>
      <main className="flex-1 flex flex-col items-center justify-center px-5 py-12">
        <Card state={`buy-${order.plan}`} tone="info" title={t('buy.title', { plan })} body={t(`buy.intro.${order.plan}`)}>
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
          {order.plan === 'project' && (
            <div className="mt-4 flex items-center justify-between gap-4">
              <label htmlFor="buy-projects" className="text-[13.5px] text-[var(--text-dim)]">{t('buy.projects')}</label>
              <div className="flex items-center gap-1">
                <button type="button" aria-label="−" className={`${quietCls} !h-[34px] !px-3`} disabled={order.projects <= 1} onClick={() => change({ ...order, projects: order.projects - 1 })}>−</button>
                <input id="buy-projects" type="number" inputMode="numeric" min={1} max={MAX_PROJECTS_ONLINE} value={order.projects}
                  onChange={(e) => change({ ...order, projects: Math.min(MAX_PROJECTS_ONLINE, Math.max(1, Math.round(Number(e.target.value) || 1))) })}
                  className="w-14 h-[34px] text-center rounded-[8px] border border-[var(--border)] bg-[var(--bg)] text-[14px] tabular-nums" />
                <button type="button" aria-label="+" className={`${quietCls} !h-[34px] !px-3`} disabled={order.projects >= MAX_PROJECTS_ONLINE} onClick={() => change({ ...order, projects: order.projects + 1 })}>+</button>
              </div>
            </div>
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
                  {t('buy.founder.line', { pct: offer.discountPct, left: formatNumber(offer.remaining, lang), total: formatNumber(offer.total, lang), date: formatClosesOn(offer.closesOn, lang) })}
                </p>
              </>
            ) : (
              <p className="text-[22px] font-semibold tabular-nums tracking-[-0.02em]">{unit}</p>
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
              {notice.kind === 'forbidden' && <p>{t('buy.forbidden')}</p>}
              {notice.kind === 'orgs_unavailable' && <p>{t('buy.orgsUnavailable')}</p>}
            </div>
          )}

          <Actions>
            {status === 'loading' ? (
              <button type="button" className={primaryCls} disabled>{t('buy.continue')}</button>
            ) : signedIn ? (
              <button type="button" className={primaryCls} data-buy-pay disabled={busy || waitLeft > 0} aria-busy={busy || undefined} onClick={() => void pay()}>
                {busy ? t('buy.opening') : t('buy.continue')}
              </button>
            ) : (
              <a className={primaryCls} href={signInHref} onClick={(e) => { e.preventDefault(); goToSignIn() }}>{t('buy.signIn')}</a>
            )}
            <a className={quietCls} href={pricingPath(lang.slice(0, 2))}>{t('pricing')}</a>
          </Actions>
          <p className="mt-4 text-[12px] leading-relaxed text-[var(--text-dim)]">
            {order.plan === 'report' ? t('buy.secureOnce') : t('buy.secure')}
          </p>
        </Card>
        <div className="w-full max-w-[480px] px-1">
          <p className="mt-6 text-[12.5px] text-[var(--text-dim)]">
            {t('buy.questions')} <a className="underline hover:text-[var(--text)]" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </p>
        </div>
      </main>
    </div>
  )
}
