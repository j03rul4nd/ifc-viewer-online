// ─── /connect: let another app into your account ─────────────────────────────
// Where an app built with the SDK sends its user (docs/IFC_VIEWER_SDK.md, "Sign
// customers in"). Asks one thing and says plainly who asks, for what, and what
// stays out of reach. Exists only with VITE_FEATURE_SDK_CONNECT=true.
//
// Nobody is sent anywhere until the server has said that the address belongs to
// that app — not even to say "cancelled".

import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { devSession, paidApi, type ApiAuthorize, type ConnectRequest, type PaidError } from '../../lib/cloud/paid-client'
import { connectCopy, type ConnectCopy } from '../../lib/connect-copy'

type State = { at: 'checking' } | { at: 'ask'; info: ApiAuthorize } | { at: 'sending' } | { at: 'error'; code: PaidError['code'] }

const PASSING: readonly string[] = ['network', 'internal', 'rate_limited']

export function readConnectRequest(search: string): ConnectRequest {
  const q = new URLSearchParams(search)
  return {
    client_id: q.get('client_id') ?? '', redirect_uri: q.get('redirect_uri') ?? '', scope: q.get('scope') ?? 'models:read',
    state: q.get('state') ?? '', code_challenge: q.get('code_challenge') ?? '', code_challenge_method: q.get('code_challenge_method') ?? '',
  }
}

const errorText = (c: ConnectCopy, code: string): string => (c.errors as Record<string, string>)[code] ?? c.errors.other

export default function ConnectPage({ theme }: { theme: 'dark' | 'light' }) {
  const { i18n } = useTranslation()
  const c = connectCopy(i18n.language)
  const status = useCloudAccountStore((s) => s.status)
  const email = useCloudAccountStore((s) => s.email)
  const signedIn = status === 'signed-in' || devSession() !== null
  // Read once: signing in rewrites the address.
  const [asked] = useState(() => readConnectRequest(window.location.search))
  const [state, setState] = useState<State>({ at: 'checking' })
  const light = theme === 'light'

  const check = useCallback(() => {
    setState({ at: 'checking' })
    void paidApi.connectInfo(asked).then((r) => setState(r.ok ? { at: 'ask', info: r.value } : { at: 'error', code: r.error.code }))
  }, [asked])
  useEffect(() => { if (signedIn) check() }, [signedIn, check])
  useEffect(() => { document.title = `${c.signIn} · IFC Viewer Online` }, [c])

  const allow = async () => {
    setState({ at: 'sending' })
    const r = await paidApi.connectAllow(asked)
    if (r.ok) window.location.replace(r.value.redirect_to)
    else setState({ at: 'error', code: r.error.code })
  }
  const cancel = () => {
    const to = new URL(asked.redirect_uri)
    to.searchParams.set('error', 'access_denied')
    to.searchParams.set('state', asked.state)
    window.location.replace(to.href)
  }

  const row = (ok: boolean, text: string) => (
    <li className="flex gap-2.5 text-[15px] leading-snug">
      {ok ? <Check aria-hidden size={18} className="mt-px shrink-0 text-[var(--accent-2)]" /> : <X aria-hidden size={18} className="mt-px shrink-0 text-[var(--text-muted)]" />}{text}
    </li>
  )
  const button = 'min-h-[46px] flex-1 rounded-[8px] px-5 text-[15px] font-semibold'

  return (
    <div className={`min-h-[100dvh] w-full flex flex-col ${light ? 'lp-light' : ''}`} data-theme={light ? 'light' : undefined} style={{ background: 'var(--bg)', color: 'var(--text)' }}>
      <header className="px-5 py-4 flex items-center justify-between gap-3 text-[14px] border-b border-[var(--border)]">
        <strong className="font-semibold">IFC Viewer Online</strong>
        {signedIn && email && <span className="truncate text-[13px] text-[var(--text-muted)]">{email}</span>}
      </header>
      <main className="flex-1 w-full max-w-[460px] mx-auto px-5 py-8 sm:py-12" aria-busy={state.at === 'checking' || state.at === 'sending'}>
        {!signedIn ? (status === 'loading' ? <p className="text-[15px] text-[var(--text-dim)]">{c.loading}</p> : (
          <>
            <h1 className="text-[26px] leading-[1.2] font-semibold tracking-[-0.015em]">{c.signIn}</h1>
            <p className="mt-3 text-[15px] text-[var(--text-dim)]">{c.signInText}</p>
            <a className={`${button} mt-6 inline-flex items-center justify-center bg-[var(--accent)] text-[var(--accent-contrast)]`} href={`/sign-in?redirect_url=${encodeURIComponent(window.location.pathname + window.location.search)}`}>{c.signIn}</a>
          </>
        )) : state.at === 'error' ? (
          <div role="alert">
            <h1 className="text-[22px] leading-[1.25] font-semibold">{errorText(c, state.code)}</h1>
            {PASSING.includes(state.code)
              ? <button className={`${button} mt-6 border border-[var(--border)]`} onClick={check}>{c.retry}</button>
              : <p className="mt-3 text-[15px] text-[var(--text-dim)]">{c.close}</p>}
          </div>
        ) : state.at !== 'ask' ? <p role="status" className="text-[15px] text-[var(--text-dim)]">{c.loading}</p> : (
          <>
            <h1 className="text-[26px] leading-[1.2] font-semibold tracking-[-0.015em] [overflow-wrap:anywhere]">{c.title(state.info.app.name)}</h1>
            <p className="mt-3 text-[15px] text-[var(--text-dim)]">{c.from} <strong className="font-semibold text-[var(--text)] [overflow-wrap:anywhere]">{state.info.app.origin}</strong></p>
            <p className="mt-5 text-[15px]">{c.lead} <strong className="font-semibold">{state.info.workspace.name}</strong></p>
            <h2 className="mt-6 mb-2.5 text-[14px] font-semibold text-[var(--text-dim)]">{c.can}</h2>
            <ul className="space-y-2">{row(true, c.read)}{state.info.scopes.includes('models:write') && row(true, c.write)}</ul>
            <h2 className="mt-5 mb-2.5 text-[14px] font-semibold text-[var(--text-dim)]">{c.cannot}</h2>
            <ul>{row(false, c.never)}</ul>
            {!state.info.app.own && <p className="mt-6 border-t border-[var(--border)] pt-4 text-[14px] leading-relaxed text-[var(--text-dim)]">{c.notOurs(state.info.app.origin)}</p>}
            {state.info.approval === 'approves' && <p className="mt-3 text-[14px] leading-relaxed text-[var(--text-dim)]">{c.company}</p>}
            {state.info.approval === 'blocked' && <p role="alert" className="mt-4 text-[15px] font-medium">{c.errors.approval_required}</p>}
            <div className="mt-6 flex gap-3">
              <button className={`${button} border border-[var(--border)]`} onClick={cancel}>{c.cancel}</button>
              {state.info.approval !== 'blocked' && <button className={`${button} bg-[var(--accent)] text-[var(--accent-contrast)]`} onClick={() => void allow()}>{c.allow}</button>}
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-[var(--text-muted)]">{c.undo}</p>
          </>
        )}
      </main>
    </div>
  )
}
