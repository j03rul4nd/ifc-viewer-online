// The quality gate on the user's own projects: what each latest delivery gets
// from the house rules, why, and who let it through.

import { Check } from 'lucide-react'
import What from '../../what/What'
import { hasStoredPolicy } from '../../../../lib/quality-gate/policy-store'
import TooHigh from '../projects/TooHigh'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Banner, DataList, Dialog, Dot, Field, Head, Primary, Quiet, SettingGroup, SettingRow, Toggle, inputClass, scoreColor } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import type { GateCheckResult, GateOutcome, GateResult } from '../../../../lib/quality-gate/gate'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { newest } from '../../../../lib/workspace/projects/lines'
import { chainName } from '../projects/chain-name'
import { except, HOUSE, houseRules, judge, loadPerson, publish, publishedIn, removeException, saveHouseRules, savePerson, useGateLog, withdraw, type ActionResult, type GateEvent, type GateEventType } from '../../../../lib/workspace/projects/gate'
import { csvCell } from '../../../../lib/meeting/minutes'
import { excelText } from '../../../../lib/evidence/excel'
import { countedIn, isOpen, isOverdue, localDay } from '../../../../lib/workspace/issues/model'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { useJ, type Jt } from '../projects/strings'
import { useRoundOn } from '../round/on'
import { useW } from '../../clean/strings'

const OUTCOME: Record<GateOutcome, { text: string; color: string }> = {
  approved: { text: 'It meets your house rules', color: 'var(--ok)' },
  approved_with_observations: { text: 'Ready, with exceptions', color: 'var(--warn)' },
  pending_review: { text: 'Needs a person to review it', color: 'var(--warn)' },
  rejected: { text: 'Stopped by the house rules', color: 'var(--danger)' },
  processing_error: { text: 'Could not be judged', color: 'var(--text-faint)' },
}
/** With every rule off, everything passes: that is said, and not that the data is right. */
const saysOf = (o: GateOutcome): { text: string; color: string } => { const r = houseRules(); return o === 'approved' && !r.minScore && !r.guids && !r.ids ? { text: 'No house rule is on', color: 'var(--text-faint)' } : OUTCOME[o] }
const PROBLEM: Record<Exclude<ActionResult, 'ok'>, string> = {
  blocked: 'The house rules stop this delivery. Fix the model or add an exception with its reason.',
  'needs-name': 'Write your name: it stays in the log.',
  'needs-reason': 'Write the reason: it stays in the log.',
  'no-room': 'Not saved: this browser has no storage left. Delete an old project or free some space.',
}
const EVENT: Record<GateEventType, string> = {
  published: 'Published',
  withdrawn: 'Withdrawn',
  exception: 'Exception added',
  exception_removed: 'Exception removed',
  rules: 'House rules changed',
  version_deleted: 'Version deleted',
  issue_deleted: 'Issue deleted',
  task_deleted: 'Task deleted',
  issue_back: 'Issue brought back',
  task_back: 'Task brought back',
}
const when = (iso: string): string => new Date(iso).toLocaleString(wsLocale(), { dateStyle: 'short', timeStyle: 'short' })

function checkText(c: GateCheckResult, j: Jt): string {
  if (c.kind === 'min_score') return j('Health of the model: {{n}} out of 100, minimum {{min}}', { n: c.actual ?? '—', min: c.expected })
  if (c.kind === 'ids_pass') return c.actual === null ? j('The client’s IDS was not checked') : j('Rules not met: {{count}}', { count: c.actual })
  return c.actual === null ? j('Repeated GlobalIds were not checked') : j('Pieces that share their code (GlobalId): {{n}}', { n: c.actual })
}
const MARK: Record<GateCheckResult['outcome'], { text: string; color: string }> = {
  pass: { text: 'Passes', color: 'var(--ok)' },
  fail: { text: 'Fails', color: 'var(--danger)' },
  waived: { text: 'Exception', color: 'var(--warn)' },
  missing: { text: 'Not checked', color: 'var(--warn)' },
}

/** What the gate does not judge. A green word must not be read as more than it is. */
function Apart({ projects }: { projects: readonly Project[] }) {
  const j = useJ(), of = new Set(projects.map((p) => p.id)), list = countedIn((useIssues() ?? []).filter((i) => isOpen(i) && !!i.projectId && of.has(i.projectId)), projects).ours, late = list.filter((i) => isOverdue(i, localDay())).length
  return <>{j('Only these rules are judged here: not if materials, types or other data are missing, nor the clashes.')}{list.length > 0 && ` ${late ? j('Issues still open: {{n}}, {{m}} of them overdue.', { n: list.length, m: late }) : j('Issues still open: {{n}}.', { n: list.length })}`}</>
}

