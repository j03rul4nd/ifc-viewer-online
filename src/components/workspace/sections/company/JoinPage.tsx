// Where a colleague's invitation opens (/workspace/join#t=inv_…): who invites,
// their name already written, and one button. The link stays out of the address
// that a server sees, and waits in this tab while they make their account.

import { useEffect, useState } from 'react'
import { useCloudAccountStore } from '../../../../stores/cloudAccountStore'
import { openInvite, paidApi, paidDataSource, type ApiRole } from '../../../../lib/cloud/paid-client'
import { loadPerson, savePerson } from '../../../../lib/workspace/projects/gate'
import { Field, inputClass, Primary, Quiet, Skeleton } from '../../ui'
import { lookSheet, readLinkLook, stampCss, stampUrl, type LinkLook } from '../../../../lib/brand/link-look'
import { useC } from './strings'

const TOKEN = /^inv_[a-z0-9]{40}$/, KEPT = 'ifc:join'
export const isJoin = (pathname = typeof location === 'undefined' ? '' : location.pathname): boolean => /\/workspace\/join\/?$/.test(pathname)
function tokenHere(): string | null {
  const t = new URLSearchParams(location.hash.slice(1)).get('t') ?? ''
  try { if (TOKEN.test(t)) sessionStorage.setItem(KEPT, t); return TOKEN.test(t) ? t : sessionStorage.getItem(KEPT) } catch { return TOKEN.test(t) ? t : null }
}
/** The face of the company, kept beside the invitation while they make their account. Without anything here nothing is lost: its name comes from the server. */
function lookHere(): LinkLook | undefined {
  const said = location.hash.slice(1)
  try { if (readLinkLook(Object.fromEntries(new URLSearchParams(said)))) sessionStorage.setItem(`${KEPT}:look`, said); return readLinkLook(Object.fromEntries(new URLSearchParams(sessionStorage.getItem(`${KEPT}:look`) ?? said))) } catch { return readLinkLook(Object.fromEntries(new URLSearchParams(said))) }
}
type State = { is: 'loading' | 'gone' | 'expired' | 'no-net' } | { is: 'open'; company: string; role: ApiRole }

export default function JoinPage({ onNavigateHome }: { onNavigateHome: () => void }) {
  const { t } = useC(), [token] = useState(tokenHere), [look] = useState(lookHere), [state, setState] = useState<State>({ is: 'loading' }), [name, setName] = useState(''), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [tries, setTries] = useState(0)
  const status = useCloudAccountStore((s) => s.status), signedIn = paidDataSource(status === 'signed-in') !== 'sample'
  useEffect(() => {
    let live = true
    if (!token) { setState({ is: 'gone' }); return }
    setState({ is: 'loading' })
    void openInvite(token).then((r) => {
      if (!live) return
      if (!r.ok) { setState({ is: r.error.code === 'not_found' ? 'gone' : 'no-net' }); return }
      setName((n) => n || loadPerson() || r.value.name)
      setState(r.value.expired ? { is: 'expired' } : { is: 'open', company: r.value.company, role: r.value.role })
    })
    return () => { live = false }
  }, [token, tries])
  const join = async (): Promise<void> => {
    if (!token || !name.trim() || busy) return
    setBusy(true); setWrong('')
    const r = await paidApi.joinTeam(token, name.trim().slice(0, 80))
    if (!r.ok) {
      setBusy(false)
      if (r.error.code === 'not_found') setState({ is: 'gone' }); else if (r.error.code === 'expired') setState({ is: 'expired' }); else setWrong(r.error.code === 'network' ? t('The server could not be reached. Check your connection.') : t('You could not come in. Try again in a minute.'))
      return
    }
    try { sessionStorage.removeItem(KEPT); sessionStorage.removeItem(`${KEPT}:look`) } catch { /* it is used up all the same */ }
    if (!loadPerson()) savePerson(name)
    // The session opens the company on arriving (lib/cloud/active-company), and the switches of a trial stay.
    const q = new URLSearchParams(location.search); q.set('joined', r.value.org_id)
    location.assign(`${location.pathname.replace(/\/join\/?$/, '')}/projects?${q}`)
  }
  const h1 = 'text-[26px] sm:text-[32px] leading-tight font-semibold tracking-[-0.02em] text-balance'
  const plain = (title: string, text: string, again = false) => <><h1 className={h1}>{title}</h1><p className="mt-3 text-[15.5px] leading-relaxed text-[var(--text-dim)] max-w-[56ch]">{text}</p>{again && <Primary className="mt-6 !h-[44px]" onClick={() => setTries((n) => n + 1)}>{t('Try again')}</Primary>}</>
  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)]" data-testid="join" data-is={state.is}>
      <header className="flex items-center h-[48px] px-4 sm:px-6 border-b border-[var(--border)]">{look && <style>{lookSheet(look, { fill: '--accent', on: '--accent-contrast', text: '--accent-text', edge: '--focus-ring' })}</style>}{look?.l && state.is !== 'gone' ? <><img src={stampUrl(look.l)} alt="" ref={(e) => { if (e) e.style.cssText = `display:block;max-height:32px;max-width:180px;${stampCss(look, document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')}` }} /><span className="flex-1" /><button type="button" onClick={onNavigateHome} className="min-h-[44px] text-[12px] text-[var(--text-dim)]">IFC Viewer Online</button></> : <button type="button" onClick={onNavigateHome} className="min-h-[44px] text-[13.5px] font-semibold">IFC Viewer Online</button>}</header>
      <main className="max-w-[560px] mx-auto px-4 sm:px-6 py-10 sm:py-16">
        {state.is === 'loading' && <Skeleton rows={3} />}
        {state.is === 'gone' && plain(t('This invitation does not work any more'), t('It was used, taken back or changed for a new one. Ask whoever sent it to you.'))}
        {state.is === 'expired' && plain(t('This invitation has expired'), t('Ask for a new link. Whoever invited you creates it with one press.'))}
        {state.is === 'no-net' && plain(t('You could not come in. Try again in a minute.'), t('The server could not be reached. Check your connection.'), true)}
        {state.is === 'open' && <>
          <h1 className={h1}>{state.role === 'editor' || state.role === 'admin' ? t('{{company}} invites you to work on its projects', { company: state.company }) : t('{{company}} invites you to see its projects and comment', { company: state.company })}</h1>
          {signedIn ? <form className="mt-7" onSubmit={(e) => { e.preventDefault(); void join() }}>
            <Field label={t('Your name, as your colleagues will see it')}><input autoComplete="name" maxLength={80} className={`${inputClass} !h-[44px] !text-[15px]`} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            {wrong && <p role="alert" className="mt-3 text-[14px] text-[var(--danger)]">{wrong}</p>}
            <Primary type="submit" className="mt-5 !h-[44px] !px-6" disabled={!name.trim() || busy}>{t('Come in')}</Primary>
          </form> : status === 'loading' ? <div className="mt-7"><Skeleton rows={1} /></div> : <>
            <p className="mt-3 text-[15.5px] leading-relaxed text-[var(--text-dim)] max-w-[56ch]">{t('You need a free account, so that nobody comes in with your name.')}</p>
            <Quiet className="mt-6 !h-[44px]" onClick={() => location.assign(`/sign-in?redirect_url=${encodeURIComponent(location.pathname + location.search)}`)}>{t('Create the account or sign in')}</Quiet>
          </>}
        </>}
      </main>
    </div>
  )
}
