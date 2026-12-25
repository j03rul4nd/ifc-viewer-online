// ─── WorkspacePreview ─────────────────────────────────────────────────────────
// /workspace/<section> — design of the paid workspace on sample data, so the
// layout and copy can mature before anything is spent on a backend
// (docs-planning/08, 11). Team-only: the route exists only behind the pricing
// preview gate. English-only until the design settles.
//
// Design rules (docs-planning/10): the work leads and chrome recedes; accent
// colour only for actions and the active item; every screen has its empty,
// loading, dense and error state; the section lives in the URL; motion only
// where it carries information; cost is visible before any action.
//
// Layout by device (CSS only, same markup everywhere):
//   phone  < 768   top bar + bottom tab bar (secondary sections under "More")
//   tablet 768–1023 icon rail
//   desktop ≥ 1024 labelled sidebar
// Sections, their plan and their nav entry come from ./registry.

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { page } from './page'
import { MoreHorizontal, Lock, LifeBuoy } from 'lucide-react'
import { initials as initialsOf, setOwnPeople } from './work/roster'
import { useStoredCompanyBrand } from '../../hooks/useCompanyBrand'
import { loadPerson, PERSON_EVENT } from '../../lib/workspace/projects/gate'
import { useJ } from './sections/projects/strings'
import { SCENARIOS, scenarioData, showsSamples, withOwnProjects, withoutAccount, type Scenario, type TicketKind } from './sample-data'
import { useWorkspaceProjects } from '../../lib/workspace/projects/as-sample'
import { SoonChip } from './Soon'
import { ChevronRight } from 'lucide-react'
import DemoGuide from './demo/DemoGuide'
import { readDemo } from './demo/flow'
import { AREAS, SAMPLE_ONLY, SECTIONS, canUse, forOwn, forRound, menuOf, sectionFromPath, type PaidPlan, type SectionActions, type SectionId, type SectionDef } from './registry'
import { usePaidLive, usePaidQuery } from '../../hooks/usePaidQuery'
import { paidApi, type ApiMe } from '../../lib/cloud/paid-client'
import { Banner, Dialog, Head, Primary, Quiet, Skeleton, fmtInt, NAV_EVENT, notifyNav } from './ui'
import { isCloudEnabled } from '../../lib/cloud/api-client'
import { useIssued } from '../../lib/certify/issued'
import { AccessContext, PERSONAS, SAMPLE_POLICIES, accessFor, canSee, type Action, type PersonaId } from './roles'
import type { CheckoutItem, CheckoutOutcome } from '../../lib/pricing/checkout'
import { workspaceCheckoutProvider } from '../../lib/pricing/checkout-provider'
import { isBillingEnabled } from '../../lib/cloud/pro-reserve'
import { createCheckout } from '../../lib/cloud/account-client'
import { useCloudAccountStore } from '../../stores/cloudAccountStore'
import Nothing from './sections/round/Nothing'
import { getPaidToken } from '../../lib/cloud/paid-client'
import CloudJobDialog from './CloudJobDialog'
import CheckoutDialog from './CheckoutDialog'
import LockedSection from './LockedSection'
import { Connected } from './Connected'
import ContactDialog from './ContactDialog'
import GuidedTour from './GuidedTour'
import { TODAY_TOUR, TOURS, tourForPath, seenTours, markSeen, type Tour } from '../../lib/workspace-tours/tours'
import { useTheme, type ThemeMode } from '../../theme'
import { singleKeys, setSingleKeys } from '../../lib/workspace/single-keys'
import { useTx, rich } from './i18n'
import { WorkspaceSearch } from './search/CommandPalette'
import { QuickAccessNav } from './search/QuickAccess'
import { useQuickAccess, useRecordVisits, currentRef } from './search/useQuickAccess'
import { longDay } from './dates'
import { markPlanWelcome } from './retention'
import { isRoundOn } from '../../lib/workspace/round/flag'
import { isOwnWorkspace, trust } from '../../lib/pricing/door'
import { RoundContext, useRoundOn } from './sections/round/on'
import { holdDrops } from './sections/round/early'
import { useR } from './sections/round/strings'
import KeptNotices from './sections/projects/KeptNotices'
import { leaveClosesIt } from './floating'
export { recover } from '../../lib/workspace/keep/keep'

/** La Ronda (docs/VERSION_ROUND.md): behind its switch, and not even loaded with it off. */
const RoundShell = page(() => import('./sections/round/Shell'))
/** In its place until it is loaded: what is dropped meanwhile waits for it. */
function RoundComing() { useEffect(holdDrops, []); return null }


