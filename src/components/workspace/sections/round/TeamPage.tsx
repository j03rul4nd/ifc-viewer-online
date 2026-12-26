// "Who has work, what is late and who waits for me?", of all the projects. Only
// people that somebody has named: nobody is made up here (../team/TeamAccess
// has the accounts, when they are on).

import { useMemo, useState } from 'react'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { lastTaken, useCopies } from '../../../../lib/workspace/round-send/copied'
import { teamOf, type TeamPart, type TeamRow } from '../../../../lib/workspace/round-send/team'
import { shortDay } from '../../dates'
import { useTx, wsLocale } from '../../i18n'
import { Head, Primary, Quiet, Skeleton, inputClass } from '../../ui'
import { openWorkspace, today } from '../MyChecklist'
import GiveCopy from './GiveCopy'
import { answerIssue } from './send/paste'
import { messagePath } from './send/message-path'
import { useReads } from './reads'
import { many, useR } from './strings'
import { settledLate } from './today'

const tap = '!h-[44px] sm:!h-[34px]'

export default function TeamPage() {
  const r = useR(), tx = useTx(), lang = wsLocale(), projects = useProjects(), issues = useIssues(), copies = useCopies(), day = today()
  const [giving, setGiving] = useState(''), [note, setNote] = useState('')
  // The example shows its people only while there is nothing else, as in Today.
  const own = useMemo(() => { const real = projects.filter((p) => !p.example); return (real.length ? real : projects).filter((p) => !p.archived) }, [projects])
  const reads = useReads(own)
  const team = useMemo(() => {
    if (!issues) return null
    const copied = (p: (typeof own)[number], who: string): string => lastTaken(p.deliveries.map((d) => d.id), who)
    return teamOf({ issues, projects: own, day, me: loadPerson(), copied, settled: settledLate({ issues, projects: own, versions: reads.versions, copied, day }) })
  }, [issues, own, day, copies, reads.versions]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!team) return <Skeleton rows={4} />
  const count = (said: string, n: number): string => many(said, n, lang)
  const facts = (x: { open: number; late: number; settled: number; asked: number; said: number; closed: number }): string[] => [x.open ? count(r('{{n}} open/{{n}} open'), x.open) : r('Nothing open'), ...(x.late ? [count(r('{{n}} overdue/{{n}} overdue'), x.late) + (x.settled ? ` (${count(r('{{n}} of them looks fixed or has an answer/{{n}} of them look fixed or have an answer'), x.settled)})` : '')] : []), ...(x.asked ? [count(r('{{n}} waits for your answer/{{n}} wait for your answer'), x.asked)] : []), ...(x.said ? [count(r('{{n}} said to be done/{{n}} said to be done'), x.said)] : []), ...(x.closed ? [count(r('{{n}} closed/{{n}} closed'), x.closed)] : [])]
  const all = (t: TeamRow) => ({ open: t.open, late: t.late, settled: t.settled, asked: t.asked, said: t.parts.reduce((n, p) => n + p.said, 0), closed: t.parts.reduce((n, p) => n + p.closed, 0) })
  const told = (p: TeamPart): string => (!p.open.length || !p.project ? '' : !p.copied ? r('Their message has not been copied from here yet.') : p.newer ? r('Message copied on {{day}}. There is something new since then.', { day: shortDay(p.copied.slice(0, 10)) }) : r('Message copied on {{day}}.', { day: shortDay(p.copied.slice(0, 10)) }))
  const summary = async (): Promise<void> => {
    const lines = team.rows.map((t) => `${t.who}: ${facts(all(t)).join(', ')}${t.parts.length > 1 ? ` (${t.parts.map((p) => `${p.project?.name ?? '–'}: ${p.open.length}`).join(', ')})` : ''}`)
    try { await navigator.clipboard.writeText([`${tx('Team')} · ${new Date().toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })}`, ...lines, ...(team.loose.length ? [count(r('{{n}} issue is of nobody/{{n}} issues are of nobody'), team.loose.length)] : [])].join('\n')); setNote(r('The summary is copied: paste it in a mail or a message.')) } catch { setNote(r('It could not be copied. Try again.')) }
  }
  const gives = own.filter((p) => !p.example), chosen = gives.find((p) => p.id === giving)
  return (
    <div data-testid="round-team">
      <Head title={tx('Team')} sub={r('Who has work, what is late and who waits for you, in all your projects.')} action={team.rows.length > 0 ? <Quiet className={tap} onClick={() => void summary()}>{r('Copy the summary')}</Quiet> : undefined} />
      <p role="status" className="empty:hidden mb-4 text-[14px]">{note}</p>
      {team.rows.length === 0 ? <div className="py-8 max-w-[56ch]"><p className="text-[16px] font-medium">{r('Nobody has work yet')}</p><p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-dim)]">{r('Write a name when you give a decision or an issue to somebody. They will be here with what they have, in all your projects.')}</p><div className="mt-4"><Primary className={tap} onClick={() => openWorkspace('projects')}>{r('Go to the projects')}</Primary></div></div>
        : <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">{team.rows.map((t) => <li key={t.who} data-testid="team-row" className="py-4">
          <h2 className="text-[15.5px] font-semibold [overflow-wrap:anywhere]">{t.who}{t.me && <span className="font-normal text-[var(--text-dim)]"> · {r('you')}</span>}</h2>
          <ul className="mt-1">{t.parts.map((p) => { const to = p.project && p.open[0] && !t.me ? messagePath(p.open[0], p.project) : null; return (
            <li key={p.project?.id ?? '-'} className="py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
              <div className="min-w-0 text-[14px]">
                <p className="[overflow-wrap:anywhere]">{p.project ? p.project.name : r('Of no project')} {facts({ open: p.open.length, late: p.late, settled: p.settled, asked: p.asked.length, said: p.said, closed: p.closed }).map((x, k) => <span key={x} className="text-[var(--text-dim)]">· <span className={p.late && k === 1 ? 'text-[var(--danger)]' : ''}>{x}</span> </span>)}</p>
                {!t.me && told(p) && <p className="text-[13px] text-[var(--text-dim)]">{told(p)}</p>}
              </div>
              <div className="flex flex-wrap gap-2">{p.asked[0] && <Primary className={tap} onClick={() => answerIssue(p.asked[0].guid)}>{r('Answer')}</Primary>}{to && <Quiet className={tap} onClick={() => openWorkspace(to)} aria-label={r('Their message: {{who}}, {{project}}', { who: t.who, project: p.project!.name })}>{r('Their message')}</Quiet>}</div>
            </li>) })}</ul>
        </li>)}</ul>}
      {team.loose.length > 0 && <p className="mt-4 text-[14px]">{count(r('{{n}} issue is of nobody/{{n}} issues are of nobody'), team.loose.length)}. <button type="button" onClick={() => openWorkspace('issues')} className="min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{r('Choose who takes them')}</button></p>}
      {gives.length > 0 && <section className="mt-10 max-w-[68ch]">
        <h2 className="text-[15.5px] font-semibold">{r('Several people on one project')}</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-dim)]">{r('Whoever has work answers from the link in their message, without an account. For a colleague to work on the project as you do, give them a copy, and later join what each one has done.')}</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--text-dim)]">{r('Seeing the same project at the same time from several computers is not working yet.')}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2"><select aria-label={r('Project to give')} value={giving} onChange={(e) => setGiving(e.target.value)} className={`${inputClass} !w-auto max-w-full`}><option value="">{r('Choose the project to give…')}</option>{gives.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      </section>}
      {chosen && <GiveCopy project={chosen} onClose={() => setGiving('')} />}
    </div>
  )
}
