// Today, with the round on: what is waiting for me, and where do I start?
// One list for every project, the most urgent first (./today), each line with
// its reason and a way to the exact place. Only what is the person's own.

import { Fragment, Suspense, useMemo, useState, type ReactNode } from 'react'
import { ownOnly, tagOf } from '../../../../lib/workspace/share/number'
import { ArrowRight, ChevronRight, X } from 'lucide-react'
import { useNextSteps, withMore, words } from '../../NextSteps'
import type { SectionProps } from '../../registry'
import { useAccess } from '../../roles'
import { Banner, Dialog, Head, Primary, Quiet, Skeleton, fmtInt } from '../../ui'
import { page } from '../../page'
import { useTx, wsLocale } from '../../i18n'
import { MenuItem } from '../../Pop'
import More from '../../clean/More'
import ProjectCards, { byNeed, useStandings } from '../../clean/ProjectCards'
import { useW } from '../../clean/strings'
import FirstSteps from '../../clean/FirstSteps'
import { firstSteps, hasTold, isAway, putAway, showsFirst, withOthers } from '../../../../lib/workspace/first-steps'
import { dayText, shortDay } from '../../dates'
import { myItems } from '../../../../lib/workspace-workflows/checklists'
import { examplesIn } from '../../../../lib/workspace/example/example'
import { issuesBlocked, useIssues } from '../../../../lib/workspace/issues/store'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { isOpen, type Issue } from '../../../../lib/workspace/issues/model'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import { backupDue, FIRST_COPY_DAYS, useLastBackup } from '../../../../lib/workspace/projects/last-backup'
import { hasIt, mayChange, mayRules, useTogether } from '../../../../lib/workspace/live/together'
import NotHere from '../../together/NotHere'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { previous, streamOf, type Project } from '../../../../lib/workspace/projects/model'
import { people } from '../../../../lib/workspace/round-send/person'
import { lastTaken, useCopies } from '../../../../lib/workspace/round-send/copied'
import { personKey } from '../../../../lib/workspace/round-send/person'
import { nextTells } from '../../../../lib/workspace/round-send/answers'
import { and, sendT } from '../../../../lib/workspace/round-send/strings'
import { newsText } from '../../../../lib/workspace/round-send/news'
import { ME, openWorkspace, today, useChecklists } from '../MyChecklist'
import { RunningJobs, attentionItems } from '../Overview'
import { showsSamples } from '../../sample-data'
import { onlyHereText, useJ, type Jt } from '../projects/strings'
import { asksText, cut, versionTitle } from './asks-text'
import { useLooking } from './clash/session'
import { reviewPath } from './asks'
import { messagePath } from './send/message-path'
import { answerIssue, pasteAnswer } from './send/paste'
import { useS } from './send/strings'
import { leaving, useCameBack } from './came-back'
import FirstTime, { ExampleBar } from './FirstTime'
import { startExample, useExampleRun } from './example-run'
import { arrivedText, MANY, namesText } from './folder/Folder'
import { useF, type Ft } from './folder/strings'
import { add, goOn, notThese, pendingOf, useFolders } from './folder/watch'
import NewVersion from './NewVersion'
import { useLines } from './session'
import { changedPath, roundPath } from './view'
import { useReads, type VersionRead } from './reads'
import { optionsPath } from './options/path'
import { useO, type Ot } from './options/strings'
import { nameText } from './options/words'
import { useWork } from '../../work/useWork'
import { useExtras, usePersonName, withoutSamples } from '../all-work/data'
import { workPath } from '../all-work/address'
import { isLate, isOpen as openTask } from '../../../../lib/workspace/work/model'
import { deliveryKey, NONE, workKeys } from '../../../../lib/workspace/work/work-all'
import { useAllRules } from '../../../../lib/workspace/rules/company'
import { many, useR, type Rt } from './strings'
import { asideOfIssue, chainText } from './words'
import Cover from '../../../covers/Cover'
import type { CoverOf } from '../../../../lib/covers/recipes'
import Changed from '../../kit/seen/Changed'
import { checkedOf, looksOf, pendingAnswer, togetherOf, untoldOf, waiting, type Wait, type Why } from './today'
import type { Block } from '../../../../lib/workspace/theirs/arrange'
import { useTh } from '../../theirs/strings'
import { Folded, useToday } from '../ours/Folded'

const Arrange = page(() => import('../ours/Arrange'))
const FromCompany = page(() => import('../company/FromCompany'))
const AsksToday = page(() => import('./ask/AsksToday'))
const ThisWeek = page(() => import('../all-work/ThisWeek'), true)
const PinnedFigures = page(() => import('../../figures/Pinned'))
const InTheWay = page(() => import('../build/people/TodayLine'))
const SiteToday = page(() => import('../site/SiteToday'))
const siteOn = isSiteOn()
const SEEN = 'ifc:workspace-rounds-seen', MAX_SEEN = 300
const loadSeen = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(SEEN) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [] } catch { return [] } }
/** The first look shows these; the rest is one click away, and the number is said. */
const SHOW = 5
/** And of the projects, these. */
const CARDS = 8
/** The copy that is missing goes last, and is never behind "Show more": without it something can be lost. */
export const firstOf = <T extends { why: Why }>(list: readonly T[]): T[] => { const l = list.slice(0, SHOW), b = list.find((w) => w.why === 'backup'); return b && !l.includes(b) ? [...l.slice(0, -1), b] : l }
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'

