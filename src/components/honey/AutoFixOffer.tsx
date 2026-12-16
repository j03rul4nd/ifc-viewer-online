// Honey «Momento 1»: loss-framed headline over the validation result when the
// model has blocking issues. Free per-issue fixing stays the primary action; the
// paid "fix everything" pack is a secondary, inline (never modal) waitlist while
// billing is off. Dismissible for the session; gated by the offer surface rules.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getRuleLabel } from '../../types'
import type { ScoreContribution } from '../../lib/quality-score'
import { painCardSurfaceOk } from '../../lib/pain/pain-card'
import { autoFixOfferVisible, autoFixTone, looksLikeEmail, selectBlockingTop } from '../../lib/honey/auto-fix-offer'
import { trackHoney, trackPaidIntent } from '../../lib/honey/events'
import { noteOfferDismissed } from '../../lib/honey/offer-gate'
import { subscribeEmail } from '../../lib/subscribe'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'

export function AutoFixOffer({
  issues, contributions, language, onJumpToRule, score,
}: {
  issues: readonly { ruleId: string; severity: string }[]
  contributions: readonly ScoreContribution[]
  language: string
  onJumpToRule: (ruleId: string) => void
  /** Health Score shown next to the offer; sets the headline tone. */
  score?: number | null
}) {
  const { t } = useTranslation('validation')
  const accountEmail = useCloudAccountStore((s) => (s.status === 'signed-in' ? s.email : null))
  const blocking = useMemo(() => selectBlockingTop(issues, contributions, 3), [issues, contributions])
  const [dismissed, setDismissed] = useState(false)
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const visible = !dismissed && autoFixOfferVisible(painCardSurfaceOk(), blocking.total)
  const shown = useRef(false)

  useEffect(() => {
    if (visible && !shown.current) {
      shown.current = true
      trackHoney('honey_offer_shown', { deliverable: 'fixed_model_pack', signed_in: Boolean(accountEmail) })
    }
  }, [visible, accountEmail])

  if (!visible) return null
  const tone = autoFixTone(score)

  const dismiss = () => {
    noteOfferDismissed('fixed_model_pack')
    trackHoney('honey_offer_dismissed', { deliverable: 'fixed_model_pack' })
    setDismissed(true)
  }
  const openPack = () => {
    if (!open) trackPaidIntent('fixed_model_pack')
    setOpen((v) => !v)
  }
  const target = accountEmail ?? email.trim()
  const canSend = state !== 'sending' && (accountEmail ? true : looksLikeEmail(email) && consent)
  const reserve = async () => {
    if (!canSend) return
    setState('sending')
    const r = await subscribeEmail(target, 'honey:auto_fix', language, {
      surface: 'validation_panel', interest: 'auto_fix', consent: accountEmail ? undefined : t('autoFix.consent'),
    })
    if (r.ok) { trackHoney('honey_claimed', { deliverable: 'fixed_model_pack' }); setState('done') } else setState('error')
  }

  return (
    <div data-testid="auto-fix-offer" className="px-3 py-3 border-b border-[var(--border-subtle)] shrink-0">
      <div className="flex items-start gap-2">
        <p data-tone={tone} className={`flex-1 text-[12px] font-semibold ${tone === 'calm' ? 'text-[var(--warn)]' : 'text-[var(--danger)]'}`}>
          {t(tone === 'calm' ? 'autoFix.headlineCalm' : 'autoFix.headline', { count: blocking.total })}
        </p>
        <button type="button" onClick={dismiss} title={t('autoFix.dismiss')} aria-label={t('autoFix.dismiss')}
          className="shrink-0 w-5 h-5 flex items-center justify-center rounded text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]">
          <svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M1.5 1.5l5 5M6.5 1.5l-5 5" /></svg>
        </button>
      </div>
      <ol className="mt-1.5 flex flex-col gap-0.5 text-[11px] text-[var(--text-dim)] list-decimal pl-5">
        {blocking.top.map((r) => (
          <li key={r.ruleId}>{getRuleLabel(r.ruleId, language)} <span className="font-mono text-[var(--text-faint)]">{r.count}</span></li>
        ))}
      </ol>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => blocking.top[0] && onJumpToRule(blocking.top[0].ruleId)}
          className="px-2.5 h-7 rounded text-[11px] font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90">
          {t('autoFix.fixHere')}
        </button>
        <button type="button" onClick={openPack} aria-expanded={open}
          className="px-2.5 h-7 rounded text-[11px] font-medium border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]">
          {t('autoFix.fixAll')}
        </button>
      </div>
      {open && (
        <div data-testid="auto-fix-pack" className="mt-2 p-2.5 rounded border border-[var(--border)] bg-[var(--surface)] text-[11px] flex flex-col gap-1.5">
          <p className="font-semibold text-[var(--text)]">{t('autoFix.packTitle')}</p>
          <p className="text-[var(--text-dim)]">{t('autoFix.packBody')}</p>
          <p className="text-[var(--text-faint)]">{t('autoFix.anchor')}</p>
          {state === 'done' ? (
            <p className="text-[var(--ok)]">{t('autoFix.done')}</p>
          ) : (
            <>
              {!accountEmail && (
                <>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('autoFix.emailPlaceholder')}
                    className="h-7 px-2 rounded border border-[var(--border)] bg-transparent text-[var(--text)]" />
                  <label className="flex items-start gap-1.5 text-[var(--text-dim)]">
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
                    <span>{t('autoFix.consent')}</span>
                  </label>
                </>
              )}
              <button type="button" onClick={reserve} disabled={!canSend}
                className="self-start px-2.5 h-7 rounded text-[11px] font-semibold bg-[var(--accent)] text-[var(--accent-contrast)] disabled:opacity-50">
                {t('autoFix.reserve')}
              </button>
              {state === 'error' && <p className="text-[var(--danger)]">{t('autoFix.error')}</p>}
            </>
          )}
        </div>
      )}
    </div>
  )
}
