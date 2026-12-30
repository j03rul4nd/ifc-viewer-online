import { Suspense, useEffect, useMemo, useState } from 'react'
import { page } from '../page'
import type { SectionProps } from '../registry'
import { Banner, Field, Head, Panel, Quiet, SectionLabel, Skeleton, fmtInt, inputClass } from '../ui'
import { useTellSource } from '../Connected'
import { SoonBanner } from '../Soon'
import { useAccess, valueOf } from '../roles'
import { paidApi, type ApiValue } from '../../../lib/cloud/paid-client'
import { usePaidLive, usePaidQuery } from '../../../hooks/usePaidQuery'
import { useTx, wsLocale } from '../i18n'
import { planMonthlyEur } from '../gain'
import { activity, monthsOfCost } from '../../../lib/workspace/projects/model'
import { useOwnProjects } from '../../../lib/workspace/projects/store'
import { useJ } from './projects/strings'
import { useRoundOn } from './round/on'

const ValuePage = page(() => import('./round/ValuePage'))

const MONTHS = 3
const MEASURED = { runs: 96, runMinutes: 1860, rejected: 22, delivered: 61, blocked: 7, closed: 148, medianDays: 4.2 }
const monthsAgo = (n: number): string => { const d = new Date(); d.setMonth(d.getMonth() - n); return d.toISOString() }
const eur = (n: number): string => `${fmtInt(n)} €`

/** For whoever signs the renewal: what was measured, what was assumed, and what is left once it is paid for. */
export default function Value(props: SectionProps) {
  const on = useRoundOn(), live = usePaidLive()
  // No money with a company behind it either: how much an hour is worth there, nobody here knows.
  return on && (live || !!props.data.local) ? <Suspense fallback={<Skeleton rows={4} />}><ValuePage shared={live} /></Suspense> : <Estimate />
}

