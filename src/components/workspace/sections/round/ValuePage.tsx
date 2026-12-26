// "What have we got out of it this month?", for who pays. What was done here,
// counted. No hours and no money: nobody here knows them.

import { useEffect, useMemo, useState } from 'react'
import { decisionsOf, useDecisionsChanged } from '../../../../lib/workspace/decide/log'
import type { Decision } from '../../../../lib/workspace/decide/types'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { useOwnProjects } from '../../../../lib/workspace/projects/store'
import { roundIds } from '../../../../lib/workspace/round/store'
import { lastTaken } from '../../../../lib/workspace/round-send/copied'
import { anything, doneIn, type Done } from '../../../../lib/workspace/round-send/done'
import { useTx, wsLocale } from '../../i18n'
import { Head, Quiet, Skeleton, inputClass } from '../../ui'
import { today } from '../MyChecklist'
import Nothing from './Nothing'
import { useReads } from './reads'
import { many, useR } from './strings'
import { settledLate } from './today'

/** Half of one or two is not half of anything. */
const HALF = 4
const DAYS = [30, 90, 0] as const, tap = '!h-[44px] sm:!h-[34px]'

export default function ValuePage() {
  const r = useR(), tx = useTx(), lang = wsLocale(), projects = useOwnProjects(), issues = useIssues(), changed = useDecisionsChanged()
  const [days, setDays] = useState<(typeof DAYS)[number]>(30), [kept, setKept] = useState<{ lines: Map<string, Decision[]>; compared: ReadonlySet<string> } | null>(null), [note, setNote] = useState('')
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
    ...(d.closed ? [n(r('{{n}} issue closed/{{n}} issues closed'), d.closed) + (d.days !== null && d.closed >= HALF ? `, ${d.days < 1 ? r('half of them in less than a day') : n(r('half of them in {{d}} day or less/half of them in {{d}} days or less'), Math.max(1, Math.round(d.days * 10) / 10), { d: num(d.days) })}` : '')] : []),
    `${n(r('{{n}} still open/{{n}} still open'), d.open)}${d.late ? `, ${n(r('{{n}} overdue/{{n}} overdue'), d.late)}${d.settled ? ` (${n(r('{{n}} of them looks fixed or has an answer/{{n}} of them look fixed or have an answer'), d.settled)})` : ''}` : ''}`,
  ]
  const period = days ? r('Last {{n}} days', { n: days }) : r('Since the beginning')
  const copy = async (): Promise<void> => { try { await navigator.clipboard.writeText([`${period} · ${new Date().toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })}`, ...list.flatMap(({ p, d }) => ['', p.name, ...lines(d).map((l) => `- ${l}`)])].join('\n')); setNote(r('The summary is copied: paste it in a mail or a message.')) } catch { setNote(r('It could not be copied. Try again.')) } }
  return (
    <div data-testid="round-value">
      <Head title={tx('Value report')} sub={r('What was done here in your projects, counted. Nothing is estimated.')} action={list.length > 0 ? <><Quiet className={tap} onClick={() => void copy()}>{r('Copy the summary')}</Quiet><Quiet className={tap} onClick={() => window.print()}>{r('Print')}</Quiet></> : undefined} />
      <p role="status" className="empty:hidden mb-4 text-[14px]">{note}</p>
      {own.length === 0 ? <Nothing title={r('Nothing to count yet')} /> : <>
        <select aria-label={r('Which days to count')} value={days} onChange={(e) => setDays(Number(e.target.value) as (typeof DAYS)[number])} className={`${inputClass} !w-auto mb-5`}>{DAYS.map((x) => <option key={x} value={x}>{x ? r('Last {{n}} days', { n: x }) : r('Since the beginning')}</option>)}</select>
        {list.length === 0 && <p className="text-[14px] text-[var(--text-dim)]">{r('Nothing was done in these days.')}</p>}
        <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)] empty:hidden">{list.map(({ p, d }) => <li key={p.id} data-testid="value-project" className="py-4"><h2 className="text-[15.5px] font-semibold [overflow-wrap:anywhere]">{p.name}</h2><ul className="mt-1.5 space-y-1 text-[14px]">{lines(d).map((l) => <li key={l}>{l}</li>)}</ul></li>)}</ul>
      </>}
    </div>
  )
}
