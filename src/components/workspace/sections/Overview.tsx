import { PAID_FEATURES, type PaidFeatureId } from '../../../lib/pricing/catalog'
import { creditsLeftRatio, type WorkspaceData } from '../sample-data'
import type { SectionProps } from '../registry'
import { Panel, Head, SectionLabel, Primary, Quiet, type Tone } from '../ui'
import CreditBar from '../CreditBar'
import { ProjectList } from './Projects'
import { useTx, rich, type Tx } from '../i18n'
import { useAccess, type PersonaId } from '../roles'
import GainPanel from '../GainPanel'
import TrustStrip from '../TrustStrip'
import DeliveryStatus from './DeliveryStatus'
import MyChecklist from './MyChecklist'
import type { SectionId } from '../registry'
import { useEffect, useState } from 'react'
import { setupProgress, SETUP_EVENTS, type SetupProgress } from '../../../lib/workspace/setup-progress'

/** The first thing each person came for. Sample counts, one line each, each with its way forward. */
function Today({ go }: { go: (s: SectionId) => void }) {
  const tx = useTx()
  const { persona } = useAccess()
  const TODAY: Record<PersonaId, { title: string; detail: string; to: SectionId; action: string }[]> = {
    owner: [{ title: tx('The tool returned ×{{n}} what it cost this quarter', { n: '4,1' }), detail: tx('On measured counts and your own assumptions.'), to: 'value', action: tx('See the report') }],
    coordinator: [
      { title: tx('{{n}} supplier deliveries were stopped without you', { n: 3 }), detail: tx('They went back with their report. Nothing for you to do unless they dispute it.'), to: 'reception', action: tx('See deliveries') },
      { title: tx('{{n}} models got worse this week', { n: 2 }), detail: tx('Issues are open and assigned to their leads.'), to: 'issues', action: tx('See issues') },
    ],
    modeller: [{ title: tx('{{n}} issues are yours, {{late}} due tomorrow', { n: 4, late: 1 }), detail: tx('Each one opens at the element, with the rule that failed.'), to: 'issues', action: tx('Fix them') }],
    reviewer: [{ title: tx('{{n}} versions wait for your approval', { n: 2 }), detail: tx('They already passed the house standard.'), to: 'projects', action: tx('Review') }],
    management: [
      { title: tx('The tool returned ×{{n}} what it cost this quarter', { n: '4,1' }), detail: tx('On measured counts and your own assumptions.'), to: 'value', action: tx('See the report') },
    ],
    subcontractor: [{ title: tx('{{n}} comments on your last delivery', { n: 2 }), detail: tx('You only see the project you were invited to.'), to: 'projects', action: tx('Open it') }],
  }
  return (
    <section aria-labelledby="today" className="mb-6">
      <SectionLabel id="today">{tx('For you today')}</SectionLabel>
      <div className="flex flex-col gap-2">
        {TODAY[persona].map((t) => (
          <Panel key={t.title} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
            <div className="flex-1 min-w-0"><p className="text-[13.5px] font-medium [overflow-wrap:anywhere]">{t.title}</p><p className="mt-0.5 text-[12.5px] text-[var(--text-dim)]">{t.detail}</p></div>
            <Quiet onClick={() => go(t.to)}>{t.action}</Quiet>
          </Panel>
        ))}
      </div>
    </section>
  )
}


export const featureName = (id: PaidFeatureId, tx: Tx = (s) => s) => tx(PAID_FEATURES.find((f) => f.id === id)?.title ?? id)

interface Attention { tone: Tone; title: string; detail: string; action: string; run: () => void }
const TONE_COLOR: Record<Tone, string> = { danger: 'var(--danger)', warn: 'var(--warn)', info: 'var(--text-dim)', ok: 'var(--ok)' }

