// ─── AccountModal ─────────────────────────────────────────────────────────────
// The account surface (F2): sign-in / sign-out, plan + billing, and API keys.
// Loaded lazily (vendor-auth chunk) from the Toolbar entry point — the
// anonymous bundle never contains this file or @clerk/*.
//
//  · Anonymous  → Clerk <SignIn> embedded (S-1 scenario A: works under COEP).
//  · Signed in  → plan card (checkout/portal by full-page redirect, never
//    embedded Stripe), API keys with show-once secret, sign-out.
//
// All server calls go through account-client (Result, never throw); every
// failure degrades to a visible, translated state — no blank panels.

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { SignIn, useClerk } from '@clerk/react'
import { useCloudAccountStore, openFeatureRequest } from '../../stores/cloudAccountStore'
import { useEntitlement } from '../../hooks/useEntitlement'
import {
  createApiKey, getEntitlement,
  listApiKeys, revokeApiKey, listCertificates,
  getBranding, putBranding, deleteBranding, MAX_LOGO_BYTES,
  type ApiKeySummary, type CreatedApiKey, type HistoryCertificate,
} from '../../lib/cloud/account-client'
import { isCloudEnabled } from '../../lib/cloud/api-client'

import { toast } from '../../stores/toastStore'
import { authAppearance } from './authAppearance'
import { useTheme } from '../../theme'
import { SheetGrip } from '../mobile/SheetGrip'
import { isBillingEnabled } from '../../lib/cloud/pro-reserve'
import { openPortal } from '../../lib/billing/billing-actions'
import WithdrawalLink from '../billing/WithdrawalLink'
import { goToBillingBuy } from '../../lib/billing/buy'
import { PRICES, formatEur } from '../../lib/pricing/plans'
import PastDueBanner from './PastDueBanner'
import { ProReserveBlock, WelcomeCard, useFirstWelcome } from './ProReserve'

interface AccountModalProps {
  onClose: () => void
}

type KeysState =
  | { phase: 'loading' }
  | { phase: 'error'; code: string }
  | { phase: 'ready'; keys: ApiKeySummary[] }

type HistoryState =
  | { phase: 'loading' }
  | { phase: 'error' }
  | { phase: 'ready'; items: HistoryCertificate[] }

type BrandingState =
  | { phase: 'loading' }
  | { phase: 'error' }
  | { phase: 'ready'; logo: string | null }

/** Mirrors the Worker's write-side allowlist (png/jpeg/webp — never svg). */
const LOGO_MIME = /^image\/(png|jpeg|webp)$/