/** The total can stay as it was when a version comes: what it brought is said first. */
const newestNews = (l: readonly VersionRead[], say: (v: VersionRead) => string): string => { const v = [...l].filter((x) => x.news?.length).sort((a, b) => b.d.at.localeCompare(a.d.at))[0]; return v ? say(v) : '' }
const reason = (r: Rt, j: Jt, f: Ft, o: Ot, w: Why): string => {
  switch (w) {
    case 'late': return r('Overdue')
    case 'today': return j('Due today')
    case 'question': return r('Asked to you')
    case 'again': return r('It is still there')
    case 'returned': return r('Sent back to you')
    case 'look': return r('They ask you to look')
    case 'reply': case 'unsent': return r('To send')
    case 'silent': return r('No answer')
    case 'back': return r('Fails again')
    case 'half': return r('Half done')
    case 'approval': return r('Your approval')
    case 'choose': return o('To choose')
    case 'wrong': return r('To put right')
    case 'arrived': return f('Just arrived')
    case 'review': return r('To review')
    case 'said': return r('Said to be done')
    case 'compare': return r('Not compared')
    case 'backup': return r('No copy')
  }
}

const names = (l: readonly Issue[]): string => l.slice(0, 2).map((i) => `${tagOf(i)}${i.title}`).join(' · ') + (l.length > 2 ? '…' : '')

/** Who has them: a line that says "overdue" and not whose they are sends somebody to look for it. */
const whose = (l: readonly Issue[]): string => { const all = people(l.filter((i) => i.assignee.trim())).map((x) => x.who); return all.slice(0, 3).join(', ') + (all.length > 3 ? ` +${all.length - 3}` : '') }