export function attentionItems(data: WorkspaceData, actions: SectionProps['actions'], tx: Tx): Attention[] {
  const items: Attention[] = []
  const c = data.account.credits
  if (c.balance === 0) items.push({ tone: 'danger', title: tx('You are out of credits'), detail: tx('Cloud jobs are paused until your plan renews or you top up. Browser tools keep working.'), action: tx('Top up'), run: actions.topUp })
  else if (creditsLeftRatio(c) <= 0.2) items.push({ tone: 'warn', title: tx('{{n}} credits left this period', { n: c.balance }), detail: tx('Enough for about {{n}} auto-fix runs.', { n: Math.floor(c.balance / 30) }), action: tx('Top up'), run: actions.topUp })
  for (const p of data.projects) {
    const v = p.versions
    if (v.length >= 2 && v[v.length - 1].score < v[v.length - 2].score) {
      const last = v[v.length - 1], prev = v[v.length - 2]
      items.push({ tone: 'warn', title: tx('{{project}}: {{last}} scored lower than {{prev}}', { project: p.name, last: last.label, prev: prev.label }), detail: tx('{{a}} vs {{b}} · {{n}} new issues', { a: last.score, b: prev.score, n: last.newIssues }), action: tx('Compare versions'), run: () => actions.go('projects') })
    }
  }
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

function SetupChecklist({ actions, plan }: Pick<SectionProps, 'actions'> & { plan: WorkspaceData['account']['plan'] }) {
  const tx = useTx()
  const p = useSetupProgress()
  const steps: { title: string; body: string; done: boolean; action: string; run: () => void }[] = [
    { title: tx("Your plan is active"), body: tx("200 credits are in your balance."), done: true, action: '', run: () => {} },
    { title: tx("Bring your project files"), body: tx("Drop models, drawings, Excel lists or a whole ZIP. Folders, pins and assignments come with it."), done: p.files, action: tx("Open Files"), run: () => actions.go('files') },
    { title: tx("Start a client workflow"), body: tx("From a typical job, or from your client’s IDS, EIR or Excel list. The next step is always one click away."), done: p.workflow, action: tx("Open workflows"), run: () => actions.go('workflows') },
    { title: tx("Load the tender requirements"), body: tx("Import the clauses from PDF, Excel or IDS and see what is met, what is not and what is overdue."), done: p.register, action: tx("Open the register"), run: () => { window.location.href = '/delivery/' } },
    { title: tx("Create your first project"), body: tx("One project per model you deliver. Every version you add is compared with the last."), done: false, action: tx("Create project"), run: () => actions.go('projects') },
    { title: tx("Run your first cloud job"), body: tx("Auto-fix gives you a clean IFC back; the cost is shown before it runs."), done: false, action: tx("Run a job"), run: actions.newJob },
    ...(plan === 'team' ? [{ title: tx("Put your brand on reports"), body: tx("Logo, colour and footer on reports, certificates and shared viewer links."), done: p.brand, action: tx("Set your brand"), run: () => openSub('/workspace/settings/brand') }] : []),
  ]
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
          <li key={st.title} className="flex items-start gap-3 px-4 py-3.5">
            <span aria-hidden className={`mt-0.5 w-5 h-5 shrink-0 grid place-items-center rounded-full text-[11px] ${st.done ? 'text-white' : 'border border-[var(--border)] text-[var(--text-faint)]'}`} style={st.done ? { background: 'var(--ok)' } : undefined}>{st.done ? '✓' : i + 1}</span>
            <div className="flex-1 min-w-0">
              <p className={`text-[13.5px] font-medium ${st.done ? 'text-[var(--text-dim)] line-through' : ''}`}>{st.title}</p>
              <p className="text-[12px] text-[var(--text-dim)]">{st.body}</p>
            </div>
            {!st.done && (i === firstOpen ? <Primary onClick={st.run} className="shrink-0">{st.action}</Primary> : <Quiet onClick={st.run} className="shrink-0 hidden sm:inline-flex">{st.action}</Quiet>)}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[12px] text-[var(--text-dim)]">{rich(tx('Stuck? <0>Ask us</0> — a person answers within one working day.'), [(c) => <button className="text-[var(--accent)] hover:underline" onClick={() => actions.contact('question')}>{c}</button>])}</p>
    </section>
  )
}

