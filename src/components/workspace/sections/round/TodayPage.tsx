// Today, with the round on: what is waiting for me, and where do I start?
// One list for every project, the most urgent first (./today), each line with
// its reason and a way to the exact place. Only what is the person's own.

import { Suspense, useMemo, useState } from 'react'
import { ArrowRight, ChevronDown, ChevronRight, X } from 'lucide-react'
import { useNextSteps, withMore, words } from '../../NextSteps'
import type { SectionProps } from '../../registry'
import { useAccess } from '../../roles'
import { Banner, Head, Primary, Quiet, Skeleton, fmtInt } from '../../ui'
import { page } from '../../page'
import { useTx, wsLocale } from '../../i18n'
import { MenuItem, Pop } from '../../Pop'
import { dayText, shortDay } from '../../dates'
import { myItems } from '../../../../lib/workspace-workflows/checklists'
import { examplesIn } from '../../../../lib/workspace/example/example'
import { issuesBlocked, useIssues } from '../../../../lib/workspace/issues/store'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { isOpen, type Issue } from '../../../../lib/workspace/issues/model'
import { backupDue, FIRST_COPY_DAYS, useLastBackup } from '../../../../lib/workspace/projects/last-backup'
import { useProjects } from '../../../../lib/workspace/projects/store'
import type { Project } from '../../../../lib/workspace/projects/model'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { people } from '../../../../lib/workspace/round-send/person'
import { lastTaken, useCopies } from '../../../../lib/workspace/round-send/copied'
import { and } from '../../../../lib/workspace/round-send/strings'
import { ME, openWorkspace, today, useChecklists } from '../MyChecklist'
import { RunningJobs, SetupChecklist, attentionItems } from '../Overview'
import { showsSamples } from '../../sample-data'
import { useJ, type Jt } from '../projects/strings'
import { asksText, cut, versionTitle } from './asks-text'
import { useLooking } from './clash/session'
import { reviewPath, type Deepest } from './asks'
import { messagePath } from './send/message-path'
import { answerIssue, pasteAnswer } from './send/paste'
import { useS } from './send/strings'
import { leaving, useCameBack } from './came-back'
import FirstTime, { ExampleBar } from './FirstTime'
import { useExampleRun } from './example-run'
import { arrivedText, MANY, namesText } from './folder/Folder'
import { useF, type Ft } from './folder/strings'
import { add, goOn, notThese, pendingOf, useFolders } from './folder/watch'
import NewVersion from './NewVersion'
import { useLines } from './session'
import { roundPath } from './view'
import { useReads } from './reads'
import { many, useR, type Rt } from './strings'
import { classText } from './viewer/clash-strings'
import { lengthText } from '../../../../lib/workspace/round/length'
import { checkedOf, pendingAnswer, waiting, type Wait, type Why } from './today'

const SiteToday = page(() => import('../site/SiteToday'))
const siteOn = isSiteOn()
const SEEN = 'ifc:workspace-rounds-seen', MAX_SEEN = 300
const loadSeen = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(SEEN) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [] } catch { return [] } }
/** The first look shows these; the rest is one click away, and the number is said. */
const SHOW = 10
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

const reason = (r: Rt, j: Jt, f: Ft, w: Why): string => {
  switch (w) {
    case 'late': return r('Overdue')
    case 'today': return j('Due today')
    case 'question': return r('Asked to you')
    case 'again': return r('It is still there')
    case 'reply': case 'unsent': return r('To send')
    case 'silent': return r('No answer')
    case 'back': return r('Fails again')
    case 'half': return r('Half done')
    case 'approval': return r('Your approval')
    case 'wrong': return r('To put right')
    case 'arrived': return f('Just arrived')
    case 'review': return r('To review')
    case 'said': return r('Said to be done')
    case 'compare': return r('Not compared')
    case 'backup': return r('No copy')
  }
}

const names = (l: readonly Issue[]): string => l.slice(0, 2).map((i) => `#${i.n} ${i.title}`).join(' · ') + (l.length > 2 ? '…' : '')

/** Who has them: a line that says "overdue" and not whose they are sends somebody to look for it. */
const whose = (l: readonly Issue[]): string => { const all = people(l.filter((i) => i.assignee.trim())).map((x) => x.who); return all.slice(0, 3).join(', ') + (all.length > 3 ? ` +${all.length - 3}` : '') }

