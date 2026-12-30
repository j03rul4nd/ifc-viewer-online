// Who comes in to /workspace (lib/pricing/door.ts). The team, with the preview, as
// always. The rest: in, or one plain page that says why not and what to do. Whoever
// has work in this browser can always take it out, with a plan or without one.

import { useEffect, useState, type ReactNode } from 'react'
import { useEntitlement } from '../../hooks/useEntitlement'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import { companyIs, getEntitlement, planInUse, type EntitlementResponse } from '../../lib/cloud/account-client'
import { isOwnWorkspace, isTrusted, trust } from '../../lib/pricing/door'
import { entryOf } from '../../lib/pricing/door-entry'
import { PRICES } from '../../lib/pricing/plans'
import { pricingPath } from '../../lib/pricing/pricing-paths'
import { fmtEur } from '../../lib/pricing/checkout'
import { useOwnProjects } from '../../lib/workspace/projects/store'
import { wsLocale } from './i18n'
import { FullBackup } from './sections/projects/RealProjects'
import { useR } from './sections/round/strings'
import { Primary, Quiet, Skeleton } from './ui'
import JoinPage, { isJoin } from './sections/company/JoinPage'
import TrialPage, { isTrialLink } from './trial/TrialPage'
import { Paused } from './trial/Questions'

const whoIs = (e: EntitlementResponse) => { const p = planInUse(e); return { plan: p.plan, status: p.planStatus } }

/** After this the check is not coming: it is said, and it can be tried again. */
const WAIT_MS = 12_000, COMPANY_MS = 2_000

export default function Door({ children, onNavigateHome }: { children: ReactNode; onNavigateHome: () => void }) {
  const [own] = useState(isOwnWorkspace), [invited] = useState(isJoin), [trying] = useState(isTrialLink)
  // Whoever is invited has no plan yet: it is the one of the company they are coming to.
  if (invited) return <JoinPage onNavigateHome={onNavigateHome} />
  if (trying) return <TrialPage onNavigateHome={onNavigateHome} />
  return own ? <Asked onNavigateHome={onNavigateHome}>{children}</Asked> : <>{children}</>
}

function Asked({ children, onNavigateHome }: { children: ReactNode; onNavigateHome: () => void }) {
  const who = useEntitlement(), user = useCloudAccountStore((s) => s.userId), [trusted] = useState(isTrusted), [asked, setAsked] = useState<string | null>(null), [late, setLate] = useState(false)
  const signedIn = who.status !== 'anonymous' && who.status !== 'checking'
  // The server is asked once for each person. That it does not answer is not that there is no plan.
  useEffect(() => {
    if (!signedIn) return
    let live = true
    const ask = async (): Promise<void> => {
      const once = async () => { const token = await useCloudAccountStore.getState().getToken?.(); return token ? getEntitlement(token) : null }
      let a = await once()
      // The plan belongs to the company, and the session takes a moment to open it: a no is asked twice.
      if (live && a?.ok && entryOf(whoIs(a.value), true, false) !== 'in') { await new Promise((r) => setTimeout(r, COMPANY_MS)); if (live) a = await once() }
      if (!live) return
      if (a?.ok) { useCloudAccountStore.getState().setPlanCache(planInUse(a.value)); useCloudAccountStore.setState({ company: companyIs(a.value) }); setAsked(user ?? '') } else setLate(true)
    }
    void ask().catch(() => { if (live) setLate(true) })
    return () => { live = false }
  }, [signedIn, user])
  const entry = entryOf(who, signedIn && asked === (user ?? ''), trusted)
  useEffect(() => { if (entry !== 'waiting') return; const t = setTimeout(() => setLate(true), WAIT_MS); return () => clearTimeout(t) }, [entry])
  // Only what is known for sure is remembered: a plan that is there, or one that is not.
  useEffect(() => { if (entry === 'in' && signedIn && asked !== null) trust(true); else if (entry === 'ended' || entry === 'no-plan') trust(false) }, [entry, signedIn, asked])
  if (entry === 'in') return <Paused onNavigateHome={onNavigateHome}>{children}</Paused>
  return <Outside entry={entry} late={late} pro={who.plan === 'pro' && who.status !== 'canceled'} onNavigateHome={onNavigateHome} />
}

