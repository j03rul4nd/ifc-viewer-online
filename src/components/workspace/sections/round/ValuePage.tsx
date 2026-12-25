// "What have we got out of it this month?", for who pays. What was done here,
// counted; hours and money only with the person's own figures (docs: no savings
// are ever made up).

import { useEffect, useMemo, useState } from 'react'
import { decisionsOf, useDecisionsChanged } from '../../../../lib/workspace/decide/log'
import type { Decision } from '../../../../lib/workspace/decide/types'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { PLAN_DEFS } from '../../../../lib/plans/plans'
import { useOwnProjects } from '../../../../lib/workspace/projects/store'
import { roundIds } from '../../../../lib/workspace/round/store'
import { lastTaken } from '../../../../lib/workspace/round-send/copied'
import { anything, doneIn, type Done } from '../../../../lib/workspace/round-send/done'
import { useTx, wsLocale } from '../../i18n'
import { Field, Head, Quiet, Skeleton, inputClass } from '../../ui'
import { today } from '../MyChecklist'
import Nothing from './Nothing'
import { useReads } from './reads'
import { many, useR } from './strings'
import { settledLate } from './today'

const DAYS = [30, 90, 0] as const, tap = '!h-[44px] sm:!h-[34px]', MINE = 'ifc-ws-value-mine'
interface Mine { hours: string; rate: string }
const mineOf = (): Mine => { try { const v = JSON.parse(localStorage.getItem(MINE) ?? '{}') as Partial<Mine>; return { hours: String(v.hours ?? ''), rate: String(v.rate ?? '') } } catch { return { hours: '', rate: '' } } }
const numberOf = (s: string): number | null => { const n = Number(s.trim().replace(',', '.')); return s.trim() && Number.isFinite(n) && n >= 0 ? n : null }