interface Line { /** What its picture and its three marks tell: then the words do not say it again. */ seen?: VersionRead; title: string; /** When it is too long to be read at a glance. */ short?: string; why: string; action: string; run: () => void }
function lineOf(w: Wait, o: { r: Rt; w: Jt; j: Jt; f: Ft; tx: ReturnType<typeof useTx>; lang: string; o: Ot; run: (s: Extract<Wait, { about: 'step' }>['step']) => void }, first = false): Line {
  const { r, j, f, tx, lang } = o, n = (said: string, k: number): string => many(said, k, lang), open = tx('Open')
  switch (w.about) {
    case 'issues': case 'answers': {
      const one = w.issues.length === 1, id = w.project?.id, to = one || w.about === 'answers' && w.what !== 'done' ? `issues/${w.issues[0].guid}` : `issues?${w.about === 'answers' ? `these=${w.issues.map((i) => i.guid).join()}&` : w.why === 'late' ? 'tab=overdue&' : ''}${id ? `project=${encodeURIComponent(id)}` : ''}`
      const what = w.about === 'issues' ? (w.why === 'late' ? n(r('{{n}} overdue issue/{{n}} overdue issues'), w.issues.length) : n(r('{{n}} issue due today/{{n}} issues due today'), w.issues.length))
        : w.what === 'question' ? n(r('{{n}} question about an issue/{{n}} questions about issues'), w.issues.length) : w.what === 'not-mine' ? n(r('{{n}} issue that is not theirs/{{n}} issues that are not theirs'), w.issues.length) : n(r('{{n}} issue said to be done/{{n}} issues said to be done'), w.issues.length)
      const beside = w.about === 'issues' && w.aside ? [...new Set(w.issues.map((i) => asideOfIssue(r, w.project, i)))].join(', ') : ''
      // One alone is said by its name: what, where, whose and since when.
      if (one && w.about === 'issues' && !w.also) return { title: w.issues[0].title, why: [w.project?.name ?? r('Without a project'), beside, whose(w.issues), w.why === 'late' && w.issues[0].due && r('since {{date}}', { date: shortDay(w.issues[0].due) })].filter(Boolean).join(' · '), action: open, run: () => openWorkspace(to) }
      const note = w.about === 'answers' && one ? pendingAnswer(w.issues[0], w.project)?.note : ''
      return { title: [w.project?.name ?? r('Without a project'), w.about === 'answers' && w.who].filter(Boolean).join(' · '), why: [what, beside, w.about === 'issues' && w.why === 'late' && w.issues[0].due && r('since {{date}}', { date: shortDay(w.issues[0].due) }), w.about === 'issues' && whose(w.issues), names(w.issues), w.about === 'issues' && !!w.also && n(r('{{n}} more overdue, that looks fixed or has an answer/{{n}} more overdue, that look fixed or have an answer'), w.also), note && `“${note}”`].filter(Boolean).join(' · '), action: open, run: () => (w.about === 'answers' && w.what !== 'done' ? answerIssue(w.issues[0].guid) : openWorkspace(to)) }
    }
    // Their message in Send says it: copying it is telling them.
    case 'again': return { title: [w.project?.name, w.who].filter(Boolean).join(' · '), why: [many(r('{{n}} issue they said was done is still in {{label}}/{{n}} issues they said were done are still in {{label}}'), w.issues.length, lang, { label: w.label }), names(w.issues)].join(' · '), action: open, run: () => openWorkspace(messagePath(w.issues[0], w.project) ?? `issues/${w.issues[0].guid}`) }
    // One message has all of it, of every project: it is written from Team.
    case 'unsent': return { title: w.who, why: [listed(w.projects.map((p) => p.name), r, lang), w.looks.length > 0 && n(r('{{n}} delivery you ask them to look at/{{n}} deliveries you ask them to look at'), w.looks.length), w.issues.length > 0 && n(r('{{n}} issue you gave them/{{n}} issues you gave them'), w.issues.length), names(w.issues)].filter(Boolean).join(' · '), action: o.w('Write to them'), run: () => openWorkspace(`team?write=${encodeURIComponent(personKey(w.who))}`) }
    case 'silent': return { title: [w.project?.name, w.who].filter(Boolean).join(' · '), why: [n(r('{{n}} issue without an answer/{{n}} issues without an answer'), w.issues.length), r('you copied the message {{n}} days ago', { n: w.days }), names(w.issues)].join(' · '), action: open, run: () => openWorkspace(messagePath(w.issues[0], w.project) ?? `issues/${w.issues[0].guid}`) }
    // Its message is in Send, with those of everybody.
    case 'replies': return { title: [w.project?.name, w.who].filter(Boolean).join(' · '), why: [w.passed > 0 && n(r('{{n}} issue is theirs now, and they do not know yet/{{n}} issues are theirs now, and they do not know yet'), w.passed), w.issues.length > w.passed && n(r('{{n}} reply of yours not copied yet/{{n}} replies of yours not copied yet'), w.issues.length - w.passed), names(w.issues)].filter(Boolean).join(' · '), action: open, run: () => openWorkspace(messagePath(w.issues[0], w.project) ?? `issues/${w.issues[0].guid}`) }
    case 'version': {
      const { d, project, state } = w.read, all = [w.read, ...(w.also ?? [])], far = all.find((v) => v.moved)?.moved, moved = far && r('The whole model moved {{d}} m', { d: far.toLocaleString(lang, { maximumFractionDigits: 2 }) })
      // How many things and of whom, and last what came: a long name of a wall hid the rest. Which ones they are is what its review tells, one by one.
      const newest = [...all].filter((x) => x.marks && x.news?.length).sort((a, b) => b.d.at.localeCompare(a.d.at))[0], seen = first ? newest : undefined
      const parts = [...new Set(all.map((v) => chainText(r, project, v.d)).filter(Boolean))]
      if (all.length > 1) return { seen, title: project.name, short: cut(project.name), why: [n(o.w('{{n}} thing to decide/{{n}} things to decide'), togetherOf(all).left), moved && [chainText(r, project, all.find((v) => v.moved)!.d), moved].filter(Boolean).join(': '), listed(parts, r, lang), !seen && newestNews(all, (v) => `${chainText(r, project, v.d)} ${v.d.label}: ${newsText(v.news!, (t, x) => sendT(lang, t, x), lang)}`)].filter(Boolean).join(' · '), action: tx('Review'), run: () => openWorkspace(reviewPath(project.id, d.id)) }
      const why = state === 'stale' ? r('It has to be compared again') : state === 'other' ? r('One of its versions looks like another building') : state === 'lost' ? r('What was kept of it is no longer in this browser') : state === 'none' ? (previous(project, d.id) ? r('It was never compared with the version before in this browser') : r('Its review is not in this browser: what there is to decide is not known')) : [moved, w.why === 'review' || w.why === 'back' ? n(o.w('{{n}} thing to decide/{{n}} things to decide'), togetherOf(all).left) : asksText(r, lang, w.asks, w), !seen && w.read.news && newsText(w.read.news, (t, v) => sendT(lang, t, v), lang)].filter(Boolean).join(' · ')
      return { seen, title: versionTitle(r, project, d), short: versionTitle(r, { ...project, name: cut(project.name) }, d), why, action: w.why === 'half' ? r('Go on') : w.why === 'wrong' || w.why === 'compare' ? open : tx('Review'), run: () => openWorkspace(state === 'lost' ? roundPath(project.id, d.id) : reviewPath(project.id, d.id)) }
    }
    case 'folder': return { title: arrivedText(f, w, w.files), why: [w.project!.name, w.files.length > 1 && namesText(w.files)].filter(Boolean).join(' · '), action: w.files.length > MANY ? open : w.files.length === 1 ? f('Add it') : f('Add them'), run: () => { if (w.files.length > MANY) openWorkspace(`projects/${w.project!.id}`); else void add(w.project!.id, w.files) } }
    // "Due today" is already the reason of the line.
    case 'step': { const said = withMore(words(tx, j, w.step), w.step, j); return { ...said, why: w.why === 'today' && said.why === j('Due today') ? '' : said.why, run: () => o.run(w.step) } }
    case 'check': return { title: w.text, why: tx('Overdue: {{date}}', { date: dayText(w.due) }), action: open, run: () => openWorkspace('workflows/checklists') }
    case 'tasks': {
      const [x] = w.tasks, who = [...new Set(w.tasks.flatMap((q) => q.who))], names = who.slice(0, 3).join(', ') + (who.length > 3 ? ` +${who.length - 3}` : ''), since = r('since {{date}}', { date: shortDay(x.due) })
      return w.tasks.length === 1 ? { title: x.title, why: [w.project?.name, names, since].filter(Boolean).join(' · '), action: open, run: () => openWorkspace(workPath({ open: x.key, all: true })) }
        : { title: w.project?.name ?? r('Without a project'), why: [n(o.w('{{n}} late task/{{n}} late tasks'), w.tasks.length), since, names].filter(Boolean).join(' · '), action: open, run: () => openWorkspace(workPath({ filter: { late: true, project: w.project?.id ?? NONE }, all: true })) }
    }
    case 'look': {
      const x = w.look, note = cut(x.note.replace(/\s+/g, ' ').trim(), 90), title = x.project && x.delivery ? versionTitle(r, x.project, x.delivery) : x.name
      return { title, why: [x.by, x.what === 'rules' && x.why === 'look' && r('rules to approve'), note && `«${note}»`, x.due && r('for {{date}}', { date: shortDay(x.due) })].filter(Boolean).join(' · '), action: open, run: () => openWorkspace(x.what === 'rules' ? `rules/library?set=${encodeURIComponent(x.id)}` : workPath({ open: deliveryKey(x.id), all: true })) }
    }
    case 'options': { const many2 = w.versions.length > 1, list = and(w.versions.map((d) => nameText(r, w.project, streamOf(d))), lang); return { title: [w.project.name, chainText(r, w.project, { stream: w.stream })].filter(Boolean).join(' · '), why: many2 ? o.o('{{list}} are waiting for a decision', { list }) : o.o('{{option}} is waiting for a decision', { option: list }), action: o.o('Decide'), run: () => openWorkspace(optionsPath(w.project.id, w.stream)) } }
    case 'backup': return { title: j('Back up your projects and issues'), why: `${onlyHereText(j)} ${w.last ? j('Last backup: {{date}}.', { date: new Date(w.last).toLocaleDateString(lang) }) : j('No backup yet.')}`, action: open, run: () => openWorkspace('projects?backup=1') }
  }
}

