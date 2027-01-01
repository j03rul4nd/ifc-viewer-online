// ─── ContactView ──────────────────────────────────────────────────────────────
// /call — write to us, in any language. It was the page to book a video call;
// the path stays because buttons, mails and old links lead here. No account and
// no server: the mail opens with its questions ready, and whoever only waits for
// Project leaves an email on the same list as the pricing page.

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import NotifyMeForm from '../pricing/NotifyMeForm'

const MAIL = 'hola@ifcvieweronline.eu'

export default function ContactView({ onBack, theme = 'dark' }: { onBack: () => void; theme?: 'dark' | 'light' }) {
  const { t } = useTranslation('pro')
  const accountEmail = useCloudAccountStore((s) => s.email)
  const [copied, setCopied] = useState(false)
  const body = (['q1', 'q2', 'q3', 'q4'] as const).map((q) => `${t(`contact.${q}`)}\n\n`).join('')
  const href = `mailto:${MAIL}?subject=${encodeURIComponent(t('contact.subject'))}&body=${encodeURIComponent(body)}`

  const copy = async () => {
    try { await navigator.clipboard.writeText(MAIL); setCopied(true) } catch { /* the address is on screen */ }
  }

  return (
    <div className={`min-h-full w-full ${theme === 'light' ? 'lp-light' : ''}`} data-theme={theme === 'light' ? 'light' : undefined} style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <main className="mx-auto w-full max-w-[600px] px-4 sm:px-6 py-10 sm:py-16">
        <button type="button" onClick={onBack} className="min-h-[24px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] cursor-pointer">← {t('contact.back')}</button>

        <h1 className="mt-6 text-[clamp(24px,4vw,32px)] font-semibold tracking-[-0.02em] leading-tight">{t('contact.title')}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-dim)]">{t('contact.intro')}</p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a href={href} data-testid="contact-mail" className="min-h-[44px] px-5 inline-flex items-center rounded-[8px] bg-[var(--accent)] text-[var(--accent-contrast)] text-[14px] font-medium no-underline hover:brightness-110">
            {t('contact.mail')}
          </a>
          <button type="button" onClick={() => void copy()} className="min-h-[44px] px-4 rounded-[8px] border border-[var(--border)] text-[14px] text-[var(--text)] hover:border-[var(--text-faint)] cursor-pointer">
            <span role="status">{copied ? t('contact.copied') : t('contact.copy')}</span>
          </button>
        </div>
        <p className="mt-3 text-[13px] text-[var(--text-dim)]">{t('contact.mailHint')} <span className="select-all whitespace-nowrap text-[var(--text)]">{MAIL}</span></p>

        <section className="mt-10 border-t border-[var(--border)] pt-6">
          <h2 className="text-[16px] font-medium">{t('contact.notifyTitle')}</h2>
          <div className="mt-2">
            <NotifyMeForm
              source="pricing:project"
              label={t('contact.notifyLabel')}
              initialEmail={accountEmail}
              text={{ submit: t('contact.submit'), thanks: t('contact.thanks'), error: t('contact.error') }}
            />
          </div>
        </section>
      </main>
    </div>
  )
}