interface Line { title: string; /** When it is too long to be read at a glance. */ short?: string; why: string; action: string; run: () => void }
function lineOf(w: Wait, o: { r: Rt; j: Jt; f: Ft; tx: ReturnType<typeof useTx>; lang: string; run: (s: Extract<Wait, { about: 'step' }>['step']) => void }): Line {
  const { r, j, f, tx, lang } = o, n = (said: string, k: number): string => many(said, k, lang), open = tx('Open')
  switch (w.about) {
    case 'issues': case 'answers': {
      const one = w.issues.length === 1, id = w.project?.id, to = one || w.about === 'answers' && w.what !== 'done' ? `issues/${w.issues[0].n}` : `issues?${w.about === 'answers' ? `these=${w.issues.map((i) => i.n).join()}&` : w.why === 'late' ? 'tab=overdue&' : ''}${id ? `project=${encodeURIComponent(id)}` : ''}`
      const what = w.about === 'issues' ? (w.why === 'late' ? n(r('{{n}} overdue issue/{{n}} overdue issues'), w.issues.length) : n(r('{{n}} issue due today/{{n}} issues due today'), w.issues.length))
        : w.what === 'question' ? n(r('{{n}} question about an issue/{{n}} questions about issues'), w.issues.length) : w.what === 'not-mine' ? n(r('{{n}} issue that is not theirs/{{n}} issues that are not theirs'), w.issues.length) : n(r('{{n}} issue said to be done/{{n}} issues said to be done'), w.issues.length)
      const note = w.about === 'answers' && one ? pendingAnswer(w.issues[0], w.project)?.note : ''
      return { title: [w.project?.name ?? r('Without a project'), w.about === 'answers' && w.who].filter(Boolean).join(' · '), why: [what, w.about === 'issues' && w.why === 'late' && w.issues[0].due && r('since {{date}}', { date: shortDay(w.issues[0].due) }), w.about === 'issues' && whose(w.issues), names(w.issues), w.about === 'issues' && !!w.also && n(r('{{n}} more overdue, that looks fixed or has an answer/{{n}} more overdue, that look fixed or have an answer'), w.also), note && `“${note}”`].filter(Boolean).join(' · '), action: open, run: () => (w.about === 'answers' && w.what !== 'done' ? answerIssue(w.issues[0].guid) : openWorkspace(to)) }
    }
    // Their message in Send says it: copying it is telling them.
    case 'again': return { title: [w.project?.name, w.who].filter(Boolean).join(' · '), why: [many(r('{{n}} issue they said was done is still in {{label}}/{{n}} issues they said were done are still in {{label}}'), w.issues.length, lang, { label: w.label }), names(w.issues)].join(' · '), action: open, run: () => openWorkspace(messagePath(w.issues[0], w.project) ?? `issues/${w.issues[0].n}`) }
    case 'unsent': return { title: [w.project?.name, w.who].filter(Boolean).join(' · '), why: [n(r('{{n}} issue you gave them, not copied yet/{{n}} issues you gave them, not copied yet'), w.issues.length), names(w.issues)].join(' · '), action: open, run: () => openWorkspace(messagePath(w.issues[0], w.project) ?? `issues/${w.issues[0].n}`) }
    case 'silent': return { title: [w.project?.name, w.who].filter(Boolean).join(' · '), why: [n(r('{{n}} issue without an answer/{{n}} issues without an answer'), w.issues.length), r('you copied the message {{n}} days ago', { n: w.days }), names(w.issues)].join(' · '), action: open, run: () => openWorkspace(messagePath(w.issues[0], w.project) ?? `issues/${w.issues[0].n}`) }
    // Its message is in Send, with those of everybody.
    case 'replies': return { title: [w.project?.name, w.who].filter(Boolean).join(' · '), why: [w.passed > 0 && n(r('{{n}} issue is theirs now, and they do not know yet/{{n}} issues are theirs now, and they do not know yet'), w.passed), w.issues.length > w.passed && n(r('{{n}} reply of yours not copied yet/{{n}} replies of yours not copied yet'), w.issues.length - w.passed), names(w.issues)].filter(Boolean).join(' · '), action: open, run: () => openWorkspace(messagePath(w.issues[0], w.project) ?? `issues/${w.issues[0].n}`) }
    case 'version': {
      const { d, project, state } = w.read, all = [w.read, ...(w.also ?? [])], far = all.find((v) => v.moved)?.moved, moved = far && r('The whole model moved {{d}} m', { d: far.toLocaleString(lang, { maximumFractionDigits: 2 }) })
      if (all.length > 1) return { title: project.name, short: cut(project.name), why: [listed(all.map((v) => versionTitle(r, { ...project, name: '' }, v.d)), r, lang), moved, w.read.deepest && deepestText(r, lang, w.read.deepest)].filter(Boolean).join(' · '), action: tx('Review'), run: () => openWorkspace(reviewPath(project.id, d.id)) }
      const why = state === 'stale' ? r('It has to be compared again') : state === 'other' ? r('One of its versions looks like another building') : state === 'lost' ? r('What was kept of it is no longer in this browser') : state === 'none' ? r('It was never compared with the version before in this browser') : [moved, asksText(r, lang, w.asks, w), w.read.deepest && deepestText(r, lang, w.read.deepest)].filter(Boolean).join(' · ')
      return { title: versionTitle(r, project, d), short: versionTitle(r, { ...project, name: cut(project.name) }, d), why, action: w.why === 'half' ? r('Go on') : w.why === 'wrong' || w.why === 'compare' ? open : tx('Review'), run: () => openWorkspace(state === 'lost' ? roundPath(project.id, d.id) : reviewPath(project.id, d.id)) }
    }
    case 'folder': return { title: arrivedText(f, w, w.files), why: [w.project!.name, w.files.length > 1 && namesText(w.files)].filter(Boolean).join(' · '), action: w.files.length > MANY ? open : w.files.length === 1 ? f('Add it') : f('Add them'), run: () => { if (w.files.length > MANY) openWorkspace(`projects/${w.project!.id}`); else void add(w.project!.id, w.files) } }
    case 'step': return { ...withMore(words(tx, j, w.step), w.step, j), run: () => o.run(w.step) }
    case 'check': return { title: w.text, why: tx('Overdue: {{date}}', { date: dayText(w.due) }), action: open, run: () => openWorkspace('workflows/checklists') }
    case 'backup': return { title: j('Back up your projects and issues'), why: `${j('They are only in this browser.')} ${w.last ? j('Last backup: {{date}}.', { date: new Date(w.last).toLocaleDateString(lang) }) : j('No backup yet.')}`, action: open, run: () => openWorkspace('projects') }
  }
}