/** What the line is about, to be recognised before it is read. The rest of the lines are of nothing that can be seen. */
function coverOf(w: Wait): CoverOf[] {
  if (w.about === 'version') { const { d, project } = w.read; return [...(w.also?.length ? [{ kind: 'project', project } as const] : previous(project, d.id) ? [{ kind: 'changes', project, delivery: d } as const] : []), { kind: 'version', project, delivery: d }] }
  if (w.about === 'options') return w.versions.slice(-1).map((d) => ({ kind: 'version', project: w.project, delivery: d }))
  if (w.about === 'look' && w.look.project && w.look.delivery) return [{ kind: 'version', project: w.look.project, delivery: w.look.delivery }]
  if (w.about === 'unsent' && !w.issues.length) return w.looks.slice(0, 1).map((x) => ({ kind: 'version', project: x.project, delivery: x.delivery }))
  if (w.about === 'unsent') return w.projects.slice(0, 1).map((project) => ({ kind: 'issue', project, issue: w.issues.find((i) => i.projectId === project.id) ?? w.issues[0] }))
  const i = 'issues' in w ? w.issues[0] : undefined, project = w.project
  return !project ? [] : i ? [{ kind: 'issue', project, issue: i }, { kind: 'project', project }] : w.about === 'folder' ? [{ kind: 'project', project }] : []
}
function Seen({ of: [a, ...rest], className, size = 'sm' }: { of: CoverOf[]; className: string; size?: 'sm' | 'md' }): JSX.Element | null { return a ? <Cover of={a} size={size} className={className} {...(rest.length ? { otherwise: <Seen of={rest} className={className} size={size} /> } : {})} /> : null }

/** The way out of a line, which remembers it. */
const out = (w: Wait, line: Line) => ({ onClick: () => { leaving(w.id); line.run() }, 'aria-label': `${line.action}: ${line.title}` })

const isHot = (w: Why): boolean => w === 'late' || w === 'returned' || w === 'back' || w === 'again'
/** Whose it is: from its picture one goes to the project. */
const projectOf = (w: Wait): Project | undefined => (w.about === 'version' ? w.read.project : w.about === 'look' ? w.look.project : 'project' in w ? w.project : undefined)

/** Where to start, whole: its picture, what its version did, and what to do. The rest are one line each. */
function First({ w, line, says, hot, drop }: { w: Wait; line: Line; says: string; hot: boolean; drop?: () => void }) {
  const tx = useTx(), r = useR(), p = projectOf(w), v = line.seen, of: CoverOf[] = v ? [{ kind: 'changes', project: v.project, delivery: v.d }, ...coverOf(w)] : coverOf(w), name = line.short ?? line.title
  return (
    <li data-cover-card data-why={w.why} data-from={w.id} data-testid="today-first" className={`pb-6 pt-1 ${of.length ? 'grid gap-x-8 gap-y-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-center' : ''}`}>
      {of.length > 0 && <Seen of={of} size="md" className="!rounded-[12px]" />}
      <div className="min-w-0">
        <p className={`text-[13px] ${hot ? 'font-medium text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{says}</p>
        <h2 title={line.short && line.title} className="mt-0.5 text-[20px] leading-[1.25] font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">{p ? <button type="button" onClick={() => openWorkspace(`projects/${p.id}`)} className={`text-left hover:underline underline-offset-4 rounded-[6px] ${ring}`}>{name}</button> : name}</h2>
        {line.why && <p className="mt-1 text-[15px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{line.why}</p>}
        {v && <div className="mt-4">{w.about === 'version' && !!w.also?.length && <p className="text-[13px] font-medium">{chainText(r, v.project, v.d)} {v.d.label}</p>}<Changed marks={v.marks} step={v.step} onGo={(to) => openWorkspace(changedPath(v.project.id, v.d.id, to))} /></div>}
        <div className="mt-4 flex flex-wrap items-center gap-2"><Primary className="!h-[44px] sm:!h-[34px]" {...out(w, line)}>{line.action}</Primary>
          {drop && <button type="button" onClick={drop} aria-label={tx('Not now: {{name}}', { name: line.title })} className={`min-h-[44px] sm:min-h-[34px] px-3 rounded-[8px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}>{tx('Not now')}</button>}</div>
      </div>
    </li>
  )
}

