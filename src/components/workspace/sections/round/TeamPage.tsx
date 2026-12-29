// "Who has work, what is late and who waits for me?", of all the projects: the
// one page of the people. It counts the whole list of Work (problems, tasks,
// questions and deliveries), and adds what only a message knows: who was told
// and who waits for an answer. Only people that somebody has named: nobody is
// made up here (../team/TeamAccess has the accounts, when they are on).

import { Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { hasIt } from '../../../../lib/workspace/live/together'
import NotHere, { OnlyHere } from '../../together/NotHere'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { lastTaken, useCopies } from '../../../../lib/workspace/round-send/copied'
import { teamOf, type TeamPart, type TeamRow } from '../../../../lib/workspace/round-send/team'
import { shortDay } from '../../dates'
import { useTx, wsLocale } from '../../i18n'
import { Dialog, Fold, Head, Primary, Quiet, Skeleton, Tabs, useSubTab } from '../../ui'
import { MenuItem } from '../../Pop'
import More from '../../clean/More'
import { useW } from '../../clean/strings'
import PickProject from '../../PickProject'
import What from '../../what/What'
import ExampleHere, { useNoExample } from '../../first/ExampleHere'
import Nothing from './Nothing'
import { openWorkspace, today } from '../MyChecklist'
import GiveCopy from './GiveCopy'
import People from '../company/People'
import { useC } from '../company/strings'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import { answerIssue, pasteAnswer } from './send/paste'
import { useS } from './send/strings'
import { page } from '../../page'
import { useReads } from './reads'
import { many, useR } from './strings'
import { asideText } from './words'
import { settledLate } from './today'
import { isOpen as issueOpen } from '../../../../lib/workspace/issues/model'
import { useAll } from '../all-work/data'
import { PersonRow } from '../all-work/Now'
import { Undo } from '../all-work/AllWork'
import { workPath } from '../all-work/address'
import { tellable } from '../../../../lib/workspace/work/message'
import { useA } from '../all-work/strings'
import { useHours } from '../../hours/data'
import { AskName } from '../issues/shared'
import { peopleNow, type PersonNow } from '../../../../lib/workspace/work/pace'
import { counts, isBare, isOpen, issueIn, ME, NO_FILTER, NONE } from '../../../../lib/workspace/work/work-all'
import { personKey } from '../../../../lib/workspace/round-send/person'
import { setOwnPeople } from '../../work/roster'
import { useJ } from '../projects/strings'
import { useH } from '../../hours/strings'
import { teamText } from '../all-work/summary'

const tap = '!h-[44px] sm:!h-[34px]'

const askedToWrite = (): string => (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('write') ?? '')
/** Everything of theirs in one message, to read before it is copied. */
const Message = page(() => import('../all-work/Write'))
function Write({ name, onClick }: { name: string; onClick: () => void }) { const w = useW(); return <Quiet className={tap} onClick={onClick} aria-label={`${w('Write to them')}: ${name}`}>{w('Write to them')}</Quiet> }

const TABS = [{ id: 'people' }, { id: 'hours' }] as const
const Hours = page(() => import('../../hours/HoursPage'))
/** Of so many projects a person is told at once; the ones that ask something, always. */
const FEW = 3
/** The people, and beside them their hours (/workspace/team/hours). */
export default function TeamPage() {
  const h = useH(), [tab, go] = useSubTab<'people' | 'hours'>('team', TABS)
  const tabs = <Tabs label={h('Team')} tabs={[{ id: 'people', label: h('People') }, { id: 'hours', label: h('Hours') }]} value={tab} onChange={go} />
  return tab === 'hours' ? <Suspense fallback={<Skeleton rows={4} />}><Hours tabs={tabs} /></Suspense> : <Who tabs={tabs} />
}

function Who({ tabs }: { tabs: ReactNode }) {
  const j = useJ(), tx = useTx()
  // Here nobody of the sample studio is anybody, as in Work.
  setOwnPeople(tx('Me'), j('The user'))
  const live = usePaidLive(), { s } = useS(), { t } = useC(), r = useR(), w = useW(), a = useA(), h = useH(), lang = wsLocale(), projects = useProjects(), issues = useIssues(), copies = useCopies(), day = today(), all = useAll()
  const [giving, setGiving] = useState(''), [rooms, setRooms] = useState(false), [sharing, setSharing] = useState(false), [writing, setWriting] = useState(''), [asks, setAsks] = useState(askedToWrite), [note, setNote] = useState(''), [askName] = useState(() => !all.me)
  // The example shows its people only while there is nothing else, as in Today.
  const own = useMemo(() => { const real = projects.filter((p) => !p.example); return (real.length ? real : projects).filter((p) => !p.archived) }, [projects])
  const reads = useReads(own)
  const team = useMemo(() => {
    if (!issues) return null
    const copied = (p: (typeof own)[number], who: string): string => lastTaken(p.deliveries.map((d) => d.id), who)
    return teamOf({ issues, projects: own, day, me: loadPerson(), copied, settled: settledLate({ issues, projects: own, versions: reads.versions, copied, day }) })
  }, [issues, own, day, copies, reads.versions]) // eslint-disable-line react-hooks/exhaustive-deps
  const { entries, extras, me, name } = all
  const list = useMemo(() => { const ids = new Set(own.map((p) => p.id)); return entries.filter((e) => !isBare(e) && (!e.projectId || ids.has(e.projectId))) }, [entries, own])
  // What is already booked is not still to do.
  const hours = useHours(all), booked = useMemo(() => { const m = new Map<string, number>(); for (const b of hours.bookings) if (b.thing) m.set(b.thing, (m.get(b.thing) ?? 0) + b.hours); return m }, [hours.bookings])
  const rows = useMemo(() => peopleNow(list, extras, all.today, me, name, booked).filter((p) => p.open.length || p.aside.length || p.ended.length || p.room !== null), [list, extras, all.today, me, name, booked])
  // Sent here from Today, with somebody to write to.
  useEffect(() => { const look = (): void => setAsks(askedToWrite()); addEventListener('workspace:navigate', look); return () => removeEventListener('workspace:navigate', look) }, [])
  useEffect(() => { if (!asks || !all.ready) return; const p = rows.find((x) => x.who !== ME && personKey(name(x.who)) === asks); setAsks(''); if (p) setWriting(p.who) }, [asks, all.ready, rows, name])
  const full = useNoExample()
  if (!team || !all.ready || !hours.ready) return <><Head title={tx('Team')} help="team" /><Skeleton rows={4} /></>
  const count = (said: string, n: number): string => many(said, n, lang)
  // What a message knows, and the list does not.
  const facts = (p: TeamPart): string[] => [...(p.asked.length ? [count(r('{{n}} waits for your answer/{{n}} wait for your answer'), p.asked.length)] : []), ...(p.said ? [count(r('{{n}} said to be done/{{n}} said to be done'), p.said)] : []), ...(p.settled ? [count(r('{{n}} of them looks fixed or has an answer/{{n}} of them look fixed or have an answer'), p.settled)] : [])]
  const told = (p: TeamPart, to: string): string => (!p.open.length || !p.project || hasIt(p.project.id, to) ? '' : !p.copied ? w('Not told from here yet') : p.newer ? r('Message copied on {{day}}. There is something new since then.', { day: shortDay(p.copied) }) : r('Message copied on {{day}}.', { day: shortDay(p.copied) }))
  const loose = list.filter((e) => isOpen(e) && counts(e) && !e.who.length).length, partsOf = (who: string): TeamRow | undefined => team.rows.find((x) => (who === ME ? x.me : personKey(x.who) === personKey(who)))
  const summary = async (): Promise<void> => {
    const lines = teamText(list, { a, h, lang, today: all.today, option: (e) => { const p = own.find((x) => x.id === e.projectId); return p && e.aside ? asideText(r, p, e.aside) : '' }, who: rows.map((p) => ({ id: p.who, name: name(p.who), more: partsOf(p.who)?.parts.flatMap(facts) ?? [] })) })
    try { await navigator.clipboard.writeText([`${tx('Team')} · ${new Date().toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })}`, '', ...lines, ...(loose ? ['', a('{{n}} things are of nobody', { n: loose })] : [])].join('\n')); setNote(r('The summary is copied: paste it in a mail or a message.')) } catch { setNote(r('It could not be copied. Try again.')) }
  }
  const gives = own.filter((p) => !p.example), chosen = gives.find((p) => p.id === giving)
  const writable = (p: PersonNow): boolean => p.who !== ME && [...p.open, ...p.aside].some((e) => issueIn(e) || tellable(e))
  const message = (x: TeamRow, p: TeamPart): ReactNode => {
    const said = [...facts(p), ...(x.me ? [] : [told(p, x.who)])].filter(Boolean)
    return !p.asked[0] && !said.length ? null : (
      <li key={p.project?.id ?? '-'} className="py-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[13px]">
        <p className="min-w-0 [overflow-wrap:anywhere]">{p.project ? <What of={{ kind: 'project', project: p.project }}>{p.project.name}</What> : r('Of no project')}<span className="text-[var(--text-dim)]">{said.map((s) => ` · ${s}`)}</span></p>
        {p.asked[0] && <Quiet className={tap} onClick={() => answerIssue(p.asked[0].guid)}>{r('Answer')}</Quiet>}
      </li>)
  }
  return (
    <div data-testid="round-team">
      <Head title={tx('Team')} help="team" sub={rows.length > 0 ? w('Who has work, and what is late.') : undefined} action={rows.length > 0 || gives.length > 0 ? <More width={280}>{(close) => <>
        {(issues ?? []).some(issueOpen) && <MenuItem onClick={() => { close(); pasteAnswer() }}>{s('Paste an answer')}</MenuItem>}
        {rows.length > 0 && <MenuItem onClick={() => { close(); void summary() }}>{r('Copy the summary')}</MenuItem>}
        {gives.length > 0 && <MenuItem onClick={() => { close(); setSharing(true) }}>{live ? t('With somebody outside your company') : w('Work on a project with a colleague')}</MenuItem>}
      </>}</More> : undefined} />
      {tabs}
      <p role="status" className="empty:hidden mb-4 text-[15px]">{note}</p>
      {askName && rows.length > 0 && <AskName me={all.me} setMe={all.setMe} className="mb-4 max-w-[320px]" />}
      {/* Before anybody has work, the people of the company; after, who has work goes first. */}
      {live && rows.length === 0 && <People />}
      <NotHere className="mb-3" />
      {rows.length > 0 && <OnlyHere className="mb-3" projects={own.filter((p) => list.some((e) => e.projectId === p.id && counts(e)))} loose={list.some((e) => !e.projectId && counts(e))} />}
      {rows.length === 0 ? live ? null : <><Nothing title={r('Nobody has work yet')} line={w('When you give something to somebody, you will see here what they have.')} shows={full ? undefined : 'work'} action={<Primary className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace('work')}>{w('Go to Work')}</Primary>} />{full && <ExampleHere place="team" className="" />}</>
        : <ul data-testid="work-people" className="k-rows [--from:36px]">{rows.map((p) => { const x = partsOf(p.who), said = [...(x?.parts ?? [])].sort((q, k) => Number(!q.asked[0]) - Number(!k.asked[0])).map((q) => message(x!, q)).filter(Boolean), few = Math.max(FEW, x?.parts.filter((q) => q.asked[0]).length ?? 0), mine = p.who === ME; return (
          <PersonRow key={p.who} p={p} all={all} ask={rooms} onOpen={(key) => openWorkspace(workPath({ open: key, all: true }))} toList={(f) => openWorkspace(workPath({ filter: { ...NO_FILTER, ...f }, all: true }))}
            action={writable(p) ? <span className="k-onrow flex flex-wrap justify-end gap-2">{x?.parts.some((q) => q.copied && q.open.length > 0) && <Quiet className={tap} onClick={pasteAnswer}>{s('Paste an answer')}</Quiet>}<Write name={name(p.who)} onClick={() => setWriting(p.who)} /></span> : undefined}>
            {said.length > 0 && <ul>{said.length > few + 1 ? said.slice(0, few) : said}</ul>}{said.length > few + 1 && <Fold label={a('and {{n}} more', { n: said.length - few })}><ul>{said.slice(few)}</ul></Fold>}
          </PersonRow>) })}</ul>}
      {/* One question for all, and not an empty box in every row. */}
      {!rooms && !!all.me && rows.some((p) => p.room === null) && <p className="mt-4"><Quiet className="max-sm:!h-[44px]" onClick={() => setRooms(true)}>{a('See who has room for more')}</Quiet></p>}
      {rooms && rows.some((p) => p.room === null) && <p role="status" className="mt-4 text-[15px]">{a('Write beside each one how many hours a week they have.')}</p>}
      {loose > 0 && <p className="mt-4 text-[15px]">{a('{{n}} things are of nobody', { n: loose })}. <button type="button" onClick={() => openWorkspace(workPath({ filter: { who: NONE }, all: true }))} className="min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{r('Choose who takes them')}</button></p>}
      {/* Said here, and not only behind a button: somebody would count on it. */}
      {!live && rows.length > 0 && gives.length > 0 && <p data-testid="one-computer" className="mt-6 max-w-[68ch] text-[13px] text-[var(--text-dim)]">{r('Seeing the same project at the same time from several computers is not working yet.')} <button type="button" onClick={() => setSharing(true)} className="min-h-[44px] sm:min-h-0 text-left text-[var(--accent-text)] hover:underline rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{w('Work on a project with a colleague')}</button></p>}
      {live && rows.length > 0 && <div className="mt-12"><People calm /></div>}
      {sharing && <Dialog title={live ? t('With somebody outside your company') : w('Work on a project with a colleague')} onClose={() => setSharing(false)}>
        <p className="mb-4 text-[13px] text-[var(--text-dim)]">{r('The other person works on a copy, and later you join what each one has done.')}</p>
        <PickProject projects={gives} onPick={(p) => { setGiving(p.id); setSharing(false) }} />
      </Dialog>}
      {chosen && <GiveCopy project={chosen} onClose={() => setGiving('')} />}
      {writing && <Suspense fallback={null}><Message who={writing} list={rows.filter((p) => p.who === writing).flatMap((p) => [...p.open, ...p.aside])} all={all} onClose={() => setWriting('')} /></Suspense>}
      <Undo all={all} beside={false} />
    </div>
  )
}