/** Two of the same are "two walls", not "the wall and the wall". */
function deepestText(r: Rt, lang: string, x: Deepest): string {
  const depth = lengthText(x.m, lang), a = classText(lang, x.a, 1), b = classText(lang, x.b, 1)
  const said = a === b ? r('the deepest clash, {{depth}}: two {{many}}', { depth, many: classText(lang, x.a, 2) }) : r('the deepest clash, {{depth}}: {{a}} and {{b}}', { depth, a, b })
  return x.ground ? r('{{x}} (the ground is not counted)', { x: said }) : said
}

/** The way out of a line, which remembers it. */
const out = (w: Wait, line: Line) => ({ onClick: () => { leaving(w.id); line.run() }, 'aria-label': `${line.action}: ${line.title}` })

function Row({ w, line, first, again, drop }: { w: Wait; line: Line; first: boolean; /** The same reason as the line above: it is not written twice. */ again: boolean; drop?: () => void }) {
  const tx = useTx(), r = useR(), j = useJ(), { f } = useF(), hot = w.why === 'late' || w.why === 'back' || w.why === 'again'
  return (
    <li data-why={w.why} data-from={w.id} className={`flex items-start sm:items-center gap-1 border-b border-[var(--border)] last:border-b-0 ${first ? 'py-5' : ''}`}>
      <div className={`group relative flex-1 min-w-0 grid gap-x-6 gap-y-1 sm:grid-cols-[132px_minmax(0,1fr)_auto] items-baseline ${first ? '' : 'py-3.5'}`}>
        <p className={`text-[13px] ${hot ? 'font-medium text-[var(--danger)]' : 'text-[var(--text-dim)]'} ${again ? 'sr-only sm:not-sr-only sm:invisible' : ''}`}>{reason(r, j, f, w.why)}</p>
        <div className="min-w-0">
          <h2 title={line.short && line.title} className={`[overflow-wrap:anywhere] ${first ? 'text-[19px] sm:text-[21px] leading-[1.25] font-semibold tracking-[-0.01em]' : 'text-[14.5px] font-medium'}`}>{line.short ?? line.title}</h2>
          <p className={`mt-0.5 text-[var(--text-dim)] [overflow-wrap:anywhere] ${first ? 'text-[14.5px]' : 'text-[13.5px]'}`}>{line.why}</p>
        </div>
        {first
          ? <Primary className="mt-3 sm:mt-0 !h-[44px] sm:!h-[38px] !px-5 justify-self-start self-center" {...out(w, line)}>{line.action}</Primary>
          // The whole line can be pressed; the button is what it is called.
          : <button type="button" {...out(w, line)} className={`justify-self-start self-center inline-flex items-center gap-1.5 min-h-[28px] text-[14px] font-medium text-[var(--accent-text)] whitespace-nowrap rounded-[6px] group-hover:underline underline-offset-2 before:absolute before:inset-0 before:content-[''] before:rounded-[8px] focus-visible:outline-none focus-visible:before:outline focus-visible:before:outline-2 focus-visible:before:outline-[var(--focus-ring)]`}>{line.action}<ArrowRight aria-hidden size={15} /></button>}
      </div>
      {drop
        ? <button type="button" onClick={drop} aria-label={tx('Not now: {{name}}', { name: line.title })} title={tx('Not now')} className={`shrink-0 w-11 h-11 sm:w-8 sm:h-8 grid place-items-center rounded-[7px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><X aria-hidden size={16} /></button>
        : <span aria-hidden className="shrink-0 w-0 sm:w-8" />}
    </li>
  )
}

const Fold = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <details className="group/fold border-t border-[var(--border)]">
    <summary className={`list-none cursor-pointer flex items-center gap-1.5 min-h-[44px] text-[14px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`}><ChevronRight aria-hidden size={14} className="transition-transform group-open/fold:rotate-90" />{title}</summary>
    <div className="pb-5">{children}</div>
  </details>
)

export default function TodayPage({ data, actions }: SectionProps) {
  const tx = useTx(), r = useR(), j = useJ(), { s } = useS(), { f } = useF(), lang = wsLocale(), { can } = useAccess()
  const all = useProjects(), issues = useIssues(), last = useLastBackup(), { lists, seeded } = useChecklists()
  const example = examplesIn(all)[0], own = useMemo(() => all.filter((p) => !p.example && !p.archived), [all])
  // The example shows its lines here only while there is nothing else: they never mix with real ones.
  const alone = !!example && !all.some((p) => !p.example), projects = useMemo(() => (alone ? all : own), [alone, all, own])
  const { steps, run, drop } = useNextSteps({ data, actions }, { limit: 40, own: true })
  const reads = useReads(projects), looking = useLooking(), [gone, setGone] = useState(loadSeen), [every, setEvery] = useState(false)
  const day = today(), away = useMemo(() => new Set(gone), [gone])
  const checks = useMemo(() => (seeded ? [] : myItems(lists, ME, day)).filter((i) => i.overdue && i.due).map((i) => ({ id: `${i.list}${i.id}`, text: i.text, due: i.due! })), [lists, seeded, day])
  useCopies()
  const watched = [...useFolders().values()], queue = useLines()
  const input = {
    projects, folders: watched.map((w) => ({ id: w.id, folder: w.folder, files: can('version.upload') ? pendingOf(w, all, queue) : [] })), versions: reads.versions, issues: issues ?? [], steps, checks, gone: away, day, me: loadPerson(), copied: (p: Project, who: string) => lastTaken(p.deliveries.map((d) => d.id), who),
    backup: { due: !alone && backupDue(last, [...own, ...(issues ?? []).filter((i) => i.projectId !== example?.id)], Date.now(), FIRST_COPY_DAYS), last },
  }
  const list = waiting(input), checked = checkedOf(input, reads.clashes), now = projects.filter((p) => looking.has(p.id)), unsearched = checked.unsearched.filter((p) => !looking.has(p.id)), moved = unsearched.filter((p) => reads.clashes.get(p.id)?.elsewhere), never = unsearched.filter((p) => !moved.includes(p)), reading = !issues || reads.left > 0 || watched.some((w) => w.state === 'starting'), blocked = !!issues && (issuesBlocked() || reads.versions.some((v) => v.state === 'unread'))
  // Until the example is whole it is still the first day: its project appears with the first of its two versions.
  const making = useExampleRun().state === 'working', first = !all.length || making
  const samples = showsSamples(data), account = samples ? [] : attentionItems(data, actions, tx)
  useCameBack(!reading)
  // A cross is easy to press by mistake, and what goes away here does not come back alone.
  const [dropped, setDropped] = useState<{ ids: string[]; title: string } | null>(null)
  const put = (next: string[]): void => { try { localStorage.setItem(SEEN, JSON.stringify(next)) } catch { /* it comes back next time */ } setGone(next) }
  const dropOf = (w: Wait): (() => void) | undefined => (w.about === 'version' ? () => { const ids = [w.read, ...(w.also ?? [])].map((v) => v.d.id); put([...ids, ...loadSeen()].slice(0, MAX_SEEN)); setDropped({ ids, title: lineOf(w, { r, j, f, tx, lang, run }).title }) } : w.about === 'folder' ? () => void notThese(w.project!.id, w.files) : w.about === 'step' ? () => drop(w.step) : undefined)
  const shown = every ? list : list.slice(0, SHOW), n = (said: string, k: number): string => many(said, k, lang)
  const upload = can('version.upload')
  // The last thing that came in was from the site: then it goes before what the models ask.
  const [siteFirst, setSiteFirst] = useState(false), site = siteOn && !first && !blocked && <Suspense fallback={null}><SiteToday projects={projects} onFirst={setSiteFirst} className={siteFirst ? 'mb-7' : 'mt-7'} /></Suspense>

  return (
    <div data-testid="today-page">
      <Head title={tx('Today')} sub={!making && !blocked && (first || !reading) && list.length > 0 ? (list.length === 1 ? r('One thing waits for you.') : r('{{n}} things wait for you.', { n: fmtInt(list.length) })) : undefined}
        action={<>
          {upload && !first && !alone && <NewVersion quiet={list.length > 0 || reading} />}
          <Pop label={tx('More')} align="end" width={240} button={({ open, toggle, ref }) => <button ref={ref} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={toggle} className={`inline-flex items-center gap-1.5 h-[44px] sm:h-[34px] px-3 rounded-[8px] border border-[var(--border)] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}>{tx('More')}<ChevronDown aria-hidden size={14} /></button>}>
            {(close) => <div className="py-1.5">
              {(issues ?? []).some(isOpen) && <MenuItem onClick={() => { close(); pasteAnswer() }}>{s('Paste an answer')}</MenuItem>}
              <MenuItem onClick={() => { close(); actions.go('projects') }}>{tx('Projects')}</MenuItem>
              {upload && <MenuItem onClick={() => { close(); actions.go('files') }}>{tx('Add files')}</MenuItem>}
              {upload && <MenuItem onClick={() => { close(); actions.newJob() }}>{tx('Run a cloud job')}</MenuItem>}
            </div>}
          </Pop>
        </>} />
      {/* Of the account, not of a project: no credits, a job that failed. */}
      {account.map((a) => <Banner key={a.title} tone={a.tone} title={a.title} action={<Quiet onClick={a.run}>{a.action}</Quiet>}>{a.detail}</Banner>)}
      {alone && !first && <ExampleBar project={example} />}
      {blocked && <Banner tone="warn" title={r('This browser does not let us read what is kept here')}>{r('What is waiting cannot be known. A private window or its settings may be the reason.')}</Banner>}

      {siteFirst && site}
      {list.length > 0 && !making && <ol aria-label={r('What is waiting')} data-testid="today-list" data-tour="today-list">{shown.map((w, i) => <Row key={w.id} w={w} first={i === 0} again={i > 0 && shown[i - 1].why === w.why} line={lineOf(w, { r, j, f, tx, lang, run })} drop={dropOf(w)} />)}</ol>}
      <div role="status" className="empty:hidden flex flex-wrap items-center gap-x-3 pt-3 text-[13.5px] text-[var(--text-dim)]">{dropped && gone.includes(dropped.ids[0]) && <><span className="min-w-0 [overflow-wrap:anywhere]">{r('Taken out of Today: {{name}}. It is still in its project.', { name: dropped.title })}</span><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { put(loadSeen().filter((x) => !dropped.ids.includes(x))); setDropped(null) }}>{r('Undo')}</Quiet></>}</div>
      {first && upload && <div className={list.length && !making ? 'mt-10' : ''}><FirstTime /></div>}
      {list.length > shown.length && <Quiet className="mt-3 !h-[44px] sm:!h-[34px]" onClick={() => setEvery(true)}>{r('Show more ({{n}})', { n: fmtInt(list.length - shown.length) })}</Quiet>}
      {!first && reading && list.length === 0 && <Skeleton rows={3} />}
      {!first && !reading && list.length === 0 && !blocked && <p className="py-3 text-[19px] sm:text-[21px] font-semibold tracking-[-0.01em]">{r('You have nothing pending.')}</p>}

      {!siteFirst && site}

      {!first && !blocked && <div role="status" className="mt-5 mb-10 max-w-[72ch] space-y-1 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]" data-testid="today-checked" data-tour="today-checked">
        {reading
          ? <p>{reads.left > 0 && reads.total ? r('Looking at the versions: {{n}} of {{of}}', { n: fmtInt(reads.total - reads.left), of: fmtInt(reads.total) }) : r('Looking at your projects…')}</p>
          : <>
            <p>{r('Looked at now, {{time}}, in this browser:', { time: (reads.at ?? new Date()).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) })} {and([n(r('the current version of {{n}} model/the current versions of {{n}} models'), checked.versions), ...(reads.cleared ? [] : [n(r('{{n}} open issue/{{n}} open issues'), checked.issues)]), r('your tasks and reviews')], lang)}.</p>
            {now.length > 0 && <p>{r('Looking for clashes in {{list}}…', { list: listed(now.map((p) => p.name), r, lang) })}</p>}
            {never.length > 0 && <p>{r('Not known: clashes were not looked for with the current versions of {{list}}.', { list: listed(never.map((p) => p.name), r, lang) })}</p>}
            {moved.length > 0 && <p>{r('Not known: a model was put in another place after looking for clashes in {{list}}.', { list: listed(moved.map((p) => p.name), r, lang) })}</p>}
            {checked.uncompared.length > 0 && <p>{r('Not known: what is new in {{list}}.', { list: listed(checked.uncompared.map((v) => versionTitle(r, v.project, v.d)), r, lang) })}</p>}
            {watched.filter((w) => w.state === 'off' || w.state === 'gone').map((w) => <p key={w.id}>{f('Not known: what has arrived in “{{folder}}”, of {{project}}. It is not being watched.', { folder: w.folder, project: all.find((p) => p.id === w.id)?.name ?? '' })} <button type="button" onClick={() => { if (w.state === 'off') void goOn(w.id); else openWorkspace(`projects/${w.id}`) }} className={`min-h-[44px] sm:min-h-[24px] text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{w.state === 'off' ? f('Go on') : tx('Open')}</button></p>)}
            {checked.away > 0 && <p>{n(r('{{n}} version put away by you./{{n}} versions put away by you.'), checked.away)} <button type="button" onClick={() => put(gone.filter((id) => !reads.versions.some((v) => v.d.id === id)))} className={`min-h-[44px] sm:min-h-[24px] text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{r('Show them again')}</button></p>}
          </>}
      </div>}

      {!samples && <div className="mb-8 empty:hidden"><RunningJobs data={data} /></div>}
      {first && <div className="mt-10"><Fold title={tx('Get set up')}><SetupChecklist actions={actions} plan={data.account.plan} quiet /></Fold></div>}
      {example && !alone && <ExampleBar project={example} small />}
    </div>
  )
}

/** Three names and how many more. */
const listed = (l: readonly string[], r: Rt, lang: string): string => (l.length > 3 ? and([...l.slice(0, 3), r('{{n}} more', { n: fmtInt(l.length - 3) })], lang) : and(l, lang))
