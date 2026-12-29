// What a client opens from the link of a studio (/client-page#t=pag_…): their
// page and nothing of ours around it. The link stays after the #, where no
// server writes it down.

import { useCallback, useEffect, useState } from 'react'
import i18n from 'i18next'
import { readClientPage } from '../../../../lib/cloud/paid-client'
import { clientToken, readPublished, type PublishedPage } from '../../../../lib/client-pages/publish'
import ClientPageView from '../ClientPageView'
import { Field, inputClass, Primary, Skeleton } from '../../ui'
import { useC } from './strings'

type State = { is: 'loading' | 'gone' | 'no-net' | 'password' | 'wrong' } | { is: 'page'; page: PublishedPage; company: string }
const NARROW = '(max-width: 760px)'

export default function ClientPagePublic() {
  const { t } = useC(), [token] = useState(() => clientToken(location.hash)), [state, setState] = useState<State>({ is: 'loading' }), [secret, setSecret] = useState(''), [busy, setBusy] = useState(false)
  const [kept] = useState(() => { try { return localStorage.getItem('ifc-locale') } catch { return null } })
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches)
  useEffect(() => { const m = matchMedia(NARROW), f = (): void => setNarrow(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const read = useCallback(async (password?: string): Promise<void> => {
    if (!token) { setState({ is: 'gone' }); return }
    setBusy(true)
    const r = await readClientPage(token, password)
    setBusy(false)
    if (!r.ok) { const c = r.error.code; setState({ is: c === 'password_required' ? 'password' : c === 'wrong_password' ? 'wrong' : c === 'not_found' || c === 'gone' ? 'gone' : 'no-net' }); return }
    const page = readPublished(r.value.content)
    if (!page) { setState({ is: 'gone' }); return }
    // In the language it was written in, only while it is read: what this browser had chosen stays.
    if (i18n.language?.slice(0, 2) !== page.lang) {
      await i18n.changeLanguage(page.lang).catch(() => undefined)
      try { if (kept === null) localStorage.removeItem('ifc-locale'); else localStorage.setItem('ifc-locale', kept) } catch { /* a private window keeps nothing */ }
    }
    document.title = page.page.welcomeTitle || page.projects[0]?.name || r.value.company
    setState({ is: 'page', page, company: r.value.company })
  }, [token, kept])
  // The address is private: it is not for a search engine.
  useEffect(() => { const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.append(m); void read(); return () => m.remove() }, [read])
  if (state.is === 'page') {
    const { page: p, company } = state
    return <div className="min-h-[100dvh] grid" data-testid="client-page-online"><ClientPageView page={{ ...p.page, updatedAt: p.page.statusAt }} data={{ projects: p.projects, certificates: [], own: true }} scenes={p.scene ? [p.scene] : []} owner={company} narrow={narrow} openPoints={p.open ?? 0} /></div>
  }
  const h1 = 'text-[26px] sm:text-[32px] leading-tight font-semibold tracking-[-0.02em] text-balance', dim = 'mt-3 text-[15.5px] leading-relaxed text-[var(--text-dim)]'
  return (
    <main className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] px-4 sm:px-6 py-14 sm:py-24" data-testid="client-page-online" data-is={state.is}><div className="max-w-[460px] mx-auto">
      {state.is === 'loading' && <Skeleton rows={4} />}
      {(state.is === 'password' || state.is === 'wrong') && <><h1 className={h1}>{t('This page needs a password')}</h1><p className={dim}>{t('Whoever sent you the link has it.')}</p>
        <form className="mt-6" onSubmit={(e) => { e.preventDefault(); if (secret.trim() && !busy) void read(secret.trim()) }}>
          <Field label={t('Password')}><input autoFocus type="password" autoComplete="off" className={`${inputClass} !h-[44px] !text-[15px]`} value={secret} onChange={(e) => setSecret(e.target.value)} /></Field>
          {state.is === 'wrong' && <p role="alert" className="mt-3 text-[14px] text-[var(--danger)]">{t('That is not the password.')}</p>}
          <Primary type="submit" className="mt-5 !h-[44px] !px-6" disabled={busy || !secret.trim()}>{t('See the page')}</Primary>
        </form></>}
      {state.is === 'gone' && <><h1 className={h1}>{t('This page is not available')}</h1><p className={dim}>{t('It was taken off the net or its link has changed. Ask whoever sent it to you.')}</p></>}
      {state.is === 'no-net' && <><h1 className={h1}>{t('This page is not available')}</h1><p className={dim}>{t('The server could not be reached. Check your connection.')}</p><Primary className="mt-6 !h-[44px]" disabled={busy} onClick={() => void read()}>{t('Try again')}</Primary></>}
    </div></main>
  )
}