const BASE = `${import.meta.env.BASE_URL ?? '/'}workspace`
const hrefOf = (id: SectionId) => (id === 'overview' ? BASE : `${BASE}/${id}`)
const TOP_UP: CheckoutItem = { kind: 'pack', pack: 'pack_19' }

function NavLink({ s, active, locked, go, variant }: { s: SectionDef; active: boolean; locked: boolean; go: (id: SectionId) => void; variant: 'side' | 'rail' | 'tab' | 'menu' }) {
  const tx = useTx(), roundOn = useRoundOn()
  const Icon = s.icon
  const base = {
    side: 'h-[34px] px-2.5 gap-2.5 rounded-[7px] text-[14px]',
    rail: 'w-[76px] h-[54px] flex-col justify-center gap-1 rounded-[9px] text-[12px]',
    tab: 'flex-1 min-w-0 flex-col justify-center gap-0.5 h-full text-[12px]',
    menu: 'h-[44px] px-4 gap-3 text-[14px]',
  }[variant]
  const tone = active
    ? (variant === 'tab' ? 'text-[var(--text)] font-medium' : 'bg-[var(--surface-2)] text-[var(--text)] font-medium')
    : 'text-[var(--text-dim)] hover:text-[var(--text)]'
  return (
    <a href={hrefOf(s.id)} title={variant === 'rail' ? tx(s.label) : undefined}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); go(s.id) }}
      aria-current={active ? 'page' : undefined}
      className={`shrink-0 flex items-center no-underline ${base} ${tone}`}>
      <Icon aria-hidden size={variant === 'tab' ? 20 : variant === 'rail' ? 18 : 16} strokeWidth={active ? 2.1 : 1.7} className={`shrink-0 ${active ? 'text-[var(--accent-text)]' : ''}`} />
      <span className={variant === 'side' || variant === 'menu' ? 'flex-1 min-w-0 truncate' : 'max-w-full px-0.5 truncate'}>{variant === 'tab' || variant === 'rail' ? tx(s.short ?? s.label) : tx(s.label)}</span>
      {s.soon && !(roundOn && s.id === 'issues') && (variant === 'menu' || variant === 'side') && <SoonChip />}
      {locked && !s.soon && variant !== 'tab' && variant !== 'rail' && <Lock aria-label={tx("Needs an upgrade")} size={12} className="text-[var(--text-faint)]" />}
    </a>
  )
}

/** Paid screens that already count the projects of this browser. */
const TeamPage = page(() => import('./sections/round/TeamPage')), ValuePage = page(() => import('./sections/round/ValuePage'))
const OWN_DATA: ReadonlySet<SectionId> = new Set(['quality', 'value', 'pages', 'issues'])
const NO_SAMPLES: ReadonlySet<SectionId> = new Set()