function Outside({ entry, late, pro, onNavigateHome }: { entry: 'waiting' | 'sign-in' | 'ended' | 'no-plan'; late: boolean; pro: boolean; onNavigateHome: () => void }) {
  const r = useR(), mine = useOwnProjects().length, [note, setNote] = useState<string | null>(null), lang = wsLocale()
  const go = (to: string): void => { window.location.assign(to) }, plan = (): void => go(pricingPath(lang.slice(0, 2))), tap = '!h-[44px] sm:!h-[36px]'
  const price = r('{{price}} a month for your whole company, with all its projects.', { price: fmtEur(PRICES.project.monthly) })
  const title = entry === 'sign-in' ? r('Sign in to open your projects') : entry === 'ended' ? r('Your plan has ended') : entry === 'no-plan' ? r('All the versions of your projects, in order') : r('Your plan could not be checked')
  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)]" data-testid="workspace-door" data-entry={entry}>
      <header className="flex items-center h-[48px] px-4 sm:px-6 border-b border-[var(--border)]"><button type="button" onClick={onNavigateHome} className="min-h-[44px] text-[13.5px] font-semibold">IFC Viewer Online</button></header>
      <main className="max-w-[640px] mx-auto px-4 sm:px-6 py-10 sm:py-16">
        {entry === 'waiting' && !late ? <div role="status"><span className="sr-only">{r('Checking your plan…')}</span><Skeleton rows={3} /></div> : <>
          <h1 className="text-[26px] sm:text-[32px] leading-tight font-semibold tracking-[-0.02em] text-balance">{title}</h1>
          <div className="mt-3 space-y-2 text-[15.5px] leading-relaxed text-[var(--text-dim)] max-w-[56ch]">
            {entry === 'waiting' && <p>{r('Check your connection and try again. Nothing has been lost.')}</p>}
            {entry === 'ended' && <p>{r('Your projects are still in this browser, and they are yours.')}</p>}
            {(entry === 'no-plan' || entry === 'sign-in') && <p>{r('Drop each new version: you see what changed, what you have to decide and who to tell. Your files do not leave this browser.')}</p>}
            {entry === 'no-plan' && pro && <p>{r('Your Pro plan does not include it.')}</p>}
            {(entry === 'no-plan' || entry === 'ended') && <p className="text-[var(--text)]">{price}</p>}
          </div>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {entry === 'waiting' && <Primary className={tap} onClick={() => window.location.reload()}>{r('Try again')}</Primary>}
            {entry === 'sign-in' && <Primary className={tap} onClick={() => go(`/sign-in?redirect_url=${encodeURIComponent(window.location.pathname + window.location.search)}`)}>{r('Sign in')}</Primary>}
            {(entry === 'no-plan' || entry === 'ended') && <Primary className={tap} onClick={plan}>{r('See the plan')}</Primary>}
            {entry === 'sign-in' && <Quiet className={tap} onClick={plan}>{r('See the plan')}</Quiet>}
          </div>
          {mine > 0 && <section className="mt-10 pt-6 border-t border-[var(--border)]">
            <h2 className="text-[16px] font-medium">{r('Take your work with you')}</h2>
            <p className="mt-1 mb-3 text-[14px] text-[var(--text-dim)] max-w-[56ch]">{r('A file with your projects, their versions, decisions and photos. You do not need a plan for this.')}</p>
            <FullBackup onNote={setNote} />{note && <p role="status" className="mt-2 text-[14px]">{note}</p>}
          </section>}
        </>}
      </main>
    </div>
  )
}
