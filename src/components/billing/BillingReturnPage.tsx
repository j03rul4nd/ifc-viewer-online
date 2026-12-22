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
import { getEntitlement, getSubscription, type SubscriptionSummary } from '../../lib/cloud/account-client'
import {
  PORTAL_SNAPSHOT_KEY, describePortalReturn, parseReturnParams, readPortalSnapshot,
  waitForPaidPlan, type PortalOutcome,
} from '../../lib/billing/billing-return'
import { startCheckout, openPortal } from '../../lib/billing/billing-actions'
import { joinProWaitlist, PRO_WAITLIST_SOURCE } from '../../lib/cloud/pro-reserve'
import { subscribeEmail } from '../../lib/subscribe'
import { pricingPath } from '../../lib/pricing/pricing-paths'
import { trackCheckoutCompleted } from '../../lib/analytics'

const CONTACT_EMAIL = 'hola@ifcvieweronline.eu'

type T = (key: string, opts?: Record<string, unknown>) => string

interface Props {
  onNavigateHome: () => void
  onOpenViewer: () => void
  /** SPA navigation (pushState + route) for /dashboard and /sign-in. */
  onNavigate: (path: string) => void
}

// ── building blocks ───────────────────────────────────────────────────────────

const btnBase = 'inline-flex items-center justify-center gap-1.5 h-[40px] px-4 rounded-[8px] text-[13.5px] font-medium whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]'
const primaryCls = `${btnBase} bg-[var(--accent)] text-[var(--accent-contrast)] hover:brightness-90`
const quietCls = `${btnBase} border border-[var(--border)] text-[var(--text)] hover:bg-[var(--surface-2,var(--surface))]`

type Tone = 'ok' | 'warn' | 'danger' | 'info' | 'busy'
const TONE_COLOR: Record<Tone, string> = { ok: 'var(--ok)', warn: 'var(--warn)', danger: 'var(--danger)', info: 'var(--text-dim)', busy: 'var(--accent)' }

function Mark({ tone }: { tone: Tone }) {
  const color = TONE_COLOR[tone]
  return (
    <span aria-hidden className="inline-flex items-center justify-center w-10 h-10 rounded-full mb-5"
      style={{ background: `color-mix(in srgb, ${color} 12%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 35%, var(--border))` }}>
      {tone === 'busy' ? (
        <span className="w-4 h-4 rounded-full border-2 animate-spin" style={{ borderColor: `${color} transparent ${color} ${color}` }} />
      ) : tone === 'ok' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      ) : tone === 'info' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round"><path d="M12 11v6M12 7.5v.01" /></svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round"><path d="M12 7v6M12 16.5v.01" /></svg>
      )}
    </span>
  )
}

function Card({ tone, title, body, children, state }: { tone: Tone; title: string; body?: React.ReactNode; children?: React.ReactNode; state: string }) {
  return (
    <section data-billing-state={state} aria-live="polite"
      className="w-full max-w-[480px] rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-6 sm:px-8 py-8">
      <Mark tone={tone} />
      <h1 className="text-[21px] sm:text-[23px] font-semibold tracking-[-0.015em] leading-tight">{title}</h1>
      {body && <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-dim)]">{body}</p>}
      {children}
    </section>
  )
}

function Actions({ children }: { children: React.ReactNode }) {
  return <div className="mt-6 flex flex-wrap gap-2">{children}</div>
}

function Facts({ rows }: { rows: Array<[string, string] | null | false> }) {
  const list = rows.filter(Boolean) as Array<[string, string]>
  if (!list.length) return null
  return (
    <ul className="mt-5 rounded-[8px] border border-[var(--border)] divide-y divide-[var(--border)] text-[13.5px]">
      {list.map(([k, v]) => (
        <li key={k} className="flex items-center justify-between gap-4 px-4 py-2.5">
          <span className="text-[var(--text-dim)]">{k}</span>
          <span className="font-medium tabular-nums text-right">{v}</span>
        </li>
      ))}
    </ul>
  )
}

// ── helpers ──────────────────────────────────────────────────────────────────

