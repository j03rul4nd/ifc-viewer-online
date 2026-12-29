import { ChevronRight } from 'lucide-react'
import NextSteps, { type Attention } from '../NextSteps'
import { useScenes } from '../studio/useScenes'
import { loadPages } from '../../../lib/client-pages/config'
import { PAID_FEATURES, PLANS, type PaidFeatureId } from '../../../lib/pricing/catalog'
import { creditsLeftRatio, SAMPLE_TODAY, type WorkspaceData } from '../sample-data'
import type { SectionProps } from '../registry'
import { Panel, Head, SectionLabel, Primary, Quiet, Skeleton, Banner } from '../ui'
import { valueSoFar, daysSinceActivity, runsLeft, readPlanWelcome, clearPlanWelcome, DORMANT_AFTER_DAYS } from '../retention'
import { ProjectList } from './Projects'
import { useTx, rich, wsLocale, type Tx } from '../i18n'
import { useAccess, type PersonaId } from '../roles'
import DeliveryStatus from './DeliveryStatus'
import RealActivity from './RealActivity'
import type { SectionId } from '../registry'
import { Suspense, useEffect, useState } from 'react'
import { page } from '../page'
import { useRoundOn } from './round/on'
import { useR } from './round/strings'
import { readDemo } from '../demo/flow'
import { setupProgress, SETUP_EVENTS, type SetupProgress } from '../../../lib/workspace/setup-progress'

const TodayPage = page(() => import('./round/TodayPage'))

export const featureName = (id: PaidFeatureId, tx: Tx = (s) => s) => tx(PAID_FEATURES.find((f) => f.id === id)?.title ?? id)

/** What only the account knows (credits, failed jobs). Files, scenes and tasks speak through NextSteps. */
export function attentionItems(data: WorkspaceData, actions: SectionProps['actions'], tx: Tx): Attention[] {
  const items: Attention[] = []
  const c = data.account.credits
  if (c.balance === 0) items.push({ tone: 'danger', title: tx('You are out of credits'), detail: tx('Cloud jobs are paused until your plan renews or you top up. Browser tools keep working.'), action: tx('Top up'), run: actions.topUp })
  else if (creditsLeftRatio(c) <= 0.2) items.push({ tone: 'warn', title: tx('{{n}} credits left this period', { n: c.balance }), detail: tx('Enough for about {{n}} more jobs like the ones you usually run.', { n: runsLeft(data) ?? Math.floor(c.balance / 30) }), action: tx('Top up'), run: actions.topUp })
  for (const j of data.jobs.filter((j) => j.status === 'failed')) {
    items.push({ tone: 'info', title: tx('{{job}} failed on {{file}}', { job: featureName(j.feature, tx), file: j.file }), detail: j.refunded ? tx('{{n}} credits were returned.', { n: j.credits }) : tx(j.result ?? ''), action: tx('See job'), run: () => actions.go('jobs') })
  }
  return items
}

/** What each paid plan unlocks, in the words of the pricing page. */
function unlocked(plan: 'pro' | 'team'): string[] {
  return PLANS.find((p) => p.id === plan)?.features ?? []
}

/**
 * Shown once after a purchase: the plan is active, what it unlocked, and the
 * single next step. Hiding it leaves the setup checklist in place.
 */
function PlanWelcome({ data, actions, onDismiss, round }: SectionProps & { onDismiss: () => void; round?: boolean }) {
  const tx = useTx(), r = useR()
  const plan = data.account.plan
  const name = plan === 'team' ? 'Project' : 'Pro'
  return (
    <section aria-labelledby="plan-welcome" className="mb-6" data-tour="welcome">
      <Panel className="p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <h2 id="plan-welcome" className="text-[15px] font-semibold"><span style={{ color: 'var(--ok)' }} aria-hidden>✓</span> {tx('{{plan}} is active', { plan: name })}</h2>
            <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{tx('{{n}} credits are in your balance. This is what you have now:', { n: data.account.credits.balance })}</p>
          </div>
          <Quiet onClick={onDismiss} className="shrink-0">{tx('Hide')}</Quiet>
        </div>
        <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 text-[12.5px]">
          {unlocked(plan).map((f) => <li key={f} className="flex gap-2 min-w-0"><span aria-hidden className="text-[var(--text-faint)]">·</span><span className="[overflow-wrap:anywhere]">{tx(f)}</span></li>)}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          {round ? <Primary onClick={() => actions.go('projects')}>{r('Go to the projects')}</Primary> : data.projects.length === 0
            ? <Primary onClick={() => actions.go('files')}>{tx('Add files')}</Primary>
            : plan === 'team'
              ? <Primary onClick={() => actions.go('team')}>{tx('Invite your team')}</Primary>
              : <Primary onClick={actions.newJob}>{tx('Run a cloud job')}</Primary>}
          {!round && <span className="text-[12px] text-[var(--text-faint)]">{tx('About two minutes to your first result.')}</span>}
        </div>
      </Panel>
    </section>
  )
}

