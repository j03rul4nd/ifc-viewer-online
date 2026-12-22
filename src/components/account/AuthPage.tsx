// ─── AuthPage ─────────────────────────────────────────────────────────────────
// Dedicated auth pages (/sign-in, /sign-up, /account) so Clerk's Paths config,
// its transactional emails and any future CDE deep-link can land on OUR domain
// instead of the hosted Account Portal. Lives in the lazy vendor-auth chunk
// (imports @clerk/*) — App loads it only when one of these routes is visited,
// so the anonymous bundle stays byte-identical (I-1).
//
// Design: what the account is for beside a plain card; Clerk's embedded component
// is themed (authAppearance) so it sits on our card, not its own.
//
// Behaviour:
//  · /sign-in, /sign-up — combined flow; completion lands on ?redirect_url= (the
//    header sends /dashboard) or /welcome. Already signed in? → straight there.
//  · /account — Clerk's full UserProfile; anonymous visitors get the sign-in
//    card whose completion returns right back to /account.

import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SignIn, SignUp, UserProfile } from '@clerk/react'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { Check } from 'lucide-react'
import { authAppearance } from './authAppearance'
import SiteHeader from '../site-header/SiteHeader'
import { signInDestination } from '../../lib/site-nav/account-hint'

export type AuthPageKind = 'signin' | 'signup' | 'account'

interface AuthPageProps {
  kind: AuthPageKind
  onNavigateHome: () => void
  /** Signed in: go to this page of the site (the welcome unless ?redirect_url= said otherwise). */
  onDone: (to: string) => void
  theme?: 'dark' | 'light'
}

export default function AuthPage({ kind, onNavigateHome, onDone, theme = 'dark' }: AuthPageProps) {
  const { t } = useTranslation('pro')
  const status = useCloudAccountStore((s) => s.status)
  const light = theme === 'light'
  const appearance = authAppearance(light)

  // Read once: Clerk rewrites the address while it signs in.
  const [done] = useState(signInDestination)

  // A signed-in user has no business on /sign-in | /sign-up — greet instead.
  useEffect(() => {
    if (status === 'signed-in' && kind !== 'account') onDone(done)
  }, [status, kind, onDone, done])

  // Account (UserProfile) is wide; sign-in/up cards are narrow.
  const wide = kind === 'account' && status === 'signed-in'

  return (
    <div className={`min-h-[100dvh] w-full ${light ? 'lp-light' : ''}`} data-theme={light ? 'light' : undefined} style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <SiteHeader onHome={onNavigateHome} />
      <div className="min-h-[calc(100dvh-60px)] w-full max-w-[1040px] mx-auto px-4 sm:px-6 py-6 flex flex-col">
        <div className={`flex-1 py-8 grid gap-10 items-center ${wide ? '' : 'lg:grid-cols-[1fr_auto]'}`}>
          {!wide && (
            <section className="hidden lg:block max-w-[420px]">
              <h1 className="text-[30px] leading-[1.15] font-semibold tracking-[-0.02em]">{t('authTitle')}</h1>
              <ul className="mt-6 space-y-3 text-[14px] text-[var(--text-dim)]">
                {(['authPoint1', 'authPoint2', 'authPoint3'] as const).map((k) => (
                  <li key={k} className="flex gap-2.5"><Check aria-hidden size={16} className="mt-[3px] shrink-0 text-[var(--accent-2)]" />{t(k)}</li>
                ))}
              </ul>
            </section>
          )}
          <div className={`rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-2 sm:p-3 justify-self-center ${wide ? 'w-full max-w-[880px]' : 'max-w-full'}`}>
            {status !== 'signed-in' && (
              <p className="px-2 pt-1 pb-2 max-w-[400px] text-[12px] leading-snug text-[var(--text-muted)]">{t('legacy.signInHint')}</p>
            )}
            {kind === 'signin' && status !== 'signed-in' && (
              <SignIn routing="hash" withSignUp oauthFlow="redirect" fallbackRedirectUrl={done} signUpUrl="/sign-up" appearance={appearance} />
            )}
            {kind === 'signup' && status !== 'signed-in' && (
              <SignUp routing="hash" oauthFlow="redirect" fallbackRedirectUrl={done} signInUrl="/sign-in" appearance={appearance} />
            )}
            {kind === 'account' && (
              status === 'signed-in' ? (
                <UserProfile routing="hash" appearance={appearance} />
              ) : (
                <SignIn routing="hash" withSignUp oauthFlow="redirect" fallbackRedirectUrl="/account" signUpUrl="/sign-up" appearance={appearance} />
              )
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