function Person({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const j = useJ()
  return <Field label={j('Your name')}><input id="gate-person" className={inputClass} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="name" /></Field>
}

function Review({ project, d, result, live, onClose, onChange }: { project: Project; d: Delivery; result: GateResult; live: GateEvent | null; onClose: () => void; onChange: () => void }) {
  const tx = useTx(), j = useJ()
  const [by, setBy] = useState(loadPerson)
  const [note, setNote] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<Exclude<ActionResult, 'ok'> | null>(null)
  const done = (r: ActionResult, after: () => void): void => {
    if (r !== 'ok') { setError(r); return }
    savePerson(by); setError(null); after()
  }
  const stopped = result.outcome === 'rejected' || result.outcome === 'processing_error'
  return (
    <Dialog size="lg" title={`${project.name} · ${d.label}`} onClose={onClose}
      footer={<>
        <Quiet onClick={onClose}>{tx('Cancel')}</Quiet>
        {live ? <Quiet onClick={() => done(withdraw(project, d, by, note), onClose)}>{j('Withdraw')}</Quiet>
          : <Primary disabled={stopped} onClick={() => void publish(project, d, by, note).then((r) => done(r, onClose))}>{tx('Publish')}</Primary>}
      </>}>
      <p className="text-[13.5px] font-medium inline-flex items-center gap-2"><Dot color={saysOf(result.outcome).color} />{j(saysOf(result.outcome).text)}</p>
      <p className="text-[12.5px] text-[var(--text-dim)] break-all"><What of={{ kind: 'version', project, delivery: d }}>{d.fileName}</What></p>
      <p className="mt-1 text-[12.5px]"><Apart projects={[project]} /></p>
      {live && <p className="mt-2 text-[12.5px] text-[var(--text-dim)]">{j('Published by {{who}} on {{date}}.', { who: live.by, date: when(live.at) })}{live.note ? ` ${live.note}` : ''}</p>}

      <ul className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)]">
        {result.checks.map((c) => (
          <li key={c.id} className="py-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="flex-1 min-w-[180px] text-[13px]">{checkText(c, j)}</span>
              <span className="inline-flex items-center gap-1.5 text-[12.5px]"><Dot color={MARK[c.outcome].color} />{j(MARK[c.outcome].text)}</span>
              {c.outcome === 'fail' && open !== c.id && <Quiet onClick={() => { setOpen(c.id); setReason('') }}>{j('Add an exception')}</Quiet>}
              {c.outcome === 'waived' && <Quiet onClick={() => done(removeException(project, d, c.id, by), onChange)}>{j('Remove the exception')}</Quiet>}
            </div>
            {c.waiver && <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{c.waiver.by}: {c.waiver.reason}</p>}
            {open === c.id && (
              <div className="mt-2">
                <Field label={j('Why is it accepted this time?')} hint={j('Only for this file. The next delivery is judged without it.')}>
                  <input id="gate-reason" className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
                <div className="mt-2 flex gap-2">
                  <Primary onClick={() => done(except(project, d, c.id, by, reason), () => { setOpen(null); onChange() })}>{j('Save the exception')}</Primary>
                  <Quiet onClick={() => setOpen(null)}>{tx('Cancel')}</Quiet>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Person value={by} onChange={setBy} />
        <Field label={live || result.outcome === 'pending_review' ? j('Reason') : j('Note (optional)')}><input id="gate-note" className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </div>
      <p role="alert" className="mt-3 text-[12.5px] text-[var(--danger)]">{error && j(PROBLEM[error])}</p>
    </Dialog>
  )
}

function Rules({ onChange }: { onChange: () => void }) {
  const tx = useTx(), j = useJ()
  const [r, setR] = useState(houseRules)
  const [by, setBy] = useState(loadPerson)
  const [msg, setMsg] = useState<ActionResult | null>(null)
  const dirty = JSON.stringify(r) !== JSON.stringify(houseRules())
  const save = (): void => { const x = saveHouseRules(r, by); setMsg(x); if (x === 'ok') { savePerson(by); setR(houseRules()); onChange() } }
  return (
    <div className="mt-8">
      <SettingGroup title={j('House rules')}>
        <SettingRow help="min-score" title={tx('Minimum Health Score to publish')} detail={<>{j('For every project. A project can ask for more in its own settings.')}<TooHigh value={r.minScore} /></>}>
          <input id="gate-min" type="number" min={0} max={100} value={r.minScore} onChange={(e) => { setR({ ...r, minScore: Number(e.target.value) }); setMsg(null) }} className={`${inputClass} w-[80px] tabular-nums`} aria-label={tx('Minimum Health Score to publish')} />
        </SettingRow>
        <SettingRow help="guid" title={j('No repeated GlobalIds')} detail={j('Two elements with the same GlobalId break comments, comparisons and quantities.')}>
          <Toggle checked={r.guids} onChange={(v) => { setR({ ...r, guids: v }); setMsg(null) }} label={j('No repeated GlobalIds')} />
        </SettingRow>
        <SettingRow help="ids" title={j('The client’s IDS must be met')} detail={j('Only in projects that have an IDS file.')}>
          <Toggle checked={r.ids} onChange={(v) => { setR({ ...r, ids: v }); setMsg(null) }} label={j('The client’s IDS must be met')} />
        </SettingRow>
      </SettingGroup>
      {(dirty || msg) && (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          {dirty && <><div className="w-[220px]"><Person value={by} onChange={setBy} /></div><Primary onClick={save}>{j('Save the house rules')}</Primary></>}
          {msg && <p role="status" className={`text-[12.5px] ${msg === 'ok' ? 'text-[var(--text-dim)]' : 'text-[var(--danger)]'}`}>{msg === 'ok' ? j('Saved. Every delivery was judged again.') : j(PROBLEM[msg])}</p>}
        </div>
      )}
    </div>
  )
}

export function logCsv(log: readonly GateEvent[], head: string[], name: (t: GateEventType) => string, lang?: string): string {
  const rows = [head, ...log.map((e) => [e.at, name(e.type), e.by, e.project ?? '', e.label ?? '', e.file ?? '', e.note ?? ''])]
  return lang ? excelText(rows, lang) : `\uFEFF${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`
}

/** What is looked at from time to time, folded: only with the round on. */
const Fold = ({ on, title, children }: { on: boolean; title: string; children: ReactNode }): JSX.Element => (on ? <details className="mt-5 border-t border-[var(--border)] pt-1 [&>div]:mt-2"><summary className="min-h-[44px] flex items-center cursor-pointer text-[14px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] before:content-['›'] before:mr-2 [[open]>&]:before:rotate-90">{title}</summary>{children}</details> : <>{children}</>)

export default function RealGate({ projects, online }: { projects: Project[]; /** What the server of a company keeps: what arrived by link, its rules and its log. */ online?: ReactNode }) {
  const tx = useTx(), j = useJ(), round = useRoundOn(), w = useW()
  const log = useGateLog()
  const [tick, setTick] = useState(0)
  const [results, setResults] = useState<Record<string, GateResult>>({})
  const [open, setOpen] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  const rows = useMemo(() => projects.flatMap((p) => (p.archived ? [] : newest(p).map((d) => ({ p, d })))), [projects])
  useEffect(() => {
    let on = true
    void Promise.all(rows.map(async ({ p, d }) => [d.id, await judge(p, d)] as const)).then((x) => { if (on) setResults(Object.fromEntries(x)) })
    return () => { on = false }
  }, [rows, log, tick])
  const again = (): void => setTick((n) => n + 1)
  const picked = rows.find((r) => r.d.id === open)
  // The one that stands out: what is stopped, then what waits for somebody, then the first of the list.
  const first = (rows.find(({ d }) => results[d.id]?.outcome === 'rejected') ?? rows.find(({ d }) => results[d.id]?.outcome === 'pending_review') ?? rows[0])?.d.id
  const counts = rows.reduce((m, { d }) => { const o = results[d.id]?.outcome; if (o === 'rejected') m.stopped++; else if (o === 'pending_review') m.review++; return m }, { stopped: 0, review: 0 })
  const exportLog = (): void => {
    const url = URL.createObjectURL(new Blob([logCsv(log, [tx('When'), tx('Event'), tx('Who'), tx('Project'), tx('Delivery'), 'IFC', j('Note')], (t) => j(EVENT[t]), round ? wsLocale() : undefined)], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a')
    a.href = url; a.download = 'quality-gate-log.csv'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const shown = all ? log : log.slice(0, 10)

  return (
    <div data-testid="real-gate">
      <Head title={tx('Quality gate')} help="quality" sub={round ? w('What your company asks of a model before it is handed over.') : j('The latest delivery of each project, judged with your house rules. What they stop cannot be published.')} />
      {counts.stopped + counts.review > 0
        ? <Banner tone="warn" title={j('Stopped: {{s}}. To review: {{r}}.', { s: counts.stopped, r: counts.review })} />
        : rows.length > 0 && Object.keys(results).length > 0 && <Banner tone="ok" title={j('Nothing is stopped by the house rules')} />}
      {rows.length > 0 && <p className="mt-2 mb-4 text-[13px]" data-testid="gate-apart">{round ? `${w('Missing data and clashes are not looked at here.')}${hasStoredPolicy(HOUSE) ? '' : ` ${w('Nobody has chosen these rules yet: they are the ones the app brings.')}`}` : <Apart projects={rows.map((r) => r.p)} />}</p>}
      <DataList rows={rows} rowKey={(r) => r.d.id} primaryHeader={tx('Project')}
        primary={({ p, d }) => <><p className="font-medium">{p.name}</p><p className="text-[12px] text-[var(--text-faint)] [overflow-wrap:anywhere]">{[newest(p).length > 1 && chainName(j, p, streamOf(d)), d.label, d.fileName].filter(Boolean).join(' · ')}</p></>}
        columns={[
          // What a score is, and against what, is in the review.
          ...(round ? [] : [{ key: 'score', header: tx('Score'), cell: ({ d }: { d: Delivery }) => <span className="tabular-nums font-semibold" style={{ color: scoreColor(d.score) }}>{d.score}</span> }]),
          { key: 'gate', header: j('Result'), cell: ({ d }) => { const o = results[d.id]?.outcome
            // A green word is read as "it is right": with the round on, what was checked is said, and what was found and is not counted.
            if (round && o === 'approved' && results[d.id].checks.length > 0) return <span className="block text-[12.5px]" data-testid="gate-checked">{results[d.id].checks.map((c) => <span key={c.id} className="flex items-start gap-1.5"><Check aria-hidden size={13} className="mt-[3px] shrink-0 text-[var(--ok)]" />{checkText(c, j)}</span>)}{d.errors + d.warnings > 0 && <span className="block pl-[19px] text-[var(--text-dim)]">{w('There is also data to put right, which this does not count')}</span>}</span>
            return o ? <span className="inline-flex items-center gap-1.5 text-[12.5px]"><Dot color={saysOf(o).color} />{j(saysOf(o).text)}</span> : '…' } },
          ...(round && !log.some((e) => e.type === 'published') ? [] : [{ key: 'pub', header: tx('Published'), cell: ({ p, d }: { p: Project; d: Delivery }) => { const x = publishedIn(log, p, streamOf(d)); return x ? <span className="text-[12.5px]">{x.d.label} · {x.e.by}</span> : '—' } }]),
        ]}
        actions={({ d }) => (results[d.id] ? round && d.id === first ? <Primary onClick={() => setOpen(d.id)}>{j('Review')}</Primary> : <Quiet onClick={() => setOpen(d.id)}>{j('Review')}</Quiet> : null)} />

      <Fold on={round} title={j('House rules')}><Rules onChange={again} /></Fold>

      <Fold on={round} title={round ? tx('History') : tx('Audit log')}><div className="mt-8 mb-2 flex items-center justify-between gap-2">
        <h2 className="text-[13px] font-semibold">{round ? tx('History') : tx('Audit log')}</h2>
        {log.length > 0 && <Quiet onClick={exportLog}>{tx('Export CSV')}</Quiet>}
      </div>
      {log.length === 0 ? <p className="text-[12.5px] text-[var(--text-dim)]">{j('Publications, exceptions and rule changes are written here, with who made them.')}</p> : (
        <DataList rows={shown} rowKey={(e) => `${e.at}${e.type}${e.deliveryId ?? ''}${e.note ?? ''}`} primaryHeader={tx('Event')}
          primary={(e) => <><p>{j(EVENT[e.type])}{e.project ? ` · ${e.project} ${e.label ?? ''}` : ''}</p>{e.note && <p className="text-[12px] text-[var(--text-faint)] break-words">{e.note}</p>}</>}
          columns={[
            { key: 'who', header: tx('Who'), cell: (e) => <span className="text-[12.5px]">{e.by}</span> },
            { key: 'at', header: tx('When'), cell: (e) => <span className="text-[12px] tabular-nums text-[var(--text-dim)]">{when(e.at)}</span> },
          ]} />
      )}
      {log.length > shown.length && <div className="mt-2"><Quiet onClick={() => setAll(true)}>{j('Show all ({{n}})', { n: log.length })}</Quiet></div>}
      <p className="mt-3 text-[12px] text-[var(--text-faint)]">{j('Kept in this browser. Names are written by whoever uses it, not verified.')}</p></Fold>

      {online && <Fold on title={w('What arrives by link')}><div>{online}</div></Fold>}

      {picked && results[picked.d.id] && <Review project={picked.p} d={picked.d} result={results[picked.d.id]} live={((x) => (x?.d.id === picked.d.id ? x.e : null))(publishedIn(log, picked.p, streamOf(picked.d)))} onClose={() => setOpen(null)} onChange={again} />}
    </div>
  )
}
