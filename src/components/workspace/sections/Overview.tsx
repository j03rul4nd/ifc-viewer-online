import { ChevronRight } from 'lucide-react'
import NextSteps, { type Attention } from '../NextSteps'
import { useScenes } from '../studio/useScenes'
import { loadPages } from '../../../lib/client-pages/config'
import { PAID_FEATURES, type PaidFeatureId } from '../../../lib/pricing/catalog'
import { creditsLeftRatio, type WorkspaceData } from '../sample-data'
import type { SectionProps } from '../registry'
import { Panel, Head, SectionLabel, Primary, Quiet, Skeleton } from '../ui'
import { ProjectList } from './Projects'
import { useTx, rich, type Tx } from '../i18n'
import { useAccess, type PersonaId } from '../roles'
import DeliveryStatus from './DeliveryStatus'
import RealActivity from './RealActivity'
import type { SectionId } from '../registry'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useRoundOn } from './round/on'
import { readDemo } from '../demo/flow'
import { setupProgress, SETUP_EVENTS, type SetupProgress } from '../../../lib/workspace/setup-progress'

const TodayPage = lazy(() => import('./round/TodayPage'))

export const featureName = (id: PaidFeatureId, tx: Tx = (s) => s) => tx(PAID_FEATURES.find((f) => f.id === id)?.title ?? id)

/** What only the account knows (credits, failed jobs). Files, scenes and tasks speak through NextSteps. */
export function attentionItems(data: WorkspaceData, actions: SectionProps['actions'], tx: Tx): Attention[] {
  const items: Attention[] = []
  const c = data.account.credits
  if (c.balance === 0) items.push({ tone: 'danger', title: tx('You are out of credits'), detail: tx('Cloud jobs are paused until your plan renews or you top up. Browser tools keep working.'), action: tx('Top up'), run: actions.topUp })
  else if (creditsLeftRatio(c) <= 0.2) items.push({ tone: 'warn', title: tx('{{n}} credits left this period', { n: c.balance }), detail: tx('Enough for about {{n}} auto-fix runs.', { n: Math.floor(c.balance / 30) }), action: tx('Top up'), run: actions.topUp })
  for (const j of data.jobs.filter((j) => j.status === 'failed')) {
    items.push({ tone: 'info', title: tx('{{job}} failed on {{file}}', { job: featureName(j.feature, tx), file: j.file }), detail: j.refunded ? tx('{{n}} credits were returned.', { n: j.credits }) : tx(j.result ?? ''), action: tx('See job'), run: () => actions.go('jobs') })
  }
  return items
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
    <section aria-labelledby="setup" data-tour="setup">
      <div className="flex items-baseline justify-between mb-2">
        <SectionLabel id="setup">{tx("Get set up")}</SectionLabel>
        <span className="text-[12px] tabular-nums text-[var(--text-faint)]">{tx('{{done}} of {{total}}', { done, total: steps.length })}</span>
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
  // The guided demo tells its story with the sample account.
  if (today && !inDemo()) return <Suspense fallback={<Skeleton rows={4} />}><TodayPage data={data} actions={actions} /></Suspense>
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
  return (
    <>
      <Head title={today ? tx("Today") : tx("Overview")} sub={[data.account.org, tx(plan)].filter(Boolean).join(' · ')} action={can('version.upload') ? <>
        <Quiet onClick={actions.newJob}>{tx("Run a cloud job")}</Quiet>
        <Primary onClick={() => actions.go('files')}>{tx("Add files")}</Primary>
      </> : undefined} />

      <NextSteps data={data} actions={actions} account={items} />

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