function Row({ w, line, first, again, drop }: { w: Wait; line: Line; first: boolean; /** The same reason as the line above: it is not written twice. */ again: boolean; drop?: () => void }) {
  const tx = useTx(), r = useR(), j = useJ(), { f } = useF(), o = useO(), hot = isHot(w.why), pid = projectOf(w)?.id
  if (first) return <First w={w} line={line} says={reason(r, j, f, o, w.why)} hot={hot} drop={drop} />
  return (
    <li data-cover-card data-why={w.why} data-from={w.id} className="flex items-start sm:items-center gap-1">
      <div className="group relative flex-1 min-w-0 grid gap-x-6 gap-y-1 sm:grid-cols-[132px_minmax(0,1fr)_auto] items-start py-3">
        <p className={`text-[13px] sm:pt-[2px] ${hot ? 'font-medium text-[var(--danger)]' : 'text-[var(--text-dim)]'} ${again ? 'sr-only sm:not-sr-only sm:invisible' : ''}`}>{reason(r, j, f, o, w.why)}</p>
        <div className="min-w-0 flex gap-4">{pid ? <button type="button" aria-label={projectOf(w)!.name} title={projectOf(w)!.name} onClick={() => openWorkspace(`projects/${pid}`)} className={`relative z-[1] self-start rounded-[6px] empty:hidden ${ring}`}><Seen of={coverOf(w)} className="" /></button> : <Seen of={coverOf(w)} className="" />}<div className="min-w-0 flex-1">
          <h2 title={line.short && line.title} className="[overflow-wrap:anywhere] text-[15px] font-medium">{line.short ?? line.title}</h2>
          {line.why && <p title={line.why} className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere] line-clamp-2 sm:line-clamp-1">{line.why}</p>}
        </div></div>
        {/* The whole line can be pressed; the button is what it is called. */}
        <button type="button" {...out(w, line)} className={`justify-self-start self-center inline-flex items-center gap-1.5 min-h-[28px] text-[13px] font-medium text-[var(--accent-text)] whitespace-nowrap rounded-[6px] group-hover:underline underline-offset-2 before:absolute before:inset-0 before:content-[''] before:rounded-[8px] focus-visible:outline-none focus-visible:before:outline focus-visible:before:outline-2 focus-visible:before:outline-[var(--focus-ring)]`}>{line.action}<ArrowRight aria-hidden size={15} /></button>
      </div>
      {drop
        ? <button type="button" onClick={drop} aria-label={tx('Not now: {{name}}', { name: line.title })} title={tx('Not now')} className={`shrink-0 w-11 h-11 sm:w-[34px] sm:h-[34px] grid place-items-center rounded-[8px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><X aria-hidden size={16} /></button>
        : <span aria-hidden className="shrink-0 w-0 sm:w-[34px]" />}
    </li>
  )
}

export default function TodayPage({ data, actions }: SectionProps) {
  const tx = useTx(), r = useR(), j = useJ(), w = useW(), { s } = useS(), { f } = useF(), lang = wsLocale(), { can } = useAccess(), [setup, setSetup] = useState(() => new URLSearchParams(location.search).has('steps'))
  const all = useProjects(), issues = useIssues(), last = useLastBackup(), { lists, seeded } = useChecklists()
  const example = examplesIn(all)[0], own = useMemo(() => all.filter((p) => !p.example && !p.archived), [all])
  // The example shows its lines here only while there is nothing else: they never mix with real ones.
  const alone = !!example && !all.some((p) => !p.example), projects = useMemo(() => (alone ? all : own), [alone, all, own])
  const { steps, run, drop } = useNextSteps({ data, actions }, { limit: 40, own: true })
  const reads = useReads(projects), looking = useLooking(), [gone, setGone] = useState(loadSeen), [every, setEvery] = useState(false)
  const day = today(), away = useMemo(() => new Set(gone), [gone])
  const checks = useMemo(() => (seeded ? [] : myItems(lists, ME, day)).filter((i) => i.overdue && i.due).map((i) => ({ id: `${i.list}${i.id}`, text: i.text, due: i.due! })), [lists, seeded, day])
  const work = useWork({ sample: false }), keys = useMemo(() => workKeys(work.items), [work.items])
  const late = useMemo(() => withoutSamples(work.items, all).filter((i) => i.kind === 'task' && openTask(i) && isLate(i, day) && i.assignees.length > 0 && !i.assignees.includes(work.me)).map((i) => { const id = i.projectId ?? i.links.find((l) => l.type === 'project')?.id; return { key: keys.get(i.n) ?? '', title: i.title, who: i.assignees, due: i.due!, ...(id ? { projectId: id } : {}) } }), [work.items, work.me, all, day, keys])
  // The rules of the company that wait for a yes, only for whoever can say it.
  const signs = (useTogether(), mayRules()), library = useAllRules(usePaidLive()), sets = useMemo(() => (signs ? library : []), [signs, library])
  const [me] = usePersonName(), extras = useExtras(projects.map((p) => p.id).join('|')), looks = useMemo(() => looksOf({ me, projects, handover: extras?.handover ?? new Map(), sets }), [me, projects, extras, sets])
  useCopies()
  const live = usePaidLive(), watched = [...useFolders().values()], queue = useLines()
  const input = {
    projects, folders: watched.map((w) => ({ id: w.id, folder: w.folder, files: can('version.upload') && mayChange(w.id) ? pendingOf(w, all, queue) : [] })), versions: reads.versions, issues: issues ?? [], steps, checks, tasks: late, looks, tells: untoldOf({ me, projects, handover: extras?.handover ?? new Map(), told: (key, who) => lastTaken([key], who) }), gone: away, day, me, copied: (p: Project, who: string) => lastTaken(p.deliveries.map((d) => d.id), who),
    backup: { due: !alone && backupDue(last, ownOnly([...own, ...(issues ?? []).filter((i) => i.projectId !== example?.id)]), Date.now(), FIRST_COPY_DAYS), last },
  }
  const list = waiting(input).filter((x) => !((x.about === 'replies' || x.about === 'unsent') && (x.about === 'unsent' ? x.projects : [x.project]).every((p) => !!p && hasIt(p.id, x.who)))), checked = checkedOf(input, reads.clashes), now = projects.filter((p) => looking.has(p.id)), unsearched = checked.unsearched.filter((p) => !looking.has(p.id)), moved = unsearched.filter((p) => reads.clashes.get(p.id)?.elsewhere), never = unsearched.filter((p) => !moved.includes(p)), reading = !issues || reads.left > 0 || watched.some((w) => w.state === 'starting'), blocked = !!issues && (issuesBlocked() || reads.versions.some((v) => v.state === 'unread'))
  // Until the example is whole it is still the first day: its project appears with the first of its two versions.
  const making = useExampleRun().state === 'working', first = !all.length || making
  const samples = showsSamples(data), bareJob = !!data.own, account = samples ? [] : attentionItems(data, actions, tx)
  useCameBack(!reading)
  // A cross is easy to press by mistake, and what goes away here does not come back alone.
  const [dropped, setDropped] = useState<{ ids: string[]; title: string } | null>(null)
  const put = (next: string[]): void => { try { localStorage.setItem(SEEN, JSON.stringify(next)) } catch { /* it comes back next time */ } setGone(next) }
  const dropOf = (w: Wait): (() => void) | undefined => (w.about === 'version' ? () => { const ids = [w.read, ...(w.also ?? [])].map((v) => v.d.id); put([...ids, ...loadSeen()].slice(0, MAX_SEEN)); setDropped({ ids, title: lineOf(w, said).title }) } : w.about === 'options' ? () => { const ids = w.versions.map((d) => d.id); put([...ids, ...loadSeen()].slice(0, MAX_SEEN)); setDropped({ ids, title: lineOf(w, said).title }) } : w.about === 'folder' ? () => void notThese(w.project!.id, w.files) : w.about === 'step' ? () => drop(w.step) : undefined)
  const shown = every ? list : firstOf(list), n = (said: string, k: number): string => many(said, k, lang)
  const said = { r, w, j, f, tx, lang, run, o: useO() }, upload = can('version.upload'), standings = useStandings(projects, reads)
  // What is over it already has its picture and its way in: it is not said twice.
  const here = new Set(making ? [] : shown.flatMap((w) => projectOf(w)?.id ?? [])), cards = standings.filter(({ p }) => !here.has(p.id))
  const unknown = never.length + moved.length + checked.uncompared.length + watched.filter((x) => x.state === 'off' || x.state === 'gone').length
  // The last thing that came in was from the site: then it goes before what the models ask.
  // What somebody new has not done yet, and what is with others while nothing waits here.
  const [away2, setAway2] = useState(isAway), sent = useMemo(() => withOthers({ projects: own, issues: issues ?? [], me }).filter(isOpen), [own, issues, me]), known = firstSteps({ projects: own, issues: issues ?? [], tasks: withoutSamples(work.items, all), me, meIn: work.me, told: hasTold() }), newest = own.flatMap((p) => p.deliveries.map((d) => ({ p, d }))).sort((a, b) => b.d.at.localeCompare(a.d.at))[0]
  const steps1 = { steps: known, go: { bring: () => actions.go('projects'), ...(newest ? { give: () => openWorkspace(reviewPath(newest.p.id, newest.d.id)) } : {}), tell: () => openWorkspace(sent.length ? `team?write=${encodeURIComponent(personKey(sent[0].assignee))}` : 'team') } }
  // What was asked between people of the company is a list of its own: ./ask/AsksToday.
  const [arranging, setArranging] = useState(false), { t: th } = useTh()
  const [asks, setAsks] = useState(0), waits = list.length + asks
  const [siteFirst, setSiteFirst] = useState(false), places = useToday(siteFirst), site = siteOn && !first && !blocked && <Suspense fallback={null}><SiteToday projects={projects} onFirst={setSiteFirst} className={siteFirst ? 'mb-7' : 'mt-7'} /></Suspense>

  // Each block of the page. Its place is of the person, or of the company, or ours (theirs/arrange).
  const parts: Record<Block, ReactNode> = {
    asks: !blocked && <Suspense fallback={null}><AsksToday projects={own} onCount={setAsks} /></Suspense>,
    site,
    way: !first && !alone && !blocked && siteOn && <Suspense fallback={null}><InTheWay projects={own} className="mt-9" /></Suspense>,
    graphs: !blocked && siteOn && <Suspense fallback={null}><PinnedFigures where="today" className="mt-9" /></Suspense>,
    week: !first && !alone && !blocked && <Suspense fallback={null}><ThisWeek className="mt-9" /></Suspense>,
    projects: !first && !blocked && standings.length > 0 && <section aria-label={tx('Projects')} className="mt-10">
        {cards.length > 0 && <h2 className="mb-3 text-[15px] font-semibold">{here.size ? w('The other projects') : tx('Projects')}</h2>}
        {cards.length > 0 && <ProjectCards list={[...cards].sort(byNeed).slice(0, CARDS)} />}
        {cards.length > CARDS && <Quiet className="mt-5 !h-[44px] sm:!h-[34px]" onClick={() => actions.go('projects')}>{w('All the projects ({{n}})', { n: fmtInt(standings.length) })}</Quiet>}
        {/* Somebody would find out the day they sit at another computer. */}
        {!live && own.length > 0 && <p data-testid="only-here" className="mt-5 text-[13px] text-[var(--text-dim)]">{r('These projects are only in this browser: from another computer you will not see them.')} <button type="button" onClick={() => actions.go('team')} className={`min-h-[44px] sm:min-h-[28px] text-left text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{w('Work on a project with a colleague')}</button></p>}
      </section>,
    waits: <>
      {list.length > 0 && !making && <ol aria-label={r('What is waiting')} data-testid="today-list" data-tour="today-list">{shown.map((w, i) => <Row key={w.id} w={w} first={i === 0} again={i > 0 && shown[i - 1].why === w.why} line={lineOf(w, said, i === 0)} drop={dropOf(w)} />)}</ol>}
      <div role="status" className="empty:hidden flex flex-wrap items-center gap-x-3 pt-3 text-[13px] text-[var(--text-dim)]">{dropped && gone.includes(dropped.ids[0]) && <><span className="min-w-0 [overflow-wrap:anywhere]">{r('Taken out of Today: {{name}}. It is still in its project.', { name: dropped.title })}</span><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { put(loadSeen().filter((x) => !dropped.ids.includes(x))); setDropped(null) }}>{r('Undo')}</Quiet></>}</div>
      {first && !blocked && !making && siteOn && <Suspense fallback={null}><InTheWay projects={own} className="mt-7" /></Suspense>}
      {first && !blocked && !making && <Suspense fallback={null}><ThisWeek className="mt-7 mb-10" /></Suspense>}
      {first && <Suspense fallback={null}><FromCompany /></Suspense>}
      {first && upload && <div className={list.length && !making ? 'mt-10' : ''}><FirstTime /></div>}
      {list.length > shown.length && <Quiet className="mt-3 !h-[44px] sm:!h-[34px]" onClick={() => setEvery(true)}>{r('Show more ({{n}})', { n: fmtInt(list.length - shown.length) })}</Quiet>}
      {!first && reading && list.length === 0 && <Skeleton rows={3} />}
      {!first && !reading && waits === 0 && !blocked && <div className="py-3" data-testid="today-nothing"><p className="text-[20px] font-semibold tracking-[-0.01em]">{r('Nothing waits for you now.')}</p>
        {/* And it does not end there: who has it now, and what brings it back. */}
        {sent.length > 0
          ? <><p className="mt-1.5 max-w-[62ch] text-[15px] text-[var(--text-dim)]">{many(w('{{n}} thing is with {{who}}./{{n}} things are with {{who}}.'), sent.length, lang, { who: whose(sent) })} {sent.every(nextTells) ? w('When you get an answer, paste it here. The next version says by itself what is fixed.') : sent.some(nextTells) ? w('When you get an answer, paste it here. The next version says what is fixed of what the review found. What was written by hand stays open until somebody looks at it and closes it.') : w('When you get an answer, paste it here. It stays open until somebody looks at it and closes it.')}</p><Quiet className="mt-3 !h-[44px] sm:!h-[34px]" onClick={() => pasteAnswer()}>{s('Paste an answer')}</Quiet></>
          : own.some((p) => p.deliveries.length > 0) && <p className="mt-1.5 max-w-[62ch] text-[15px] text-[var(--text-dim)]">{w('When the next version of a model comes, drop it here: you see what has changed.')}</p>}</div>}
      {!first && !reading && !blocked && !away2 && upload && showsFirst(known, own) && <FirstSteps {...steps1} onAway={() => { putAway(); setAway2(true) }} />}

      {/* What was looked at, in one line; if something is not known, the line says how many things, and inside, which. */}
      {!first && !blocked && <div role="status" className="mt-4 max-w-[72ch] text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]" data-testid="today-checked" data-tour="today-checked">
        {reading
          ? <p>{reads.left > 0 && reads.total ? r('Looking at the versions: {{n}} of {{of}}', { n: fmtInt(reads.total - reads.left), of: fmtInt(reads.total) }) : r('Looking at your projects…')}</p>
          : <details className="group/seen">
            <summary className={`list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[28px] rounded-[6px] hover:text-[var(--text)] ${ring}`}><ChevronRight aria-hidden size={14} className="transition-transform group-open/seen:rotate-90" />{[w('Looked at {{time}}', { time: (reads.at ?? new Date()).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) }), unknown > 0 && many(w('{{n}} thing is not known/{{n}} things are not known'), unknown, lang)].filter(Boolean).join(' · ')}</summary>
            <div className="mt-1 mb-2 pl-5 space-y-1">
            <p>{r('Looked at now, {{time}}, in this browser:', { time: (reads.at ?? new Date()).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) })} {and([n(r('the current version of {{n}} model/the current versions of {{n}} models'), checked.versions), ...(reads.cleared ? [] : [n(r('{{n}} open issue/{{n}} open issues'), checked.issues)]), r('your tasks and reviews')], lang)}.</p>
            {now.length > 0 && <p>{r('Looking for clashes in {{list}}…', { list: listed(now.map((p) => p.name), r, lang) })}</p>}
            {never.length > 0 && <p>{r('Not known: clashes were not looked for with the current versions of {{list}}.', { list: listed(never.map((p) => p.name), r, lang) })}</p>}
            {moved.length > 0 && <p>{r('Not known: a model was put in another place after looking for clashes in {{list}}.', { list: listed(moved.map((p) => p.name), r, lang) })}</p>}
            {checked.uncompared.length > 0 && <p>{r('Not known: what is new in {{list}}.', { list: listed(checked.uncompared.map((v) => versionTitle(r, v.project, v.d)), r, lang) })}</p>}
            {watched.filter((x) => x.state === 'off' || x.state === 'gone').map((w) => <p key={w.id}>{f('Not known: what has arrived in “{{folder}}”, of {{project}}. It is not being watched.', { folder: w.folder, project: all.find((p) => p.id === w.id)?.name ?? '' })} <button type="button" onClick={() => { if (w.state === 'off') void goOn(w.id); else openWorkspace(`projects/${w.id}`) }} className={`min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{w.state === 'off' ? f('Go on') : tx('Open')}</button></p>)}
            {checked.away > 0 && <p>{n(r('{{n}} version put away by you./{{n}} versions put away by you.'), checked.away)} <button type="button" onClick={() => put(gone.filter((id) => !reads.versions.some((v) => v.d.id === id)))} className={`min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{r('Show them again')}</button></p>}
            </div></details>}
      </div>}
    </>,
  }

  return (
    <div data-testid="today-page">
      <Head title={tx('Today')} help="today" sub={!making && !blocked && (first || !reading) && waits > 0 ? (waits === 1 ? r('One thing waits for you.') : r('{{n}} things wait for you.', { n: fmtInt(waits) })) : undefined}
        action={<>
          {upload && !first && <NewVersion mine={alone || own.every((p) => !p.deliveries.length)} quiet={list.length > 0 || reading || own.length > 0 && own.every((p) => !p.deliveries.length)} />}
          <More width={240}>{(close) => <>
            {(issues ?? []).some(isOpen) && <MenuItem onClick={() => { close(); pasteAnswer() }}>{s('Paste an answer')}</MenuItem>}
            {upload && <MenuItem onClick={() => { close(); actions.go('files') }}>{tx('Add files')}</MenuItem>}
            {upload && <MenuItem onClick={() => { close(); actions.newJob() }}>{bareJob ? tx('Check a folder') : tx('Run a cloud job')}</MenuItem>}
            {!example && <MenuItem onClick={() => { close(); void startExample(r) }}>{r('See the example')}</MenuItem>}
            <MenuItem onClick={() => { close(); setSetup(true) }}>{tx('Get set up')}</MenuItem>
            {!first && !blocked && <MenuItem onClick={() => { close(); setArranging(true) }}>{th('Change what you see here')}</MenuItem>}
          </>}</More>
        </>} />
      {/* Of the account, not of a project: no credits, a job that failed. */}
      {account.map((a) => <Banner key={a.title} tone={a.tone} title={a.title} action={<Quiet onClick={a.run}>{a.action}</Quiet>}>{a.detail}</Banner>)}
      {alone && !first && <ExampleBar project={example} />}
      {!first && <NotHere className="mb-3" />}
      {blocked && <Banner tone="warn" title={r('This browser does not let us read what is kept here')}>{r('What is waiting cannot be known. A private window or its settings may be the reason.')}</Banner>}

      {places.map((p, i) => <Fragment key={p.id}>{!p.away && (p.fold && !first ? <Folded id={p.id}>{parts[p.id]}</Folded> : p.id === 'waits' && !first && p.from !== 'ours' && places.slice(0, i).some((x) => !x.away && x.id !== 'asks') ? <div className="mt-9">{parts.waits}</div> : parts[p.id])}</Fragment>)}

      {!samples && <div className="mb-8 empty:hidden"><RunningJobs data={data} /></div>}
      {arranging && <Suspense fallback={null}><Arrange onClose={() => setArranging(false)} /></Suspense>}
      {setup && <Dialog title={tx('Get set up')} onClose={() => { setSetup(false); const u = new URL(location.href); if (u.searchParams.has('steps')) { u.searchParams.delete('steps'); history.replaceState(history.state, '', u) } }}><FirstSteps {...steps1} titled={false} /></Dialog>}
      {example && !alone && <ExampleBar project={example} small />}
    </div>
  )
}

/** Three names and how many more. */
const listed = (l: readonly string[], r: Rt, lang: string): string => (l.length > 3 ? and([...l.slice(0, 3), r('{{n}} more', { n: fmtInt(l.length - 3) })], lang) : and(l, lang))
