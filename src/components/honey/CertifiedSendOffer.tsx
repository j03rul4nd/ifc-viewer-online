// ─── "Are you going to send it?" offer (50-honey-funnel, Momento 3) ───────────
// Inline, dismissible, non-blocking. Rendered next to Share / Export report /
// Export IFC only after the user has clicked it, so the action itself is never
// delayed. Once per session per surface; never forces login.

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { trackHoney, trackPaidIntent } from '../../lib/honey/events'
import { versionOfferSurface } from '../../lib/honey/version-match'
import {
  CERTIFIED_SEND_FEATURE, CERTIFIED_SEND_SOURCE, canShowCertifiedSend,
  noteCertifiedSendDismissed, noteCertifiedSendShown, type SendSurface,
} from '../../lib/honey/certified-send'
import { subscribeEmail } from '../../lib/subscribe'

type Phase = 'offer' | 'form' | 'sending' | 'done' | 'error' | 'closed'

export default function CertifiedSendOffer({ surface: where, className = '' }: { surface: SendSurface; className?: string }) {
  const { t, i18n } = useTranslation('honey-send')
  const status = useCloudAccountStore((s) => s.status)
  const accountEmail = useCloudAccountStore((s) => s.email)
  const signedIn = status === 'signed-in' && !!accountEmail
  // Decided once at mount: marking it shown must not hide it on the next render.
  const [allowed] = useState(() => canShowCertifiedSend(where, versionOfferSurface()))
  const [phase, setPhase] = useState<Phase>('offer')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)

  useEffect(() => {
    if (!allowed) return
    noteCertifiedSendShown(where)
    trackHoney('certified_send_shown', { surface: where, signed_in: signedIn })
  }, [allowed]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!allowed || phase === 'closed') return null

  const send = async (to: string): Promise<void> => {
    setPhase('sending')
    trackHoney('dfy_requested', { feature: CERTIFIED_SEND_FEATURE })
    const r = await subscribeEmail(to, CERTIFIED_SEND_SOURCE, i18n.language.slice(0, 2), {
      surface: where, interest: 'certified_send', consent: signedIn ? undefined : t('consent'),
    })
    setPhase(r.ok || r.already || r.disabled ? 'done' : 'error')
  }
  const reserve = (): void => {
    trackPaidIntent(CERTIFIED_SEND_FEATURE)
    trackHoney('certified_send_accepted', { surface: where })
    if (signedIn) void send(accountEmail!)
    else setPhase('form')
  }
  const dismiss = (): void => {
    noteCertifiedSendDismissed()
    trackHoney('certified_send_dismissed', { surface: where })
    setPhase('closed')
  }

  return (
    <div data-testid="honey-certified-send" role="note" className={`flex flex-col gap-2 p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[11px] ${className}`}>
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="font-medium text-[var(--text)]">{t('title')}</div>
          <div className="text-[var(--text-dim)]">{t('body')}</div>
        </div>
        {phase !== 'done' && (
          <button type="button" onClick={dismiss} aria-label={t('dismiss')} title={t('dismiss')} className="text-[var(--text-faint)] hover:text-[var(--text)]">✕</button>
        )}
      </div>
      {phase === 'offer' && (
        <button type="button" onClick={reserve} className="self-start h-7 px-3 rounded-lg border border-[var(--accent)] text-[var(--accent-text)] font-medium">
          {t('reserve')}
        </button>
      )}
      {(phase === 'form' || phase === 'error') && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => { e.preventDefault(); if (consent && /.+@.+\..+/.test(email)) void send(email.trim()) }}
        >
          <input
            type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder={t('emailPlaceholder')} aria-label={t('emailPlaceholder')}
            className="h-7 px-2 rounded-lg border border-[var(--border)] bg-transparent text-[var(--text)]"
          />
          <label className="flex items-start gap-2 text-[10px] text-[var(--text-dim)]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
            <span>{t('consent')}</span>
          </label>
          <button type="submit" disabled={!consent} className="self-start h-7 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] font-medium disabled:opacity-50">
            {t('submit')}
          </button>
          {phase === 'error' && <div role="alert" className="text-[var(--warning)]">{t('error')}</div>}
        </form>
      )}
      {phase === 'sending' && <div className="text-[var(--text-faint)]">{t('sending')}</div>}
      {phase === 'done' && <div role="status" className="text-[var(--text)]">{t('done')}</div>}
    </div>
  )
}