function UsageThisPeriod({ data }: { data: WorkspaceData }) {
  const tx = useTx()
  // Net of refunds: a job that failed on our side cost nothing.
  const byFeature = new Map<string, number>()
  for (const e of data.ledger.filter((x) => x.kind === 'usage' || x.kind === 'refund')) {
    const k = e.description.split(/ · | failed/)[0]
    byFeature.set(k, (byFeature.get(k) ?? 0) - e.credits)
  }
  const rows = [...byFeature.entries()].filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1])
  const max = Math.max(1, ...rows.map((r) => r[1]))
  return (
    <Panel className="p-4 sm:p-5">
      <p className="text-[12px] text-[var(--text-dim)]">{tx("Credits used, by tool · refunds deducted")}</p>
      {rows.length === 0 ? <p className="mt-2 text-[13px] text-[var(--text-dim)]">{tx("Nothing yet.")}</p> : (
        <ul className="mt-3 space-y-2">
          {rows.map(([k, v]) => (
            <li key={k} className="text-[12.5px]">
              <div className="flex justify-between gap-2"><span className="min-w-0 [overflow-wrap:anywhere]">{tx(k)}</span><span className="tabular-nums text-[var(--text-dim)]">{v}</span></div>
              <div className="mt-1 h-1 rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-[var(--text-dim)]" style={{ width: `${(v / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function RecentActivity({ data }: { data: WorkspaceData }) {
  const tx = useTx()
  if (data.activity.length === 0) return null
  return (
    <section className="mt-6" data-tour="activity">
      <SectionLabel>{tx("Recent activity")}</SectionLabel>
      <Panel>
        <ol className="divide-y divide-[var(--border)] text-[13px]">
          {data.activity.map((e, i) => (
            <li key={i} className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-3 px-4 py-2.5">
              <span className="text-[11.5px] text-[var(--text-faint)] tabular-nums sm:w-[120px] shrink-0">{e.at}</span>
              <span className="min-w-0 text-[var(--text-dim)]">{rich(tx(`${e.who} ${e.what} <0>{{target}}</0>`, { target: e.target }), [(c) => <span className="font-medium text-[var(--text)] break-words">{c}</span>])}</span>
            </li>
          ))}
        </ol>
      </Panel>
    </section>
  )
}

export default function Overview({ data, actions }: SectionProps) {
  const tx = useTx()
  const { can } = useAccess()
  const plan = data.account.plan === 'team' ? 'Project' : 'Pro'
  if (data.projects.length === 0 && data.jobs.length === 0) {
    return (
      <>
        <Head title={tx("Your workspace")} sub={`${data.account.org} · ${plan}`} />
        <GainPanel plan={data.account.plan} />
        <DeliveryStatus />
        <Panel className="p-4 sm:p-5 mb-6"><CreditBar data={data} onTopUp={actions.topUp} /></Panel>
        <SetupChecklist actions={actions} plan={data.account.plan} />
        <TrustStrip />
      </>
    )
  }

  const items = attentionItems(data, actions, tx)
  const running = data.jobs.filter((j) => j.status === 'running')
  return (
    <>
      <Head title={tx("Overview")} sub={`${data.account.org} · ${plan}`} action={can('version.upload') ? <Primary onClick={actions.newJob}>{tx("Run a cloud job")}</Primary> : undefined} />

      <GainPanel plan={data.account.plan} />

      <DeliveryStatus />

      <MyChecklist />

      {data.account.plan === 'team' && <Today go={actions.go} />}

      <section aria-labelledby="attn" className="mb-6" data-tour="attention">
        <SectionLabel id="attn">{tx("Needs your attention")}</SectionLabel>
        {items.length === 0 ? (
          <p className="text-[13px] text-[var(--text-dim)]">{tx("Nothing — every project held or improved its score.")}</p>
        ) : (
          <ul className="rounded-[10px] border border-[var(--border)] divide-y divide-[var(--border)]">
            {items.map((it, i) => (
              <li key={i} className="flex items-start sm:items-center gap-3 px-4 py-3">
                <span aria-hidden className="w-1 self-stretch rounded-full shrink-0" style={{ background: TONE_COLOR[it.tone] }} />
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] font-medium">{it.title}</p>
                  <p className="text-[12px] text-[var(--text-dim)]">{it.detail}</p>
                  <Quiet onClick={it.run} className="mt-2 sm:hidden">{it.action}</Quiet>
                </div>
                <Quiet onClick={it.run} className="hidden sm:inline-flex shrink-0">{it.action}</Quiet>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr] mb-6">
        <Panel tour="credits" className="p-4 sm:p-5"><CreditBar data={data} onTopUp={actions.topUp} /></Panel>
        <Panel tour="running" className="p-4 sm:p-5">
          <p className="text-[12px] text-[var(--text-dim)]">{tx("Running")}</p>
          {running.length === 0 ? <p className="mt-2 text-[13px] text-[var(--text-dim)]">{tx("No jobs running.")}</p> : running.map((j) => (
            <div key={j.id} className="mt-2">
              <p className="text-[13.5px] font-medium">{featureName(j.feature, tx)}</p>
              <p className="text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{j.file}</p>
              {j.progress && (
                <>
                  <div className="mt-2 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-label={`${featureName(j.feature, tx)} progress`} aria-valuenow={j.progress.pct} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-full bg-[var(--text-dim)]" style={{ width: `${j.progress.pct}%` }} />
                  </div>
                  <p className="mt-1 text-[11.5px] text-[var(--text-faint)]">{j.progress.step} · {j.progress.pct}%</p>
                </>
              )}
            </div>
          ))}
        </Panel>
      </div>

      <div className="grid gap-6 lg:gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="min-w-0" data-tour="projects">
          <SectionLabel>{tx("Projects")}</SectionLabel>
          <ProjectList projects={data.projects} onOpen={actions.openProject} />
        </div>
        <div className="min-w-0" data-tour="usage">
          <SectionLabel>{tx("This period")}</SectionLabel>
          <UsageThisPeriod data={data} />
        </div>
      </div>
      <RecentActivity data={data} />
      <TrustStrip />
    </>
  )
}
