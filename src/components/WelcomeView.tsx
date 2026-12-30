// ─── WelcomeView ──────────────────────────────────────────────────────────────
// /welcome — the landing spot right after the FIRST sign-in / sign-up (App
// routes here once per user, keyed in localStorage; OAuth redirects that
// reload the page also end up here instead of the cold landing). Clerk-free
// by design (I-1): everything it needs comes from cloudAccountStore.
//
// T-440: first step of the paid funnel. Sober layout (no aurora, no mascot
// hero), one question — "what do you want to do first?" — answered with three
// intent buttons that each show a real product capture and deep-link into the
// app. Then concrete proof facts, the founder offer and where the account lives.

import SiteHeader from './site-header/SiteHeader'
import { useTranslation } from 'react-i18next'
import { useCloudAccountStore } from '../stores/cloudAccountStore'
import { trackWelcomeIntent } from '../lib/analytics'
import { founderOfferOpen } from '../lib/pricing/founder-offer'
import { founderTerms } from '../lib/pricing/founder-terms'
import { localizedSrc } from '../lib/blog-image-lang'

export type WelcomeIntent = 'validate' | 'compare' | 'send'

export const WELCOME_INTENTS: ReadonlyArray<{ id: WelcomeIntent; img: string }> = [
  { id: 'validate', img: '/screens/proof/viewer-validation.webp' },
  { id: 'compare', img: '/screens/proof/delivery-report.webp' },
  { id: 'send', img: '/screens/proof/auto-fix.webp' },
]

interface WelcomeViewProps {
  /** Called after the intent is tracked; App opens the matching tool. */
  onIntent: (intent: WelcomeIntent) => void
  /** Opens the account dashboard (only when accounts are enabled). */
  onOpenDashboard?: () => void
  theme?: 'dark' | 'light'
}

const PROOF_KEYS = ['proofSchemas', 'proofBrowser', 'proofLocal', 'proofIds'] as const

export default function WelcomeView({ onIntent, onOpenDashboard, theme = 'dark' }: WelcomeViewProps) {
  const { t, i18n } = useTranslation('pro')
  const email = useCloudAccountStore((s) => s.email)
  const status = useCloudAccountStore((s) => s.status)
  const light = theme === 'light'
  const signedIn = status === 'signed-in'
  const founder = founderTerms(i18n.language || 'en')

  const choose = (intent: WelcomeIntent): void => {
    trackWelcomeIntent({ intent, signed_in: signedIn })
    onIntent(intent)
  }

  const surface = light
    ? { background: '#ffffff', borderColor: 'rgba(15,17,35,0.12)' }
    : { background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.12)' }

  return (
    <div
      className={`min-h-full w-full overflow-x-hidden overflow-y-auto ${light ? 'lp-light' : ''}`}
      style={{ background: 'var(--bg)', color: 'var(--text)' }}
      data-testid="welcome-view"
    >
      <SiteHeader onHome={() => { window.location.href = import.meta.env.BASE_URL }} />
      <main className="mx-auto w-full max-w-[960px] px-4 sm:px-6 py-10 sm:py-14">
        {/* 1 — outcome headline */}
        <header>
          <h1 className="text-[clamp(26px,4vw,38px)] font-semibold leading-[1.12] tracking-[-0.02em]">
            {signedIn ? t('welcomePage.title') : t('welcomePage.titleAnonymous')}
          </h1>
          {signedIn && email && (
            <p className="mt-2 text-[13px] break-all" style={{ color: 'var(--text-dim)' }}>
              {t('welcomePage.signedInAs', { email })}
            </p>
          )}
          <p className="mt-4 max-w-[60ch] text-[15px] leading-relaxed" style={{ color: 'var(--text)' }}>
            {t('welcomePage.subtitle')}
          </p>
        </header>

        {/* 2 — intent choice */}
        <section className="mt-10" aria-labelledby="welcome-intent-q">
          <h2 id="welcome-intent-q" className="text-[18px] font-semibold">{t('welcomePage.question')}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {WELCOME_INTENTS.map(({ id, img }, i) => (
              <button
                key={id}
                type="button"
                data-intent={id}
                onClick={() => choose(id)}
                className="group text-left rounded-[14px] border overflow-hidden cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2"
                style={{ ...surface, ['--tw-ring-color' as string]: 'var(--accent-2)' }}
              >
                <img
                  src={localizedSrc(img, true, i18n.resolvedLanguage ?? 'en')}
                  alt=""
                  loading={i === 0 ? 'eager' : 'lazy'}
                  className="block w-full aspect-[16/9] object-cover object-top border-b"
                  style={{ borderColor: surface.borderColor }}
                />
                <span className="block p-4">
                  <span className="block text-[15px] font-semibold" style={{ color: 'var(--text)' }}>
                    {t(`welcomePage.intent.${id}.title`)}
                  </span>
                  <span className="mt-1 block text-[13px] leading-snug" style={{ color: 'var(--text-dim)' }}>
                    {t(`welcomePage.intent.${id}.body`)}
                  </span>
                  <span className="mt-3 inline-block text-[13px] font-semibold underline-offset-4 group-hover:underline" style={{ color: 'var(--text)' }}>
                    {t(`welcomePage.intent.${id}.cta`)} →
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* 3 — proof strip: facts only */}
        <section className="mt-10" aria-label={t('welcomePage.proofLabel')}>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-[13px]">
            {PROOF_KEYS.map((k) => (
              <li key={k} className="rounded-[10px] border px-3 py-2.5" style={{ ...surface, color: 'var(--text)' }}>
                {t(`welcomePage.${k}`)}
              </li>
            ))}
          </ul>
        </section>

        {/* 4 — founder offer */}
        <p className="mt-8 text-[14px] leading-relaxed" style={{ color: 'var(--text)' }}>
          {founderOfferOpen() && <>{founder.label}: {founder.full}{' '}</>}
          <a href="/pricing/" className="font-semibold underline underline-offset-4">
            {t('welcomePage.founderLink')}
          </a>
        </p>

        {/* 5 — where the account lives */}
        <p className="mt-6 text-[13px]" style={{ color: 'var(--text-dim)' }}>
          {t('welcomePage.hint')}
          {onOpenDashboard && signedIn && (
            <>
              {' '}
              <button type="button" onClick={onOpenDashboard} className="underline underline-offset-4 cursor-pointer" style={{ color: 'var(--text)' }}>
                {t('welcomePage.dashboardLink')}
              </button>
            </>
          )}
        </p>
      </main>
    </div>
  )
}