export default function WorkspacePreview({ onNavigateHome }: { onNavigateHome: () => void }) {
  const tx = useTx()
  const [section, setSection] = useState<SectionId>(() => (typeof location !== 'undefined' ? sectionFromPath(location.pathname) : 'overview'))
  const [scenario, setScenario] = useState<Scenario>('active')
  const [roundOn] = useState(() => isRoundOn())
  // Somebody who pays: no controls of the preview, and nothing of the sample anywhere (lib/pricing/door).
  const [real] = useState(isOwnWorkspace), signOut = useCloudAccountStore((s) => s.signOut)
  // The sales demo walks the Project screens, so it opens on Project. So does the round, which needs that plan.
  const [previewPlan, setPreviewPlan] = useState<PaidPlan>(() => ((typeof location !== 'undefined' && readDemo(location.search, typeof sessionStorage !== 'undefined' ? sessionStorage : null) !== null) || roundOn ? 'team' : 'pro'))
  const [persona, setPersona] = useState<PersonaId>('owner')
  const [policies, setPolicies] = useState(SAMPLE_POLICIES)
  const [checkoutOutcome, setCheckoutOutcome] = useState<CheckoutOutcome['status']>('paid')
  const [jobOpen, setJobOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [checkout, setCheckout] = useState<CheckoutItem | null>(null)
  const [contact, setContact] = useState<{ kind: TicketKind; ref?: string } | null>(null)
  const [tour, setTour] = useState<Tour | null>(null)
  const [seen, setSeen] = useState(() => seenTours())
  // Re-read the URL's second segment on every navigation, for sub-page tours.
  const [path, setPath] = useState(() => (typeof location !== 'undefined' ? location.pathname : ''))
  useEffect(() => leaveClosesIt(), [])
  useEffect(() => {
    const sync = () => setPath(location.pathname)
    addEventListener('popstate', sync)
    addEventListener(NAV_EVENT, sync)
    return () => { removeEventListener('popstate', sync); removeEventListener(NAV_EVENT, sync) }
  }, [])
  const jp = useJ()
  const company = useStoredCompanyBrand()?.name
  const [person, setPerson] = useState(loadPerson)
  useEffect(() => {
    const on = () => setPerson(loadPerson())
    addEventListener(PERSON_EVENT, on); addEventListener('storage', on)
    return () => { removeEventListener(PERSON_EVENT, on); removeEventListener('storage', on) }
  }, [])
  const limit = PERSONAS.find((p) => p.id === persona)!.projects
  const base = useMemo(() => scenarioData(scenario), [scenario])
  // The user's own projects replace the sample ones as soon as there is one. An
  // empty scenario stays empty: sections read "no projects" as "show no samples".
  const ownOrSample = useWorkspaceProjects(base.projects)
  const live = usePaidLive(), email = useCloudAccountStore((s) => s.email)
  const data = useMemo(() => {
    const mine = base.projects.length && ownOrSample !== base.projects
    // Connected and with nothing yet: empty, as a new workspace is, and not the projects of the sample.
    const from = mine || ((live || real) && roundOn) ? withOwnProjects(base, mine ? ownOrSample : [], person || tx('Me'), company) : base
    const projects = from.projects
    return { ...from, projects: limit === null ? projects : projects.slice(0, limit), account: { ...from.account, plan: previewPlan, ...((live || real) && roundOn ? { email: email ?? '' } : {}) } }
  }, [base, ownOrSample, previewPlan, limit, person, company, tx, live, real, roundOn, email])
  setOwnPeople(showsSamples(data) ? null : tx('Me'), jp('The user'))
  // Live, what this person may do comes from the API; the screen only follows it.
  const me = usePaidQuery<ApiMe | null>(() => paidApi.me(), null)
  const access = useMemo(() => {
    const preview = accessFor(persona, policies, setPolicies)
    if (me.source !== 'live' || !me.data) return preview
    const allowed = new Set(me.data.can)
    return { ...preview, role: me.data.role, can: (a: Action) => allowed.has(a) }
  }, [persona, policies, me.source, me.data])
  const top = useRef<HTMLDivElement>(null)
  // VITE_BILLING_ENABLED off → the preview stub; on → Stripe through ifc-cloud-api (docs/GO_LIVE_CHECKLIST.md).
  const provider = useMemo(() => workspaceCheckoutProvider(checkoutOutcome, {
    getToken: getPaidToken, createCheckout, redirect: (url) => window.location.assign(url),
  }), [checkoutOutcome])

  // The section is part of the URL so refresh, Back/Forward and links work.
  const go = useCallback((s: SectionId) => {
    setSection(s)
    setMoreOpen(false)
    // From a page inside of the same section too: that page hears it, and leaves its place to the first one.
    if (typeof history !== 'undefined' && location.pathname !== hrefOf(s)) { history.pushState(null, '', hrefOf(s)); dispatchEvent(new PopStateEvent('popstate')); notifyNav() }
    // The app scrolls inside its route container, not the window.
    top.current?.scrollIntoView?.({ block: 'start' })
  }, [])
  useEffect(() => {
    const onPop = () => setSection(sectionFromPath(location.pathname))
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])

  // Nothing runs on a server yet: next to somebody's own projects, the window of the design would be a button that does nothing.
  const bare = roundOn && !!data.own, issued = useIssued().length
  const actions: SectionActions = useMemo(() => ({
    go, newJob: () => (bare ? go('jobs') : setJobOpen(true)), topUp: () => setCheckout(TOP_UP), buy: setCheckout,
    contact: (kind, ref) => setContact({ kind, ref }),
    // The project id rides in the URL; Projects reads it when it mounts.
    tour: (id) => {
      const t = rounds && id === 'overview' ? TODAY_TOUR : TOURS.find((x) => x.id === id)
      if (!t) return
      const [sec, sub] = t.section.split('/')
      if (sub && sub !== 'detail') { history.pushState(null, '', `${hrefOf(sec as SectionId)}/${sub}`); dispatchEvent(new PopStateEvent('popstate')) }
      // Detail tours start from the detail page the user is already on.
      else if (!sub) go(sec as SectionId)
      // Let the page render before the tour looks for its anchors.
      setTimeout(() => setTour(t), 120)
    },
    openProject: (id) => {
      if (typeof history !== 'undefined') { history.pushState(null, '', `${hrefOf('projects')}/${id}`); dispatchEvent(new PopStateEvent('popstate')); notifyNav() }
      setSection('projects')
      top.current?.scrollIntoView?.({ block: 'start' })
    },
  }), [go, bare])

  // Live (API connected): the API enforces plan and role per call, so the shell
  // locks nothing and each screen shows the API's own answer.
  const plan = live ? 'team' : data.account.plan
  const current = SECTIONS.find((s) => s.id === section)!
  const rounds = roundOn && plan === 'team'
  const samples = live ? NO_SAMPLES : SAMPLE_ONLY, r = useR()
  const local = rounds && !live && !!data.own, shown = useMemo(() => (local ? withoutAccount(data) : live ? { ...withoutAccount(data), local: false, server: true } : data), [local, live, data])
  // The guided demo is also embedded in blog posts, which never talk about AI:
  // the optional AI-credits section stays out of its navigation.
  const inDemo = typeof location !== 'undefined' && readDemo(location.search, typeof sessionStorage !== 'undefined' ? sessionStorage : null) !== null
  const visible = SECTIONS.filter((s) => canSee(s.id, access.can) && !(inDemo && s.id === 'ai') && !(real && SAMPLE_ONLY.has(s.id))).map((s) => (rounds ? forRound(s) : s)).flatMap((s) => (rounds && data.own ? forOwn(s, issued > 0 || isCloudEnabled(), live) : [s]))
  const { main, tabs, others, account } = menuOf(visible, rounds)
  const more = [...main.filter((s) => !tabs.includes(s)), ...others, ...account]
  const initials = data.own ? initialsOf(data.account.name) : data.account.name.split(' ').map((w) => w[0]).slice(0, 2).join('')
  const moreActive = more.some((s) => s.id === section)
  const othersActive = others.some((s) => s.id === section)

  let body: React.ReactNode
  if (scenario === 'loading') body = <><div className="h-[28px] w-[180px] mb-5 rounded-[6px] bg-[var(--surface-2)]" /><Skeleton rows={4} /></>
  else if (scenario === 'error') body = (
    <Banner tone="danger" title={tx("We couldn't load your workspace")} action={<Primary onClick={() => setScenario('active')}>{tx("Retry")}</Primary>}>
      {rich(tx('Your projects and credits are safe. Check your connection; if it keeps failing, <0>tell us</0> — the report includes what we need.'), [(c) => <button className="text-[var(--accent-text)] hover:underline" onClick={() => setContact({ kind: 'bug' })}>{c}</button>])}
    </Banner>
  )
  else if (!canSee(section, access.can)) body = <Banner tone="info" title={tx('Your role does not include this')} action={<Quiet onClick={() => go('overview')}>{tx('Go to overview')}</Quiet>}>{tx('Ask an admin of your company if you need it: they decide what each role can do.')}</Banner>
  // Its page is still a design. Who pays does not get it, not even by its address.
  else if (real && (SAMPLE_ONLY.has(section) || (section === 'billing' && !live))) body = <><Head title={tx(current.label)} /><p className="text-[16px] font-medium">{section === 'billing' ? r('This page could not be read') : r('This part is not on yet')}</p><p className="mt-1.5 text-[14px] text-[var(--text-dim)]">{section === 'billing' ? r('Nothing has been lost. Check your connection and try again.') : r('The rest of your workspace works as always.')}</p></>
  else if (!canUse(plan, current)) body = <LockedSection section={current} current={plan} period={data.account.billing} onUpgrade={setCheckout} ownData={data.own && OWN_DATA.has(section)}
    preview={<current.Component key={section} data={{ ...data, account: { ...data.account, plan: current.requires } }} actions={actions} />} />
  else {
    body = <current.Component key={section} data={shown} actions={actions} />
    // Connected, what the server does not answer is never filled in with the sample.
    const own = section === 'team' ? <TeamPage /> : section === 'value' ? <ValuePage /> : section === 'quality' ? <><Head title={tx(current.label)} /><Nothing title={r('Nothing to check yet')} /></> : null
    if (rounds && live) body = <Connected key={section} title={tx(current.label)} instead={own && <Suspense fallback={<Skeleton rows={4} />}>{own}</Suspense>}>{body}</Connected>
  }

  const sub = path.split('/workspace/')[1]?.split('/')[1]
  const pageTour = scenario === 'loading' || scenario === 'error' || !canUse(plan, current) ? undefined
    : (rounds && section === 'overview' ? TODAY_TOUR : tourForPath(section, section === 'projects' && sub ? 'detail' : sub))
  // Offered once, on the first visit; after that tours wait in the account menu and in Help.
  // Today says by itself where to look: there it is only in the menu.
  const offerTour = pageTour && !rounds && section === 'overview' && seen.size === 0 && !tour ? pageTour : undefined
  const status = data.account.status
  // Search and quick access (./search): recents, most used and stars, kept in this browser.
  const quick = useQuickAccess()
  useRecordVisits(section, path, data)
  const runner = useMemo(() => ({ ...actions, pageTour: () => { if (pageTour) setTour(pageTour) } }), [actions, pageTour])
  const allowed = useMemo(() => new Set<string>(visible.map((s) => s.id)), [visible])
  const { mode, setMode } = useTheme()
  const [keys, setKeys] = useState(singleKeys)
  return (
    <AccessContext.Provider value={access}>
    <RoundContext.Provider value={rounds}>
    <div ref={top} className={`min-h-[100dvh] bg-[var(--bg)] text-[var(--text)] ${rounds ? '[--tap:44px] [--hint:var(--text-faint)] [--menu-ring:var(--accent)] [--knob:var(--text-dim)] [&_main_:focus-visible]:scroll-mt-[60px] [&_main_:focus-visible]:scroll-mb-[calc(80px+var(--dock,0px)+var(--bar,0px))]' : ''}`}>
      <header className={`sticky top-0 z-20 flex items-center ${rounds ? 'gap-1' : 'gap-2'} sm:gap-3 px-4 sm:px-6 h-[48px] border-b border-[var(--border)] bg-[var(--bg)] pt-[env(safe-area-inset-top)] box-content`}>
        {rounds && <button type="button" onClick={() => document.getElementById('workspace-main')?.focus()} className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-1.5 focus:z-30 focus:px-3 focus:min-h-[36px] focus:rounded-[8px] focus:border focus:border-[var(--border-control)] focus:bg-[var(--surface)] focus:text-[13.5px]">{tx("Skip to the content")}</button>}
        <button onClick={onNavigateHome} className="min-h-[var(--tap,32px)] sm:min-h-[32px] text-[13.5px] font-semibold whitespace-nowrap">{tx("IFC Viewer Online")}</button>
        {/* Their own work needs no such label; the menu on the right still says this is a preview. */}
        {!data.own && !(rounds && section === 'overview') && <span className={`hidden ${rounds ? 'lg:inline' : 'sm:inline'} text-[12px] px-2 py-0.5 rounded-full border border-[var(--border)] text-[var(--text-dim)] whitespace-nowrap`}>{live ? tx('Preview') : tx('Design preview · sample data')}</span>}
        <span className="flex-1" />
        {/* With the round on, a narrow phone has room for what is used every day. */}
        {!real && <details data-floating className={`relative shrink-0 ${rounds ? 'max-[359px]:hidden' : ''}`}>
          <summary className="list-none cursor-pointer whitespace-nowrap text-[12px] px-2 h-[var(--tap,28px)] sm:h-[28px] min-w-[var(--tap,auto)] sm:min-w-[auto] flex items-center justify-center rounded-[6px] border border-[var(--border)] text-[var(--text-faint)] hover:text-[var(--text)]">{tx("Preview")}</summary>
          <div className="absolute right-0 mt-2 w-[240px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xl z-30 space-y-3">
            <label className="block text-[12px] text-[var(--text-faint)]">
              {tx("Plan")}
              <select value={previewPlan} onChange={(e) => setPreviewPlan(e.target.value as PaidPlan)} className="mt-1 w-full h-[32px] bg-[var(--surface-2)] border border-[var(--border)] rounded-[6px] px-1.5 text-[12.5px] text-[var(--text)]">
                <option value="pro">{tx("Pro")}</option>
                <option value="team">{tx("Project")}</option>
              </select>
            </label>
            <label className="block text-[12px] text-[var(--text-faint)]">
              {tx("See it as")}
              <select value={persona} onChange={(e) => setPersona(e.target.value as PersonaId)} className="mt-1 w-full h-[32px] bg-[var(--surface-2)] border border-[var(--border)] rounded-[6px] px-1.5 text-[12.5px] text-[var(--text)]">
                {PERSONAS.map((p) => <option key={p.id} value={p.id}>{tx(p.label)}</option>)}
              </select>
            </label>
            <label className="block text-[12px] text-[var(--text-faint)]">
              {tx("Account state")}
              <select value={scenario} onChange={(e) => setScenario(e.target.value as Scenario)} className="mt-1 w-full h-[32px] bg-[var(--surface-2)] border border-[var(--border)] rounded-[6px] px-1.5 text-[12.5px] text-[var(--text)]">
                {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{tx(s.label)}</option>)}
              </select>
            </label>
            <label className="block text-[12px] text-[var(--text-faint)]">
              {tx("Checkout ends in")}
              <select value={checkoutOutcome} onChange={(e) => setCheckoutOutcome(e.target.value as CheckoutOutcome['status'])} className="mt-1 w-full h-[32px] bg-[var(--surface-2)] border border-[var(--border)] rounded-[6px] px-1.5 text-[12.5px] text-[var(--text)]">
                <option value="paid">{tx("Payment succeeds")}</option>
                <option value="canceled">{tx("Buyer leaves the payment page")}</option>
                <option value="failed">{tx("Card declined")}</option>
              </select>
            </label>
          </div>
        </details>}
        <WorkspaceSearch data={data} visible={visible} runner={runner} quick={quick} current={currentRef(section, path, data)} />
        {!rounds && !live && <button onClick={() => go('billing')} className="hidden sm:inline text-[12.5px] tabular-nums text-[var(--text-dim)] hover:text-[var(--text)] whitespace-nowrap min-h-[32px]">{tx('{{n}} credits', { n: fmtInt(data.account.credits.balance) })}</button>}
        <button onClick={() => go('support')} aria-label={tx("Help & support")} title={tx("Help & support")} className={`${rounds ? 'hidden sm:grid' : 'grid'} w-8 h-8 place-items-center rounded-[7px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]`}><LifeBuoy size={16} aria-hidden /></button>
        <details className="relative" data-account-menu data-floating>
          <summary aria-label={tx("Account")} className="relative list-none cursor-pointer w-8 h-8 grid place-items-center rounded-full before:absolute before:content-[''] before:inset-[calc((30px-var(--tap,30px))/2)] sm:before:inset-0 bg-[var(--surface-2)] border border-[var(--border)] text-[12px] font-semibold">{initials}</summary>
          <div className="absolute right-0 mt-2 w-[260px] rounded-[10px] border border-[var(--border)] bg-[var(--surface)] shadow-xl z-30 py-1.5">
            <div className="px-4 py-2 border-b border-[var(--border)] mb-1">
              <p className="text-[13px] font-medium truncate" title={data.account.name}>{data.account.name}</p>
              {!data.own && <p className="text-[12px] text-[var(--text-faint)] truncate" title={data.account.email}>{data.account.email}</p>}
              {!local && !live && <p className="mt-1 text-[12px] text-[var(--text-dim)]">{data.account.plan === 'team' ? tx("Project") : tx("Pro")} · {tx('{{n}} credits', { n: fmtInt(data.account.credits.balance) })}</p>}
            </div>
            {[...account.filter((s) => s.id !== 'billing'), ...visible.filter((s) => s.id === 'billing')].map((s) => (
              <button key={s.id} onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; go(s.id) }}
                className="w-full text-left px-4 h-[36px] text-[13px] hover:bg-[var(--surface-2)] flex items-center gap-2.5"><s.icon size={15} aria-hidden className="text-[var(--text-dim)]" />{tx(s.label)}</button>
            ))}
            <button onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; setContact({ kind: 'bug' }) }}
              className="w-full text-left px-4 h-[36px] text-[13px] hover:bg-[var(--surface-2)]">{tx("Report a problem")}</button>
            {pageTour && (
              <button onClick={(e) => { (e.currentTarget.closest('details') as HTMLDetailsElement).open = false; setTour(pageTour) }}
                className="w-full text-left px-4 h-[36px] text-[13px] hover:bg-[var(--surface-2)]">{tx("Tour this page")}</button>
            )}
            <fieldset className="border-t border-[var(--border)] mt-1 px-4 pt-3 pb-2">
              <legend className="sr-only">{tx('Theme')}</legend>
              <div className="flex rounded-[8px] border border-[var(--border)] p-0.5">
                {(['light', 'dark', 'system'] as ThemeMode[]).map((m) => (
                  <label key={m} className={`flex-1 min-w-0 h-[32px] grid place-items-center rounded-[6px] text-[13px] cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus-ring)] ${mode === m ? 'bg-[var(--surface-2)] font-medium' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`}>
                    <input type="radio" name="ws-theme" className="sr-only" checked={mode === m} onChange={() => setMode(m)} />
                    <span className="max-w-full truncate px-1">{m === 'light' ? tx('Light') : m === 'dark' ? tx('Dark') : tx('System')}</span>
                  </label>
                ))}
              </div>
              <label className="mt-2 min-h-[32px] hidden md:flex items-center gap-2.5 text-[13px] cursor-pointer">
                <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={keys} onChange={(e) => { setSingleKeys(e.target.checked); setKeys(e.target.checked) }} />
                {tx('Single-key shortcuts')}
              </label>
            </fieldset>
            <div className="border-t border-[var(--border)] mt-1 pt-1">
              {(signOut || !real) && <button onClick={() => { if (signOut) void signOut().then(() => { trust(false); onNavigateHome() }) }} className="w-full text-left px-4 h-[36px] text-[13px] text-[var(--text-dim)] hover:bg-[var(--surface-2)]">{tx("Sign out")}</button>}
            </div>
          </div>
        </details>
      </header>

      <div className="flex max-w-[1280px] mx-auto">
        <nav aria-label={tx("Workspace")} className="hidden md:flex md:flex-col md:shrink-0 md:sticky md:top-[48px] md:self-start md:h-[calc(100dvh-48px)] md:overflow-y-auto md:overscroll-contain md:py-5 md:px-2 lg:px-3 md:gap-0.5 md:items-center lg:items-stretch lg:w-[228px]">
          {/* Rail (tablet): icon and word. Sidebar (desktop): the week's work, the rest folded. */}
          <div className="flex flex-col gap-1 items-center lg:hidden">
            {main.map((s) => <NavLink key={s.id} s={s} active={section === s.id} locked={!canUse(plan, s)} go={go} variant="rail" />)}
            <button type="button" onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen} aria-haspopup="menu"
              className={`w-[76px] h-[54px] flex flex-col items-center justify-center gap-1 rounded-[9px] text-[12px] ${othersActive || moreOpen ? 'bg-[var(--surface-2)] text-[var(--text)] font-medium' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`}>
              <MoreHorizontal aria-hidden size={18} />{tx('More')}
            </button>
          </div>
          <div className="hidden lg:flex flex-col gap-0.5">
            {main.map((s) => <NavLink key={s.id} s={s} active={section === s.id} locked={!canUse(plan, s)} go={go} variant="side" />)}
            <QuickAccessNav quick={quick} runner={runner} allowed={allowed} round={rounds} />
            <details className="mt-4 group" open={othersActive || undefined} data-testid="ws-more-sections">
              <summary className="list-none cursor-pointer flex items-center gap-1.5 h-[32px] px-2.5 rounded-[7px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)]">
                <ChevronRight aria-hidden size={14} className="transition-transform group-open:rotate-90" />{rounds ? tx('All tools') : tx('More sections')}
              </summary>
              <div className="mt-0.5 flex flex-col gap-0.5">
                {rounds
                  ? [...AREAS.map((a) => ({ id: a.id as string, label: a.label ? tx(a.label) : '', own: others.filter((s) => (s.area ?? 'home') === a.id && !samples.has(s.id)) })), { id: 'samples', label: r('Not ready yet, with sample data'), own: others.filter((s) => samples.has(s.id)) }].map((a) => a.own.length > 0 && (
                    <div key={a.id} role="group" aria-label={a.label || undefined} className="flex flex-col gap-0.5">
                      {a.label && <p aria-hidden className="mt-2.5 mb-0.5 px-2.5 text-[12px] font-medium text-[var(--text-faint)]">{a.label}</p>}
                      {a.own.map((s) => <NavLink key={s.id} s={s} active={section === s.id} locked={!canUse(plan, s)} go={go} variant="side" />)}
                    </div>))
                  : others.map((s) => <NavLink key={s.id} s={s} active={section === s.id} locked={!canUse(plan, s)} go={go} variant="side" />)}
              </div>
            </details>
          </div>
          <div className="hidden lg:flex mt-auto pt-3 w-full flex-col gap-0.5">
            {account.filter((s) => s.id === 'settings').map((s) => <NavLink key={s.id} s={s} active={section === s.id} locked={false} go={go} variant="side" />)}
          </div>
        </nav>
        <main id="workspace-main" tabIndex={rounds ? -1 : undefined} className="outline-none flex-1 min-w-0 px-4 sm:px-6 py-5 pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-8">
          {status === 'past_due' && scenario !== 'loading' && scenario !== 'error' && (
            <Banner tone="danger" title={tx("Your last payment didn't go through")}
              action={<Primary onClick={() => go('billing')}>{tx("Update card")}</Primary>}>
              {tx("We'll retry over the next 14 days and your plan keeps working meanwhile. Card ending {{last4}}.", { last4: data.account.card.last4 })}
            </Banner>
          )}
          {status === 'canceled' && scenario !== 'loading' && scenario !== 'error' && (
            <Banner tone="warn" title={tx('Your plan ends on {{date}}', { date: longDay(data.account.renewsOn) })}
              action={<Quiet onClick={() => go('billing')}>{tx("Resume plan")}</Quiet>}>
              {tx("Projects become read-only after that; certificates stay verifiable.")}
            </Banner>
          )}
          {offerTour && (
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 rounded-[10px] border border-[var(--border)] px-4 py-2.5" data-tour-offer>
              <p className="flex-1 min-w-0 text-[12.5px] text-[var(--text-dim)]"><span className="text-[var(--text)] font-medium">{tx("New here?")}</span> {tx('A 1-minute tour: {{title}}. {{summary}}', { title: tx(offerTour.title), summary: tx(offerTour.summary) })}</p>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => { markSeen(offerTour.id); setSeen(seenTours()) }} className="h-[var(--tap,38px)] sm:h-[32px] min-w-[var(--tap,auto)] sm:min-w-[auto] px-2 text-[13px] text-[var(--text-faint)] hover:text-[var(--text)]">{tx("Not now")}</button>
                <Quiet onClick={() => setTour(offerTour)}>{tx("Show me")}</Quiet>
              </div>
            </div>
          )}
          <KeptNotices />
          {body}
          {rounds && <Suspense fallback={<RoundComing />}><RoundShell /></Suspense>}
        </main>
      </div>

      {/* Phone tab bar: thumb reach, safe-area aware. */}
      <nav aria-label={tx("Workspace")} className="md:hidden fixed bottom-0 inset-x-0 z-20 border-t border-[var(--border)] bg-[var(--bg)] pb-[env(safe-area-inset-bottom)]">
        <div className="flex h-[60px]">
          {tabs.map((s) => <NavLink key={s.id} s={s} active={section === s.id} locked={!canUse(plan, s)} go={go} variant="tab" />)}
          <button onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen} aria-haspopup="menu"
            className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[12px] ${moreActive || moreOpen ? 'text-[var(--text)] font-medium' : 'text-[var(--text-dim)]'}`}>
            <MoreHorizontal aria-hidden size={20} />{tx("More")}
          </button>
        </div>
      </nav>
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-10 bg-[var(--overlay)]" onClick={() => setMoreOpen(false)}>
          <div role="menu" onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] max-h-[calc(100dvh-120px)] overflow-y-auto overscroll-contain rounded-t-[14px] border-t border-[var(--border)] bg-[var(--surface)] py-2 md:inset-x-auto md:left-[100px] md:top-[60px] md:bottom-auto md:w-[300px] md:rounded-[12px] md:border">
            {(rounds ? [...more.filter((s) => !samples.has(s.id)), ...more.filter((s) => samples.has(s.id))] : more).map((s, i, l) => (
              <div key={s.id} className={i > 0 && (s.group === 'account') !== (l[i - 1].group === 'account') ? 'border-t border-[var(--border)] mt-1 pt-1' : ''}>
                {rounds && samples.has(s.id) && !samples.has(l[i - 1]?.id) && <p aria-hidden className="px-4 pt-2 pb-1 text-[12px] text-[var(--text-faint)]">{r('Not ready yet, with sample data')}</p>}
                <NavLink s={s} active={section === s.id} locked={!canUse(plan, s)} go={go} variant="menu" />
              </div>
            ))}
            <div className="border-t border-[var(--border)] mt-1 pt-1">
              <button onClick={() => { setMoreOpen(false); setContact({ kind: 'bug' }) }} className="w-full text-left h-[44px] px-4 text-[14px] text-[var(--text-faint)]">{tx("Report a problem")}</button>
            </div>
          </div>
        </div>
      )}

      {jobOpen && <CloudJobDialog balance={data.account.credits.balance} onClose={() => setJobOpen(false)} onTopUp={() => { setJobOpen(false); setCheckout(TOP_UP) }} />}
      <DemoGuide />
      {tour && <GuidedTour key={tour.id} title={tour.title} steps={tour.steps} onClose={() => { markSeen(tour.id); setSeen(seenTours()); setTour(null) }} />}
      {contact && <ContactDialog kind={contact.kind} refId={contact.ref} section={section} onClose={() => setContact(null)} />}
      {/* A pretended payment, with its receipt, would be believed next to their own projects. */}
      {checkout && local && !isBillingEnabled() && <Dialog title={r('Paying is not open yet')} onClose={() => setCheckout(null)} footer={<><Quiet onClick={() => setCheckout(null)}>{tx('Close')}</Quiet><Primary onClick={() => { setCheckout(null); setContact({ kind: 'billing' }) }}>{r('Tell me when it opens')}</Primary></>}><p className="text-[14px] leading-relaxed">{r('Nothing is charged here. You can go on using your projects as until now. If you want the plan, write to us and we tell you when it can be bought.')}</p></Dialog>}
      {checkout && !(local && !isBillingEnabled()) && <CheckoutDialog item={checkout} provider={provider} onClose={() => setCheckout(null)}
        onPaid={(it) => { if (it.kind === 'plan') markPlanWelcome(it.plan) }}
        onStart={() => { setCheckout(null); go('overview') }} />}
    </div>
    </RoundContext.Provider>
    </AccessContext.Provider>
  )
}