/** First-run steps, in the order that gets a new subscriber to their first proof of value. */
/** Open a sub-page of a section (Settings → Brand) the way the tours do. */
function openSub(path: string): void {
  history.pushState(null, '', path)
  dispatchEvent(new PopStateEvent('popstate'))
}

function useSetupProgress(): SetupProgress {
  const [p, setP] = useState(() => setupProgress())
  useEffect(() => {
    const on = () => setP(setupProgress())
    SETUP_EVENTS.forEach((e) => window.addEventListener(e, on))
    return () => SETUP_EVENTS.forEach((e) => window.removeEventListener(e, on))
  }, [])
  return p
}

/** quiet: the main action of the page is another one. */
export function SetupChecklist({ actions, plan, quiet = false }: Pick<SectionProps, 'actions'> & { plan: WorkspaceData['account']['plan']; quiet?: boolean }) {
  const tx = useTx()
  const p = useSetupProgress()
  const { scenes } = useScenes(false)
  type Step = { title: string; body: string; done: boolean; action: string; run: () => void }
  const steps: Step[] = [
    { title: tx("Bring your project files"), body: tx("Drop models, drawings, Excel lists or a whole ZIP. Folders, pins and assignments come with it."), done: p.files, action: tx("Add files"), run: () => actions.go('files') },
    { title: tx("Open one in 3D and save a view"), body: tx("A scene keeps the model as you framed it, ready to present."), done: scenes.some((x) => (x.views?.length ?? 0) > 0), action: tx("Open scenes"), run: () => actions.go('scenes') },
    { title: tx("Show it to your client"), body: tx("One link with your logo. They need no account and nothing to install."), done: loadPages().length > 0, action: tx("Make a page"), run: () => actions.go('pages') },
  ]
  const later: Step[] = [
    { title: tx("Start a client workflow"), body: tx("From a typical job, or from your client’s IDS, EIR or Excel list. The next step is always one click away."), done: p.workflow, action: tx("Open workflows"), run: () => actions.go('workflows') },
    { title: tx("Load the tender requirements"), body: tx("Import the clauses from PDF, Excel or IDS and see what is met, what is not and what is overdue."), done: p.register, action: tx("Open the register"), run: () => { window.location.href = '/delivery/' } },
    ...(plan === 'team' ? [{ title: tx("Put your brand on reports"), body: tx("Logo, colour and footer on reports, certificates and shared viewer links."), done: p.brand, action: tx("Set your brand"), run: () => openSub('/workspace/settings/brand') }] : []),
  ].filter((x) => !x.done)
  const done = steps.filter((x) => x.done).length
  const firstOpen = steps.findIndex((x) => !x.done)
  return (
    <section aria-labelledby="setup" data-tour="setup" className="mb-6">
      <div className="flex items-baseline justify-between mb-2">
        <SectionLabel id="setup">{tx("Get set up")}</SectionLabel>
        <span className="text-[12px] tabular-nums text-[var(--text-faint)]">{tx('{{done}} of {{total}}', { done, total: steps.length })}</span>
      </div>
      <div className="mb-2 h-1 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-label={tx("Get set up")} aria-valuenow={done} aria-valuemin={0} aria-valuemax={steps.length}>
        <div className="h-full rounded-full" style={{ width: `${(done / steps.length) * 100}%`, background: 'var(--ok)' }} />
      </div>
      <ol className="rounded-[10px] border border-[var(--border)] divide-y divide-[var(--border)] bg-[var(--surface)]">
        {steps.map((st, i) => (
          <li key={st.title} className="flex flex-wrap items-start gap-3 px-4 py-3.5">
            <span aria-hidden className={`mt-0.5 w-5 h-5 shrink-0 grid place-items-center rounded-full text-[12px] ${st.done ? 'text-[var(--bg)]' : 'border border-[var(--border)] text-[var(--text-faint)]'}`} style={st.done ? { background: 'var(--ok)' } : undefined}>{st.done ? '✓' : i + 1}</span>
            <div className="flex-1 min-w-0 basis-[200px]">
              <p className={`text-[14px] font-medium ${st.done ? 'text-[var(--text-dim)] line-through' : ''}`}>{st.title}</p>
              <p className="mt-0.5 text-[13px] text-[var(--text-dim)] max-w-[68ch]">{st.body}</p>
            </div>
            {!st.done && (i === firstOpen && !quiet ? <Primary onClick={st.run} className="shrink-0">{st.action}</Primary> : <Quiet onClick={st.run} className="shrink-0">{st.action}</Quiet>)}
          </li>
        ))}
      </ol>
      {later.length > 0 && (
        <details className="mt-4 group">
          <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[var(--tap,32px)] sm:min-h-[32px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)]"><ChevronRight aria-hidden size={14} className="transition-transform group-open:rotate-90" />{tx('When you need it')}</summary>
          <ul className="mt-1 divide-y divide-[var(--border)]">
            {later.map((st) => (
              <li key={st.title} className="flex flex-wrap items-center gap-3 py-3">
                <div className="flex-1 min-w-0 basis-[200px]"><p className="text-[14px] font-medium">{st.title}</p><p className="mt-0.5 text-[13px] text-[var(--text-dim)] max-w-[68ch]">{st.body}</p></div>
                <Quiet onClick={st.run} className="shrink-0">{st.action}</Quiet>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-3 text-[13px] text-[var(--text-dim)]">{rich(tx('Stuck? <0>Ask us</0> — a person answers within one working day.'), [(c) => <button className="text-[var(--accent-text)] hover:underline" onClick={() => actions.contact('question')}>{c}</button>])}</p>
    </section>
  )
}

/** What the workspace has done so far, from its own records. */
function ValueStrip({ data, actions }: SectionProps) {
  const tx = useTx()
  const v = valueSoFar(data)
  const fmt = (n: number) => new Intl.NumberFormat(wsLocale(), { maximumFractionDigits: 1 }).format(n)
  const cells = [
    { label: tx('Versions checked'), value: fmt(v.checks) },
    { label: tx('Issues fixed'), value: fmt(v.issuesFixed) },
    { label: tx('Certificates issued'), value: fmt(v.certificates) },
    { label: tx('Review hours saved (estimate)'), value: fmt(v.hoursSaved) },
  ]
  return (
    <section aria-labelledby="value-so-far" className="mb-6" data-tour="value-so-far">
      <div className="flex items-baseline justify-between mb-2">
        <SectionLabel id="value-so-far">{tx('So far')}</SectionLabel>
        <button className="text-[12px] text-[var(--accent-text)] hover:underline" onClick={() => actions.go('value')}>{tx('How we count')}</button>
      </div>
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px rounded-[10px] border border-[var(--border)] bg-[var(--border)] overflow-hidden">
        {cells.map((c) => (
          <div key={c.label} className="px-4 py-3 min-w-0 bg-[var(--surface)]">
            <dt className="text-[11.5px] text-[var(--text-dim)]">{c.label}</dt>
            <dd className="mt-0.5 text-[18px] font-semibold tabular-nums">{c.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** After weeks without activity: the one step to pick up again. */
function WelcomeBack({ days, actions }: { days: number; actions: SectionProps['actions'] }) {
  const tx = useTx()
  return (
    <Banner tone="info" title={tx('Welcome back — {{n}} days since your last check', { n: days })}
      action={<Primary onClick={actions.newJob}>{tx('Check a new version')}</Primary>}>
      {tx('Your projects, scores and credits are where you left them. Add the latest version and it is compared with the last one.')}
    </Banner>
  )
}

function RecentActivity({ data }: { data: WorkspaceData }) {
  const tx = useTx()
  if (data.activity.length === 0) return null
  return (
    <details className="mt-8 group" data-tour="activity">
      <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[32px] text-[14px] text-[var(--text-dim)] hover:text-[var(--text)]"><ChevronRight aria-hidden size={14} className="transition-transform group-open:rotate-90" />{tx("Recent activity")}</summary>
      <Panel className="mt-2">
        <ol className="divide-y divide-[var(--border)] text-[13px]">
          {data.activity.slice(0, 5).map((e, i) => (
            <li key={i} className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-3 px-4 py-2.5">
              <span className="text-[13px] text-[var(--text-faint)] tabular-nums sm:w-[130px] shrink-0">{e.at}</span>
              <span className="min-w-0 text-[var(--text-dim)]">{rich(tx(`${e.who} ${e.what} <0>{{target}}</0>`, { target: e.target }), [(c) => <span className="font-medium text-[var(--text)] break-words">{c}</span>])}</span>
            </li>
          ))}
        </ol>
      </Panel>
    </details>
  )
}

/** The guided demo is running: only then do the samples show with the round on. */
export const inDemo = (): boolean => typeof location !== 'undefined' && readDemo(location.search, typeof sessionStorage !== 'undefined' ? sessionStorage : null) !== null

export function RunningJobs({ data }: { data: WorkspaceData }) {
  const tx = useTx(), running = data.jobs.filter((j) => j.status === 'running')
  if (!running.length) return null
  return (
    <section aria-labelledby="running" className="mt-8" data-tour="running">
      <SectionLabel id="running">{tx("Running")}</SectionLabel>
      <Panel className="divide-y divide-[var(--border)]">
        {running.map((j) => (
          <div key={j.id} className="px-4 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
              <p className="text-[14px] font-medium">{featureName(j.feature, tx)}</p>
              {j.progress && <p className="text-[13px] tabular-nums text-[var(--text-dim)]">{j.progress.step} · {j.progress.pct}%</p>}
            </div>
            <p className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{j.file}</p>
            {j.progress && (
              <div className="mt-2 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-label={`${featureName(j.feature, tx)} progress`} aria-valuenow={j.progress.pct} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full bg-[var(--text-dim)]" style={{ width: `${j.progress.pct}%` }} />
              </div>
            )}
          </div>
        ))}
      </Panel>
    </section>
  )
}

export default function Overview({ data, actions }: SectionProps) {
  const tx = useTx()
  const { can } = useAccess(), today = useRoundOn()
  const [welcome, setWelcome] = useState(() => readPlanWelcome() !== null)
  const dismissWelcome = () => { clearPlanWelcome(); setWelcome(false) }
  // The guided demo tells its story with the sample account.
  if (today && !inDemo()) return <>{welcome && <PlanWelcome data={data} actions={actions} onDismiss={dismissWelcome} round />}<Suspense fallback={<Skeleton rows={4} />}><TodayPage data={data} actions={actions} /></Suspense></>
  const plan = data.account.plan === 'team' ? 'Project' : 'Pro'
  if (data.projects.length === 0 && data.jobs.length === 0) {
    return (
      <>
        <Head title={today ? tx("Today") : tx("Your workspace")} sub={[data.account.org, tx(plan)].filter(Boolean).join(' · ')} />
        {/* Tasks and lists come before any file: what is due shows from the first day. */}
        <NextSteps data={data} actions={actions} quiet />
        <SetupChecklist actions={actions} plan={data.account.plan} />
      </>
    )
  }

  const items = attentionItems(data, actions, tx)
  // Sample data is frozen in time; real workspaces count from today.
  const quiet = daysSinceActivity(data, data.own ? new Date().toISOString().slice(0, 10) : SAMPLE_TODAY)
  return (
    <>
      <Head title={today ? tx("Today") : tx("Overview")} sub={[data.account.org, tx(plan)].filter(Boolean).join(' · ')} action={can('version.upload') ? <>
        <Quiet onClick={actions.newJob}>{tx("Run a cloud job")}</Quiet>
        <Primary onClick={() => actions.go('files')}>{tx("Add files")}</Primary>
      </> : undefined} />

      {quiet !== null && quiet >= DORMANT_AFTER_DAYS && <WelcomeBack days={quiet} actions={actions} />}
      {welcome && <PlanWelcome data={data} actions={actions} onDismiss={dismissWelcome} />}
      <NextSteps data={data} actions={actions} account={items} />
      <ValueStrip data={data} actions={actions} />

      <DeliveryStatus />

      <div data-tour="projects">
        <SectionLabel>{tx("Projects")}</SectionLabel>
        <ProjectList projects={data.projects} onOpen={actions.openProject} />
      </div>

      <RunningJobs data={data} />
      {data.own ? <RealActivity /> : <RecentActivity data={data} />}
    </>
  )
}