function useFormatters(lang: string) {
  return useMemo(() => {
    const date = (iso: string | null) => {
      if (!iso) return null
      try { return new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }) } catch { return iso.slice(0, 10) }
    }
    const money = (minor: number | null, currency: string | null) => {
      if (minor == null || !currency) return null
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

export default function BillingReturnPage({ onNavigateHome, onOpenViewer, onNavigate }: Props) {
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
    if (params.status === 'canceled') return <Canceled t={t} pricingHref={pricingHref} getToken={getToken} onNavigateHome={onNavigateHome} />
    if (params.status === 'error') return <Failed t={t} from={params.from} getToken={getToken} onNavigate={onNavigate} pricingHref={pricingHref} />
    if (params.status === 'disabled') return <Disabled t={t} email={email} lang={lang} from={params.from} onNavigateHome={onNavigateHome} />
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
      return <Success t={t} org={params.org} getToken={getToken} fmt={fmt} setPlanCache={setPlanCache} onOpenViewer={onOpenViewer} onNavigate={onNavigate} />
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

function Success({ t, org, getToken, fmt, setPlanCache, onOpenViewer, onNavigate }: {
  t: T; org: string | null; getToken: GetToken; fmt: Fmt; setPlanCache: SetPlanCache
  onOpenViewer: () => void; onNavigate: (p: string) => void
}) {
  const [phase, setPhase] = useState<'checking' | 'done' | 'slow'>('checking')
  const [sub, setSub] = useState<SubscriptionSummary | null>(null)
  const [attempt, setAttempt] = useState(0)
  const tracked = useRef(false)

  useEffect(() => {
    let cancelled = false
    setPhase('checking')
    void (async () => {
      const out = await waitForPaidPlan({ getToken, getEntitlement, cancelled: () => cancelled }, { org })
      if (cancelled) return
      if (out.kind === 'active') {
        setPlanCache({ plan: out.entitlement.plan, planStatus: out.entitlement.planStatus })
        if (!tracked.current) { tracked.current = true; trackCheckoutCompleted({ plan: out.entitlement.plan }) }
        setPhase('done')
        const token = await getToken()
        const s = token ? await getSubscription(token) : null
        if (!cancelled && s?.ok) setSub(s.value.subscription)
      } else {
        setPhase('slow')
      }
    })()
    return () => { cancelled = true }
  }, [attempt, getToken, org, setPlanCache])

  if (phase === 'checking') return <Card state="success-checking" tone="busy" title={t('success.checkingTitle')} body={t('success.checkingBody')} />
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
  return (
    <Card state="success-done" tone="ok" title={t('success.doneTitle')} body={t('success.doneBody')}>
      <Facts rows={[price ? [t('facts.plan'), `Pro · ${price}`] : false, renews ? [t('facts.renewal'), renews] : false]} />
      <Actions>
        <button type="button" className={primaryCls} onClick={onOpenViewer}>{t('openViewer')}</button>
        <button type="button" className={quietCls} onClick={() => onNavigate('/dashboard')}>{t('account')}</button>
      </Actions>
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

function Canceled({ t, pricingHref, getToken, onNavigateHome }: { t: T; pricingHref: string; getToken: GetToken | null; onNavigateHome: () => void }) {
  const [busy, setBusy] = useState(false)
  const retry = async () => {
    const token = await getToken?.()
    if (!token) { window.location.href = pricingHref; return }
    setBusy(true); await startCheckout(token, { plan: 'pro', interval: 'month' }); setBusy(false)
  }
  return (
    <Card state="canceled" tone="info" title={t('canceled.title')} body={t('canceled.body')}>
      <Actions>
        <a className={primaryCls} href={pricingHref}>{t('pricing')}</a>
        <button type="button" className={quietCls} disabled={busy} onClick={() => void retry()}>{t('retry')}</button>
        <button type="button" className={quietCls} onClick={onNavigateHome}>{t('home')}</button>
      </Actions>
    </Card>
  )
}

function Failed({ t, from, getToken, onNavigate, pricingHref }: { t: T; from: 'checkout' | 'portal' | null; getToken: GetToken | null; onNavigate: (p: string) => void; pricingHref: string }) {
  const [busy, setBusy] = useState(false)
  const portal = from === 'portal'
  const retry = async () => {
    const token = await getToken?.()
    if (!token) { if (portal) onNavigate('/dashboard'); else window.location.href = pricingHref; return }
    setBusy(true)
    if (portal) await openPortal(token)
    else await startCheckout(token, { plan: 'pro', interval: 'month' })
    setBusy(false)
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

function Disabled({ t, email: knownEmail, lang, from, onNavigateHome }: { t: T; email: string | null; lang: string; from: 'checkout' | 'portal' | null; onNavigateHome: () => void }) {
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
    <Card state="disabled" tone="info" title={t('disabled.title')} body={state === 'done' ? undefined : t('disabled.body')}>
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
