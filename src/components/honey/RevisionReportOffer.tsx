// ─── Done-for-you revision report offer (50-honey-funnel §15, Momento 2) ──────
// Under the free exports of a finished revision diff: "a change report to send
// to site (PDF + BCF)", emailed for you. Billing is off until January 2027, so
// the button reserves it: one click when signed in, else an email with an
// unticked consent box. Never forces login; follows the honey offer gate.

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { usePaidNotice } from './usePaidNotice'
import { honeySource, trackHoney } from '../../lib/honey/events'
import { subscribeEmail } from '../../lib/subscribe'
import { useRevisionStore } from '../compare/revisionStore'

const FEATURE = 'revision_report' as const
type Phase = 'offer' | 'form' | 'sending' | 'done' | 'error' | 'closed'

export default function RevisionReportOffer() {
  const { t, i18n } = useTranslation('honey-compare')
  const source = useRevisionStore((s) => s.source)
  const status = useCloudAccountStore((s) => s.status)
  const accountEmail = useCloudAccountStore((s) => s.email)
  const signedIn = status === 'signed-in' && !!accountEmail
  // Inside the comparison's own dialog.
  const notice = usePaidNotice(FEATURE, { ready: source === 'own', hosted: true })
  const allowed = source === 'own' && notice.open
  const [phase, setPhase] = useState<Phase>('offer')
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)

  if (phase === 'closed' || !allowed) return null

  const send = async (to: string): Promise<void> => {
    setPhase('sending')
    trackHoney('dfy_requested', { feature: FEATURE })
    const r = await subscribeEmail(to, honeySource(FEATURE), i18n.language.slice(0, 2), {
      surface: 'compare', interest: FEATURE, consent: t('offer.consent'),
    })
    if (r.ok || r.already) notice.answered()
    setPhase(r.ok || r.already || r.disabled ? 'done' : 'error')
  }
  const reserve = (): void => {
    notice.clicked()
    if (signedIn) void send(accountEmail!)
    else setPhase('form')
  }
  const dismiss = (): void => {
    notice.close()
    setPhase('closed')
  }

  return (
    <div data-testid="honey-revision-offer" className="mt-2 flex flex-col gap-2 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[12px]">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="font-medium text-[var(--text)]">{t('offer.title')}</div>
          <div className="text-[var(--text-dim)]">{t('offer.body')}</div>
        </div>
        {phase !== 'done' && (
          <button type="button" onClick={dismiss} aria-label={t('offer.dismiss')} title={t('offer.dismiss')} className="text-[var(--text-faint)] hover:text-[var(--text)]">✕</button>
        )}
      </div>
      {phase === 'offer' && (
        <button type="button" onClick={reserve} className="self-start h-8 px-3 rounded-lg border border-[var(--accent)] text-[var(--accent-text)] font-medium">
          {t('offer.reserve')}
        </button>
      )}
      {(phase === 'form' || phase === 'error') && (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => { e.preventDefault(); if (consent && /.+@.+\..+/.test(email)) void send(email.trim()) }}
        >
          <input
            type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder={t('offer.emailPlaceholder')} aria-label={t('offer.emailPlaceholder')}
            className="h-8 px-2 rounded-lg border border-[var(--border)] bg-transparent text-[var(--text)]"
          />
          <label className="flex items-start gap-2 text-[11px] text-[var(--text-dim)]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
            <span>{t('offer.consent')}</span>
          </label>
          <button type="submit" disabled={!consent} className="self-start h-8 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] font-medium disabled:opacity-50">
            {t('offer.submit')}
          </button>
          {phase === 'error' && <div role="alert" className="text-[var(--warning)]">{t('offer.error')}</div>}
        </form>
      )}
      {phase === 'sending' && <div className="text-[var(--text-faint)]">{t('offer.sending')}</div>}
      {phase === 'done' && <div role="status" className="text-[var(--text)]">{t('offer.done')}</div>}
    </div>
  )
}