export default function ValuePage() {
  const r = useR(), tx = useTx(), lang = wsLocale(), projects = useOwnProjects(), issues = useIssues(), changed = useDecisionsChanged()
  const [days, setDays] = useState<(typeof DAYS)[number]>(30), [kept, setKept] = useState<{ lines: Map<string, Decision[]>; compared: ReadonlySet<string> } | null>(null), [note, setNote] = useState(''), [mine, setMine] = useState(mineOf)
  const own = useMemo(() => projects.filter((p) => p.deliveries.length > 0), [projects]), ids = own.map((p) => p.id).join()
  useEffect(() => {
    let on = true
    void Promise.all([Promise.all(own.map(async (p) => [p.id, await decisionsOf(p.id).catch(() => [] as Decision[])] as const)), roundIds()]).then(([l, compared]) => { if (on) setKept({ lines: new Map(l), compared }) })
    return () => { on = false }
  }, [ids, changed]) // eslint-disable-line react-hooks/exhaustive-deps
  const reads = useReads(own)
  if (!kept || !issues) return <Skeleton rows={4} />
  const since = days ? new Date(Date.now() - days * 864e5).toISOString() : '', day = today(), settled = settledLate({ issues, projects: own, versions: reads.versions, copied: (p, who) => lastTaken(p.deliveries.map((d) => d.id), who), day })
  const list = own.map((p) => ({ p, d: doneIn({ project: p, issues, decisions: kept.lines.get(p.id) ?? [], compared: kept.compared, since, day, settled }) })).filter((x) => anything(x.d) || x.d.open > 0)
  const n = (said: string, k: number, vars?: Record<string, unknown>): string => many(said, k, lang, vars), num = (x: number): string => new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(x)
  const lines = (d: Done): string[] => [
    ...(d.versions ? [d.next ? n(r('{{n}} version arrived, {{c}} compared here/{{n}} versions arrived, {{c}} compared here'), d.versions, { c: d.compared }) : n(r('{{n}} first version arrived/{{n}} first versions arrived'), d.versions)] : []),
    ...(d.assigned + d.accepted ? [[...(d.assigned ? [n(r('{{n}} decision given to somebody/{{n}} decisions given to somebody'), d.assigned)] : []), ...(d.accepted ? [n(r('{{n}} accepted with its reason/{{n}} accepted with their reason'), d.accepted)] : [])].join(', ')] : []),
    ...(d.answers ? [`${n(r('{{n}} answer came back/{{n}} answers came back'), d.answers)}, ${n(r('from {{n}} person/from {{n}} people'), d.people)}`] : []),
    ...(d.closed ? [n(r('{{n}} issue closed/{{n}} issues closed'), d.closed) + (d.days !== null ? `, ${d.days < 1 ? r('half of them in less than a day') : n(r('half of them in {{d}} day or less/half of them in {{d}} days or less'), Math.max(1, Math.round(d.days * 10) / 10), { d: num(d.days) })}` : '')] : []),
    `${n(r('{{n}} still open/{{n}} still open'), d.open)}${d.late ? `, ${n(r('{{n}} overdue/{{n}} overdue'), d.late)}${d.settled ? ` (${n(r('{{n}} of them looks fixed or has an answer/{{n}} of them look fixed or have an answer'), d.settled)})` : ''}` : ''}`,
  ]
  const period = days ? r('Last {{n}} days', { n: days }) : r('Since the beginning')
  const copy = async (): Promise<void> => { try { await navigator.clipboard.writeText([`${period} · ${new Date().toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })}`, ...list.flatMap(({ p, d }) => ['', p.name, ...lines(d).map((l) => `- ${l}`)])].join('\n')); setNote(r('The summary is copied: paste it in a mail or a message.')) } catch { setNote(r('It could not be copied. Try again.')) } }
  const hours = numberOf(mine.hours), rate = numberOf(mine.rate), price = PLAN_DEFS.find((x) => x.key === 'reception')?.monthlyEur ?? 0
  const keep = (m: Mine): void => { setMine(m); try { localStorage.setItem(MINE, JSON.stringify(m)) } catch { /* they stay until the page closes */ } }
  return (
    <div data-testid="round-value">
      <Head title={tx('Value report')} sub={r('What was done here in your projects, counted. Nothing is estimated.')} action={list.length > 0 ? <><Quiet className={tap} onClick={() => void copy()}>{r('Copy the summary')}</Quiet><Quiet className={tap} onClick={() => window.print()}>{r('Print')}</Quiet></> : undefined} />
      <p role="status" className="empty:hidden mb-4 text-[14px]">{note}</p>
      {own.length === 0 ? <Nothing title={r('Nothing to count yet')} /> : <>
        <select aria-label={r('Which days to count')} value={days} onChange={(e) => setDays(Number(e.target.value) as (typeof DAYS)[number])} className={`${inputClass} !w-auto mb-5`}>{DAYS.map((x) => <option key={x} value={x}>{x ? r('Last {{n}} days', { n: x }) : r('Since the beginning')}</option>)}</select>
        {list.length === 0 && <p className="text-[14px] text-[var(--text-dim)]">{r('Nothing was done in these days.')}</p>}
        <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)] empty:hidden">{list.map(({ p, d }) => <li key={p.id} data-testid="value-project" className="py-4"><h2 className="text-[15.5px] font-semibold [overflow-wrap:anywhere]">{p.name}</h2><ul className="mt-1.5 space-y-1 text-[14px]">{lines(d).map((l) => <li key={l}>{l}</li>)}</ul></li>)}</ul>
        <section className="mt-10 max-w-[68ch]">
          <h2 className="text-[15.5px] font-semibold">{r('Is it worth its price?')}</h2>
          <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-dim)]">{r('Only you know how many hours it saved you this month. Write them, with what an hour costs you, and compare them with the price.')}</p>
          <div className="mt-3 grid gap-3 grid-cols-2 max-w-[420px]"><Field label={r('Hours saved this month')}><input inputMode="decimal" className={`${inputClass} tabular-nums`} value={mine.hours} onChange={(e) => keep({ ...mine, hours: e.target.value.slice(0, 8) })} /></Field><Field label={r('Cost of an hour (€)')}><input inputMode="decimal" className={`${inputClass} tabular-nums`} value={mine.rate} onChange={(e) => keep({ ...mine, rate: e.target.value.slice(0, 8) })} /></Field></div>
          {hours !== null && rate !== null && <p role="status" className="mt-3 text-[14px]">{r('With your figures: {{saved}} € of time, against {{price}} € a month for the whole company.', { saved: num(Math.round(hours * rate)), price: num(price) })}</p>}
        </section>
      </>}
    </div>
  )
}
