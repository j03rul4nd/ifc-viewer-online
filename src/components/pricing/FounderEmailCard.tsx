import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { subscribeEmail } from '../../lib/subscribe'
import { trackEmailCaptured, trackFounderCardShown } from '../../lib/analytics'
import { isEmbedded } from '../../lib/url-params'
import { painCardSurfaceOk } from '../../lib/pain/pain-card'
import {
  claimFounderShown, founderCardAllowed, founderSource, founderSubscribed, markFounderSubscribed, scoreBand,
} from '../../lib/pain/founder-card'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'

type Status = 'idle' | 'loading' | 'done' | 'already' | 'error' | 'disabled'

/** Founder-price email capture right under the Health Score (D-441). */
export default function FounderEmailCard({ score, surface }: { score: number | null | undefined; surface: 'desktop' | 'mobile' }) {
  const { t, i18n } = useTranslation('validation')
  const accountEmail = useCloudAccountStore((s) => (s.status === 'signed-in' ? s.email : null))
  const [allowed] = useState(() => founderCardAllowed({
    surfaceOk: painCardSurfaceOk(),
    embedded: isEmbedded(),
    search: typeof window === 'undefined' ? '' : window.location.search,
  }))
  const [status, setStatus] = useState<Status>(() => (founderSubscribed() ? 'already' : 'idle'))
  const [email, setEmail] = useState('')
  const band = scoreBand(score)
  const rounded = Math.round(score ?? 0)

  useEffect(() => { if (accountEmail && !email) setEmail(accountEmail) }, [accountEmail]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (allowed && claimFounderShown()) trackFounderCardShown({ band, score: rounded, surface })
  }, [allowed]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!allowed) return null

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = email.trim()
    if (!value || status === 'loading') return
    setStatus('loading')
    const source = founderSource(score)
    const r = await subscribeEmail(value, source, i18n.language, {
      surface: 'validation_founder',
      plan: 'pro_founder',
      consent: `${t('founder.offer')} ${t('founder.consent')}`,
    })
    if (r.ok || r.already) {
      markFounderSubscribed()
      trackEmailCaptured({ source, already_subscribed: !!r.already, locale: i18n.language }, { surface: 'validation_founder', band, score: rounded })
      setStatus(r.already ? 'already' : 'done')
    } else if (r.disabled) {
      setStatus('disabled')
    } else {
      setStatus('error')
    }
  }

  const pad = surface === 'mobile' ? 'mx-4 my-2' : 'mx-3 my-2'
  return (
    <section
      role="region"
      aria-label={t('founder.aria')}
      data-testid="founder-card"
      className={`${pad} rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 shrink-0`}
    >
      <p className="text-[12px] font-semibold text-[var(--text)]">{t('founder.title')}</p>
      <p className="mt-0.5 text-[11.5px] leading-[1.45] text-[var(--text-dim)]">{t('founder.offer')}</p>
      {status === 'done' || status === 'already' ? (
        <p className="mt-2 text-[12px] text-[var(--ok)]" role="status">
          {t(status === 'done' ? 'founder.thanks' : 'founder.already')}
        </p>
      ) : (
        <form onSubmit={submit} className="mt-2 flex flex-col gap-1.5">
          <div className="flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('founder.placeholder')}
              aria-label={t('founder.emailLabel')}
              className="flex-1 min-w-0 h-[32px] px-2.5 text-[12.5px] rounded-[7px] bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              disabled={status === 'loading'}
              className="shrink-0 h-[32px] px-3 text-[12.5px] font-medium rounded-[7px] bg-[var(--accent)] text-[var(--accent-contrast)] hover:brightness-110 disabled:opacity-60"
            >
              {t('founder.submit')}
            </button>
          </div>
          <p className="m-0 text-[10.5px] leading-snug text-[var(--text-faint,var(--text-dim))]">{t('founder.consent')}</p>
          {status === 'error' && <p className="m-0 text-[11.5px] text-[var(--danger)]" role="alert">{t('founder.error')}</p>}
          {status === 'disabled' && <p className="m-0 text-[11.5px] text-[var(--text-dim)]" role="status">{t('founder.disabled')}</p>}
        </form>
      )}
    </section>
  )
}