function Estimate() {
  const tx = useTx()
  const j = useJ()
  const { can } = useAccess()
  const edit = can('automations.manage')
  const q = usePaidQuery<ApiValue | null>(() => paidApi.value(MONTHS), null)
  const real = q.source === 'live' ? q.data : null
  useTellSource(q.source, q.error)
  // Not connected, but with projects of their own: count those, never the sample.
  const projects = useOwnProjects()
  const counted = useMemo(() => activity(projects, monthsAgo(MONTHS)), [projects])
  const own = q.source !== 'live' && q.source !== 'loading' && projects.some((p) => p.deliveries.length > 0) ? counted : null
  // Nobody pays for months before they started.
  const paid = own ? monthsOfCost(projects, MONTHS) : { months: MONTHS, since: null }
  const M = real ? { runs: real.measured.automation_runs, runMinutes: 0, rejected: real.measured.deliveries_stopped, delivered: real.deliveries, blocked: real.measured.publishes_blocked, closed: real.issues_closed, medianDays: real.median_days_to_close ?? 0 } : MEASURED
  const [hourly, setHourly] = useState(45)
  // Our list price, never a figure the buyer is asked to type in.
  const [cost, setCost] = useState(() => planMonthlyEur('team'))
  const [perRejected, setPerRejected] = useState(45)
  useEffect(() => { if (real) { setHourly(real.assumptions.hourly_eur); setCost(real.assumptions.monthly_cost_eur); setPerRejected(real.assumptions.rejected_minutes) } }, [real])
  // The server sums automation minutes; take them back out of its hours so the assumptions can move live.
  const runMinutes = real ? Math.round(real.hours_saved * 60 - real.measured.deliveries_stopped * real.assumptions.rejected_minutes) : own ? 0 : MEASURED.runMinutes
  const save = () => { void paidApi.saveValueSettings({ hourly_eur: hourly, monthly_cost_eur: cost, rejected_minutes: perRejected }).then((r) => { if (r.ok) q.reload() }) }
  const v = valueOf({ runMinutes, rejected: own ? own.stopped : M.rejected, rejectedMinutes: perRejected, hourlyEur: hourly, monthlyCostEur: cost, months: paid.months })
  const num = (set: (n: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(Number(e.target.value.replace(/\D/g, '')))
  const firstTime = M.delivered ? Math.round(((M.delivered - M.rejected) / M.delivered) * 100) : 0
  return (
    <>
      <Head title={tx('Value report')} sub={paid.since ? j('Since your first delivery, {{date}}. Months of plan counted: {{n}}. Hours and money use the assumptions below.', { date: new Date(paid.since).toLocaleDateString(wsLocale()), n: paid.months }) : tx('Last {{n}} months. Counts are measured; hours and money use the assumptions shown below.', { n: MONTHS })} action={<Quiet onClick={() => window.print()}>{tx('Print for the board')}</Quiet>} />
      {own
        ? <Banner tone="ok" title={j('Counted from your own projects')}>{j('Only deliveries checked on this device. A delivery counts as stopped when it does not meet the requirements you set in its project.')}</Banner>
        : <SoonBanner section="value" source={q.source} error={q.error} />}

      <div className="mt-6 grid gap-3 sm:grid-cols-3 mb-8">
        <Panel className="p-4 min-w-0">
          <p className="text-[12px] text-[var(--text-dim)]">{tx('Left after paying for it')}</p>
          <p className="mt-1 text-[26px] font-semibold tabular-nums tracking-[-0.02em]">{eur(v.net)}</p>
          <p className="mt-1 text-[12px] text-[var(--text-faint)]">{tx('{{saved}} of time, against {{cost}} of cost', { saved: eur(v.saved), cost: eur(v.cost) })}</p>
        </Panel>
        <Panel className="p-4 min-w-0">
          <p className="text-[12px] text-[var(--text-dim)]">{tx('Return on each euro')}</p>
          <p className="mt-1 text-[26px] font-semibold tabular-nums tracking-[-0.02em]">{v.multiple === null ? '—' : `×${new Intl.NumberFormat().format(v.multiple)}`}</p>
          <p className="mt-1 text-[12px] text-[var(--text-faint)]">{tx('Time only. Rework and penalties avoided are not counted.')}</p>
        </Panel>
        <Panel className="p-4 min-w-0">
          <p className="text-[12px] text-[var(--text-dim)]">{tx('Hours given back to the team')}</p>
          <p className="mt-1 text-[26px] font-semibold tabular-nums tracking-[-0.02em]">{fmtInt(Math.round(v.hours))}</p>
          <p className="mt-1 text-[12px] text-[var(--text-faint)]">{tx('About {{n}} working days', { n: v.hours < 80 ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(v.hours / 8) : fmtInt(Math.round(v.hours / 8)) })}</p>
        </Panel>
      </div>

      <SectionLabel>{tx('What was measured')}</SectionLabel>
      <Panel className="p-4 mb-8 min-w-0">
        <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 text-[13px]">
          {(own ? [
            [j('Deliveries checked'), fmtInt(own.checked)],
            [j('Projects with deliveries'), fmtInt(own.projects)],
            [tx('Bad deliveries stopped before reaching the team'), fmtInt(own.stopped)],
            [j('Deliveries that met the requirements'), fmtInt(own.met)],
            [j('Issues fixed between deliveries'), fmtInt(own.fixed)],
          ] : [
            [tx('Bad deliveries stopped before reaching the team'), fmtInt(M.rejected)],
            [tx('Deliveries accepted the first time'), `${firstTime} %`],
            [tx('Publications blocked by your standard'), fmtInt(M.blocked)],
            [tx('Automation firings'), fmtInt(M.runs)],
            [tx('Issues closed'), fmtInt(M.closed)],
            [tx('Median days to close an issue'), new Intl.NumberFormat().format(M.medianDays)],
          ]).map(([k, val]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 min-w-0"><dt className="text-[var(--text-dim)]">{k}</dt><dd className="font-medium tabular-nums whitespace-nowrap">{val}</dd></div>
          ))}
        </dl>
      </Panel>

      <SectionLabel>{tx('The assumptions')}</SectionLabel>
      <Panel className="p-4 mb-8 min-w-0">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={tx('Cost of an hour (€)')}><input disabled={!edit} className={`${inputClass} tabular-nums`} inputMode="numeric" value={hourly} onChange={num(setHourly)} /></Field>
          <Field label={tx('Minutes lost on a bad delivery')}><input disabled={!edit} className={`${inputClass} tabular-nums`} inputMode="numeric" value={perRejected} onChange={num(setPerRejected)} /></Field>
          <Field label={tx('What it costs a month (€)')} hint={tx('List price of your plan, billed yearly.')}><input readOnly disabled className={`${inputClass} tabular-nums`} value={cost} /></Field>
        </div>
        {real && edit && <div className="mt-3"><Quiet onClick={save}>{tx('Save')}</Quiet></div>}
        <p className="mt-3 text-[12px] leading-[1.5] text-[var(--text-faint)]">{tx('Set them with your own figures: the result is only as good as they are. The minutes per automation are set on each one.')}</p>
      </Panel>
    </>
  )
}