export default function AccountModal({ onClose }: AccountModalProps) {
  const { t, i18n } = useTranslation('pro')
  const eur = (n: number) => formatEur(n, i18n.language || 'en')
  // Clerk widgets need concrete colours: follow the resolved theme.
  const light = useTheme().resolvedTheme === 'light'
  const status = useCloudAccountStore((s) => s.status)
  const email = useCloudAccountStore((s) => s.email)
  const getToken = useCloudAccountStore((s) => s.getToken)
  const signOut = useCloudAccountStore((s) => s.signOut)
  const entitlement = useEntitlement()
  const clerk = useClerk()

  // Where the user already is — Clerk's post-auth "redirect" goes right back
  // here (via the SPA router in main.tsx), so signing in never moves them.
  // Captured once: the Clerk flow itself mutates location.hash mid-process.
  const [returnUrl] = useState(() => window.location.pathname + window.location.search)

  // Organic welcome: when the embedded flow completes while the modal is open,
  // greet and let the same modal flip to the account view — no reload, no
  // navigation, no "sign in again".
  const prevStatus = useRef(status)
  useEffect(() => {
    if (prevStatus.current === 'anonymous' && status === 'signed-in') {
      toast(t('welcome'), 'success', { duration: 5000 })
    }
    prevStatus.current = status
  }, [status, t])

  const [keys, setKeys] = useState<KeysState>({ phase: 'loading' })
  const [newKey, setNewKey] = useState<CreatedApiKey | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [history, setHistory] = useState<HistoryState>({ phase: 'loading' })
  const [branding, setBranding] = useState<BrandingState>({ phase: 'loading' })
  // Billing off (flag unset, or the Worker said so): reserve Pro, never a toast.
  const [billingOff] = useState(() => !isBillingEnabled())
  const firstWelcome = useFirstWelcome()
  const [welcomeDismissed, setWelcomeDismissed] = useState(false)
  const showWelcome = firstWelcome && !welcomeDismissed

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose])

  const loadKeys = useCallback(async () => {
    const token = await getToken?.()
    if (!token) return
    const r = await listApiKeys(token)
    setKeys(r.ok ? { phase: 'ready', keys: r.value.keys } : { phase: 'error', code: r.error.code })
  }, [getToken])

  const loadHistory = useCallback(async () => {
    const token = await getToken?.()
    if (!token) return
    const r = await listCertificates(token)
    setHistory(r.ok ? { phase: 'ready', items: r.value.certificates } : { phase: 'error' })
  }, [getToken])

  const loadBranding = useCallback(async () => {
    const token = await getToken?.()
    if (!token) return
    const r = await getBranding(token)
    setBranding(r.ok ? { phase: 'ready', logo: r.value.logo } : { phase: 'error' })
  }, [getToken])

  // On open with a session: refresh the plan truth + load keys + history.
  useEffect(() => {
    if (status !== 'signed-in') return
    void entitlement.refresh()
    void loadKeys()
    void loadHistory()
    void loadBranding()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  const handleLogoFile = async (file: File) => {
    if (!LOGO_MIME.test(file.type)) {
      toast(t('branding.badType'), 'warning')
      return
    }
    if (file.size > MAX_LOGO_BYTES) {
      toast(t('branding.tooBig', { kb: Math.round(MAX_LOGO_BYTES / 1024) }), 'warning')
      return
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => reject(new Error('read failed'))
      reader.readAsDataURL(file)
    }).catch(() => null)
    if (!dataUrl) {
      toast(t('errors.generic'), 'error')
      return
    }
    const token = await getToken?.()
    if (!token) return
    setBusy('logo')
    const r = await putBranding(token, dataUrl)
    setBusy(null)
    if (r.ok) {
      setBranding({ phase: 'ready', logo: dataUrl })
    } else if (r.error.code === 'upgrade_required') {
      toast(t('branding.needsPro'), 'warning', { duration: 6000 })
    } else {
      toast(t('errors.generic'), 'error')
    }
  }

  const handleRemoveLogo = async () => {
    const token = await getToken?.()
    if (!token) return
    setBusy('logo')
    const r = await deleteBranding(token)
    setBusy(null)
    if (r.ok) setBranding({ phase: 'ready', logo: null })
    else toast(t('errors.generic'), 'error')
  }

  const handleCreateKey = async () => {
    const token = await getToken?.()
    if (!token) return
    setBusy('create')
    const r = await createApiKey(token)
    setBusy(null)
    if (r.ok) {
      setNewKey(r.value)
      void loadKeys()
    } else if (r.error.code === 'quota_exceeded') {
      toast(t('keys.quota'), 'warning', { duration: 6000 })
    } else {
      toast(t('errors.generic'), 'error')
    }
  }

  const handleRevoke = async (id: string) => {
    const token = await getToken?.()
    if (!token) return
    setBusy(id)
    const r = await revokeApiKey(token, id)
    setBusy(null)
    if (r.ok) {
      if (newKey?.id === id) setNewKey(null)
      void loadKeys()
    } else {
      toast(t('errors.generic'), 'error')
    }
  }

  const handleCheckout = (interval: 'month' | 'year') => {
    // Payment opens by itself; the buy page handles every other answer
    // (already on Pro, wait, payments off, errors).
    onClose()
    goToBillingBuy({ plan: 'pro', interval }, { go: true })
  }

  const handlePortal = async () => {
    const token = await getToken?.()
    if (!token) return
    setBusy('portal')
    await openPortal(token)
    setBusy(null)
  }

  // Payment failed: the banner names the last day of grace (Worker truth).
  const [graceUntil, setGraceUntil] = useState<string | null>(null)
  useEffect(() => {
    if (entitlement.status !== 'past_due' || !getToken) return
    let cancelled = false
    void getToken().then((token) => (token ? getEntitlement(token) : null)).then((r) => {
      if (!cancelled && r?.ok) setGraceUntil(r.value.graceUntil)
    })
    return () => { cancelled = true }
  }, [entitlement.status, getToken])

  const copyKey = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* key stays visible and selectable */ }
  }

  const smallBtn =
    'h-7 px-2.5 rounded-lg text-[11px] font-medium border border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed'

  return createPortal(
    <div className="m-sheet-host fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[var(--overlay)] [[data-theme=dark]_&]:backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog" aria-modal="true" aria-label={t('title')}
        className="m-sheet relative z-[81] w-[460px] max-w-full max-h-[calc(100dvh-3rem)] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] [[data-theme=dark]_&]:border-[var(--border-strong)] [[data-theme=dark]_&]:shadow-[var(--shadow)] overflow-hidden flex flex-col"
      >
        {/* Decorative accent glow (Apple-style soft light behind the header) */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-40"
          aria-hidden
          style={{ background: 'radial-gradient(90% 100% at 50% 0%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 72%)' }}
        />

        <SheetGrip onClose={onClose} />
        {/* Header */}
        <div className="relative flex items-center justify-between px-4 py-3 border-b border-[var(--border)] shrink-0">
          <span className="text-[13px] font-semibold text-[var(--text)]">{t('title')}</span>
          <button onClick={onClose} className="w-6 h-6 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] transition-colors" aria-label={t('close')}>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M1 1l8 8M9 1L1 9"/></svg>
          </button>
        </div>

        <div className="relative overflow-y-auto flex-1 px-4 py-4 flex flex-col gap-4">
          {status !== 'signed-in' ? (
            /* ── Anonymous: embedded Clerk sign-in (S-1 scenario A) ─────────── */
            <div className="flex flex-col items-center gap-3">
              <p className="text-[12px] text-[var(--text-muted)] leading-snug self-start">{t('signInIntro')}</p>
              <p className="text-[12px] text-[var(--text-muted)] leading-snug self-start">{t('legacy.signInHint')}</p>
              {/* Combined sign-in-or-up, completing IN PLACE: the fallback
                  "redirect" is the URL the user is already on (SPA-routed by
                  main.tsx, so nothing reloads); OAuth is redirect-mode because
                  COOP kills popups (S-1 caveat). Themed to sit on the modal
                  glass (dark) via the shared appearance. */}
              <SignIn
                routing="hash"
                withSignUp
                oauthFlow="redirect"
                fallbackRedirectUrl={returnUrl}
                appearance={authAppearance(light)}
              />
            </div>
          ) : (
            <>
              {/* ── Identity ─────────────────────────────────────────────────── */}
              <section className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] text-[var(--text)] truncate">{email ?? t('signedIn')}</p>
                  <p className="text-[10px] text-[var(--text-muted)]">{t('signedInHint')}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {/* Full-page dashboard — pushState + popstate so App's router
                      picks up /dashboard without this lazy chunk importing it. */}
                  <button
                    onClick={() => {
                      window.history.pushState(null, '', '/dashboard')
                      window.dispatchEvent(new PopStateEvent('popstate'))
                      onClose()
                    }}
                    className={smallBtn}
                  >
                    {t('dashboard.title')}
                  </button>
                  {/* Clerk's UserProfile opens as an in-app modal (password, email,
                      delete account → GDPR webhook) — no portal redirect needed. */}
                  <button onClick={() => clerk.openUserProfile()} className={smallBtn}>
                    {t('manageProfile')}
                  </button>
                  <button onClick={() => void signOut?.()} className={smallBtn}>{t('signOut')}</button>
                </div>
              </section>

              {showWelcome && (
                <WelcomeCard
                  showReserve={entitlement.plan === 'free' && billingOff}
                  onDismiss={() => setWelcomeDismissed(true)}
                  onCall={() => {
                    window.history.pushState(null, '', '/call')
                    window.dispatchEvent(new PopStateEvent('popstate'))
                    onClose()
                  }}
                />
              )}

              {/* ── Request a feature ────────────────────────────────────────── */}
              <section className="rounded-xl border border-[color-mix(in_srgb,var(--accent)_40%,transparent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-[var(--text)]">{t('requests.entryTitle')}</p>
                  <p className="text-[11px] leading-snug text-[var(--text-faint)]">{t('requests.entryHint')}</p>
                </div>
                <button onClick={() => { onClose(); openFeatureRequest('account') }} className={`shrink-0 ${smallBtn}`}>
                  {t('requests.entryCta')}
                </button>
              </section>

              {/* ── Plan / billing ───────────────────────────────────────────── */}
              <section className="rounded-xl border border-[var(--border)] p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{t('plan.title')}</span>
                  <span
                    className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase"
                    style={entitlement.plan === 'free'
                      ? { background: 'var(--surface-2)', color: 'var(--text-muted)' }
                      : { background: 'color-mix(in srgb, var(--accent) 15%, transparent)', color: 'var(--accent)' }}
                  >
                    {entitlement.plan}
                  </span>
                </div>

                {entitlement.status === 'past_due' && (
                  <PastDueBanner compact graceUntil={graceUntil} busy={busy === 'portal'} onUpdateCard={() => void handlePortal()} />
                )}

                {entitlement.plan === 'free' ? (
                  <>
                    <ul className="text-[11px] text-[var(--text-muted)] leading-relaxed list-disc pl-4">
                      <li>{t('plan.benefitHistory')}</li>
                      <li>{t('plan.benefitSync')}</li>
                      <li>{t('plan.benefitBranding')}</li>
                    </ul>
                    {billingOff ? (
                      !showWelcome && <ProReserveBlock surface="account" />
                    ) : (
                      <>
                        <p className="text-[12px] text-[var(--text)]" data-testid="account-pro-price">
                          {t('plan.priceLine', { m: eur(PRICES.pro.monthly), y: eur(PRICES.pro.perMonthYearly), t: eur(PRICES.pro.yearly) })}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => handleCheckout('month')}
                            className="h-8 px-3 rounded-lg text-[12px] font-semibold transition-colors"
                            style={{ background: 'var(--accent)', color: 'var(--accent-contrast)' }}
                          >
                            {t('plan.upgrade')}
                          </button>
                          <button onClick={() => handleCheckout('year')} className={`${smallBtn} !h-8`}>{t('plan.yearly', { amount: eur(PRICES.pro.yearly) })}</button>
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <button onClick={() => void handlePortal()} disabled={busy === 'portal'} className={`self-start ${smallBtn}`}>
                    {busy === 'portal' ? t('plan.redirecting') : t('plan.manage')}
                  </button>
                )}
                {!billingOff && <p className="text-[12px] text-[var(--text-muted)]"><WithdrawalLink /></p>}
              </section>

              {/* ── API keys ─────────────────────────────────────────────────── */}
              <section className="rounded-xl border border-[var(--border)] p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{t('keys.title')}</span>
                  <button onClick={() => void handleCreateKey()} disabled={busy === 'create' || !isCloudEnabled()} className={smallBtn}>
                    {busy === 'create' ? t('keys.creating') : t('keys.create')}
                  </button>
                </div>
                <p className="text-[10px] text-[var(--text-muted)] leading-snug">{t('keys.hint')}</p>

                {newKey && (
                  <div className="rounded-lg border p-2 flex flex-col gap-1.5" style={{ borderColor: 'color-mix(in srgb, var(--success) 40%, transparent)', background: 'color-mix(in srgb, var(--success) 6%, transparent)' }}>
                    <p className="text-[10px] font-medium" style={{ color: 'var(--success)' }}>✓ {t('keys.createdOnce')}</p>
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 truncate font-mono text-[10px] text-[var(--text)] px-2 py-1 rounded bg-[var(--surface-2)] border border-[var(--border)]">
                        {newKey.key}
                      </code>
                      <button onClick={() => void copyKey(newKey.key)} className={smallBtn}>
                        {copied ? t('keys.copied') : t('keys.copy')}
                      </button>
                    </div>
                  </div>
                )}

                {keys.phase === 'loading' && <p className="text-[11px] text-[var(--text-muted)]">{t('keys.loading')}</p>}
                {keys.phase === 'error' && (
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {keys.code === 'cloud_disabled' || keys.code === 'service_disabled' ? t('keys.disabled') : t('errors.generic')}
                  </p>
                )}
                {keys.phase === 'ready' && keys.keys.length === 0 && !newKey && (
                  <p className="text-[11px] text-[var(--text-muted)]">{t('keys.empty')}</p>
                )}
                {keys.phase === 'ready' && keys.keys.map((k) => (
                  <div key={k.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-[var(--border)]">
                    <code className="font-mono text-[11px] text-[var(--text)]">{k.prefix}…</code>
                    <span className="flex-1 text-[10px] text-[var(--text-muted)] truncate">
                      {new Date(k.created_at).toLocaleDateString()}
                      {k.last_used_at ? ` · ${t('keys.lastUsed')} ${new Date(k.last_used_at).toLocaleDateString()}` : ''}
                    </span>
                    <button onClick={() => void handleRevoke(k.id)} disabled={busy === k.id}
                      className="h-6 px-2 rounded text-[10px] font-medium border border-[var(--border)] text-[var(--danger)] hover:border-[var(--danger)] transition-colors disabled:opacity-40">
                      {t('keys.revoke')}
                    </button>
                  </div>
                ))}
              </section>

              {/* ── Branding (F2): logo on the printable certificate ─────────── */}
              <section className="rounded-xl border border-[var(--border)] p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{t('branding.title')}</span>
                  <label className={`${smallBtn} ${entitlement.plan === 'free' || busy === 'logo' ? 'opacity-40 pointer-events-none' : 'cursor-pointer'} grid place-items-center`}>
                    {busy === 'logo' ? t('branding.uploading') : t('branding.upload')}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={entitlement.plan === 'free' || busy === 'logo'}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) void handleLogoFile(file)
                        e.target.value = ''
                      }}
                    />
                  </label>
                </div>
                <p className="text-[10px] text-[var(--text-muted)] leading-snug">
                  {entitlement.plan === 'free' ? t('branding.needsPro') : t('branding.hint')}
                </p>
                {branding.phase === 'ready' && branding.logo && (
                  <div className="flex items-center gap-3">
                    <img src={branding.logo} alt="" className="max-h-10 max-w-[160px] object-contain rounded bg-white p-1" />
                    <button onClick={() => void handleRemoveLogo()} disabled={busy === 'logo'}
                      className="h-6 px-2 rounded text-[10px] font-medium border border-[var(--border)] text-[var(--danger)] hover:border-[var(--danger)] transition-colors disabled:opacity-40">
                      {t('branding.remove')}
                    </button>
                  </div>
                )}
                {branding.phase === 'ready' && !branding.logo && entitlement.plan !== 'free' && (
                  <p className="text-[11px] text-[var(--text-muted)]">{t('branding.empty')}</p>
                )}
              </section>

              {/* ── Certificate history (F2 P7) ──────────────────────────────── */}
              <section className="rounded-xl border border-[var(--border)] p-3 flex flex-col gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{t('history.title')}</span>
                <p className="text-[10px] text-[var(--text-muted)] leading-snug">{t('history.hint')}</p>
                {history.phase === 'loading' && <p className="text-[11px] text-[var(--text-muted)]">{t('history.loading')}</p>}
                {history.phase === 'error' && <p className="text-[11px] text-[var(--text-muted)]">{t('errors.generic')}</p>}
                {history.phase === 'ready' && history.items.length === 0 && (
                  <p className="text-[11px] text-[var(--text-muted)]">{t('history.empty')}</p>
                )}
                {history.phase === 'ready' && history.items.map((c) => (
                  <div key={c.cert_hash} className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-[var(--border)]">
                    <span className="text-[13px] font-bold tabular-nums" style={{ color: c.payload.health_score >= 70 ? 'var(--success)' : 'var(--warning)' }}>
                      {c.payload.health_score}
                    </span>
                    <span className="flex-1 text-[10px] text-[var(--text-muted)] truncate">
                      {new Date(c.created_at).toLocaleDateString()} · {c.cert_hash.slice(0, 10)}…
                      {c.status === 'revoked' ? ` · ${t('history.revoked')}` : ''}
                    </span>
                    <a href={c.verify_url} target="_blank" rel="noopener noreferrer"
                      className="h-6 px-2 grid place-items-center rounded text-[10px] font-medium border border-[var(--border)] text-[var(--text)] hover:border-[var(--accent)] transition-colors">
                      {t('history.view')}
                    </a>
                  </div>
                ))}
              </section>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
