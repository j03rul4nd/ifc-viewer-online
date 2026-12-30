// Where the link of a free trial opens (/workspace/trial#t=try_…): what it gives,
// what is asked in return, the name of the company and one button. The link stays
// out of the address a server sees, and waits in this tab while they make their account.

import { useEffect, useState } from 'react'
import { useCloudAccountStore } from '../../../stores/cloudAccountStore'
import { openTrial, paidApi, paidDataSource } from '../../../lib/cloud/paid-client'
import { Field, inputClass, Primary, Quiet, Skeleton } from '../ui'
import { useT3 } from './strings'

const TOKEN = /^try_[a-z0-9]{40}$/, KEPT = 'ifc:trial'
export const isTrialLink = (pathname = typeof location === 'undefined' ? '' : location.pathname): boolean => /\/workspace\/trial\/?$/.test(pathname)
function tokenHere(): string | null {
  const t = new URLSearchParams(location.hash.slice(1)).get('t') ?? ''
  try { if (TOKEN.test(t)) sessionStorage.setItem(KEPT, t); return TOKEN.test(t) ? t : sessionStorage.getItem(KEPT) } catch { return TOKEN.test(t) ? t : null }
}
type State = { is: 'loading' | 'gone' | 'expired' | 'no-net' } | { is: 'open'; days: number }

export default function TrialPage({ onNavigateHome }: { onNavigateHome: () => void }) {
  const { t } = useT3(), [token] = useState(tokenHere), [state, setState] = useState<State>({ is: 'loading' }), [name, setName] = useState(''), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [tries, setTries] = useState(0)
  const status = useCloudAccountStore((s) => s.status), signedIn = paidDataSource(status === 'signed-in') !== 'sample'
  useEffect(() => {
    let live = true
    if (!token) { setState({ is: 'gone' }); return }
    setState({ is: 'loading' })
    void openTrial(token).then((r) => { if (live) setState(!r.ok ? { is: r.error.code === 'not_found' ? 'gone' : 'no-net' } : r.value.expired ? { is: 'expired' } : { is: 'open', days: r.value.days }) })
    return () => { live = false }
  }, [token, tries])
  const start = async (): Promise<void> => {
    if (!token || busy || (ask && name.trim().length < 2)) return
    setBusy(true); setWrong('')
    const r = await paidApi.startTrial(token, ask ? name.trim().slice(0, 120) : undefined)
    if (!r.ok) {
      setBusy(false)
      const c = r.error.code
      // Who has a company already is not asked for a name.
      if (c === 'company_required') setAsk(true)
      else if (c === 'not_found') setState({ is: 'gone' })
      else if (c === 'expired') setState({ is: 'expired' })
      else setWrong(c === 'trial_used' ? t('Your company has already had its trial.') : c === 'already_paid' ? t('Your company already has the plan.') : c === 'forbidden' ? t('Whoever manages your team has to open this link.') : t('It could not start. Nothing has changed: try again in a minute.'))
      return
    }
    try { sessionStorage.removeItem(KEPT) } catch { /* it is used up all the same */ }
    const q = new URLSearchParams(location.search); q.set('joined', r.value.org_id)
    location.assign(`${location.pathname.replace(/\/trial\/?$/, '')}/projects?${q}`)
  }
  const h1 = 'text-[26px] sm:text-[32px] leading-tight font-semibold tracking-[-0.02em] text-balance', p = 'text-[15.5px] leading-relaxed text-[var(--text-dim)] max-w-[56ch]'
  const plain = (title: string, text: string, again = false) => <><h1 className={h1}>{title}</h1><p className={`mt-3 ${p}`}>{text}</p>{again && <Primary className="mt-6 !h-[44px]" onClick={() => setTries((n) => n + 1)}>{t('Try again')}</Primary>}</>
  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)]" data-testid="trial" data-is={state.is}>
      <header className="flex items-center h-[48px] px-4 sm:px-6 border-b border-[var(--border)]"><button type="button" onClick={onNavigateHome} className="min-h-[44px] text-[13.5px] font-semibold">IFC Viewer Online</button></header>
      <main className="max-w-[560px] mx-auto px-4 sm:px-6 py-10 sm:py-16">
        {state.is === 'loading' && <Skeleton rows={3} />}
        {state.is === 'gone' && plain(t('This link does not work any more'), t('It was used or changed for a new one. Ask whoever sent it to you.'))}
        {state.is === 'expired' && plain(t('This link has expired'), t('Ask for another one: it takes a minute to make.'))}
        {state.is === 'no-net' && plain(t('The server could not be reached'), t('Check your connection and try again.'), true)}
        {state.is === 'open' && <>
          <h1 className={h1}>{t('{{days}} days free with your own projects', { days: state.days })}</h1>
          <p className={`mt-3 ${p}`}>{t('For five people of your company, with everything in the plan. No card, and nothing is charged at the end.')}</p>
          <h2 className="mt-7 text-[16px] font-medium">{t('What we ask in return')}</h2>
          <p className={`mt-1 ${p}`}>{t('Three short questions every two weeks. If a week goes by without an answer, you can look and download but not add anything, until somebody answers.')}</p>
          {signedIn ? <form className="mt-7" onSubmit={(e) => { e.preventDefault(); void start() }}>
            {ask && <Field label={t('The name of your company')}><input autoFocus autoComplete="organization" minLength={2} maxLength={120} className={`${inputClass} !h-[44px] !text-[15px]`} value={name} onChange={(e) => setName(e.target.value)} /></Field>}
            {wrong && <p role="alert" className="mt-3 text-[14px] text-[var(--danger)]">{wrong}</p>}
            <Primary type="submit" className="mt-5 !h-[44px] !px-6" disabled={busy || (ask && name.trim().length < 2)}>{t('Start today')}</Primary>
          </form> : status === 'loading' ? <div className="mt-7"><Skeleton rows={1} /></div>
            : <Quiet className="mt-7 !h-[44px]" onClick={() => location.assign(`/sign-in?redirect_url=${encodeURIComponent(location.pathname + location.search)}`)}>{t('Create the account or sign in')}</Quiet>}
        </>}
      </main>
    </div>
  )
}
