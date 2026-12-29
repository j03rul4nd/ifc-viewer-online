// A project, with the round on: how is each discipline, and what does it ask
// for? One line for each, the one that asks for more on top; then its versions.
// What is not an answer to that is under "More".

import { useNoSearchHere } from '../../together/here-yet'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, ChevronRight } from 'lucide-react'
import { Banner, Danger, Dialog, Head, Primary, Quiet, SettingGroup, SettingRow, Skeleton, fmtInt } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import { MenuItem } from '../../Pop'
import More from '../../clean/More'
import { useW } from '../../clean/strings'
import { shortDay } from '../../dates'
import { canSee, useAccess } from '../../roles'
import type { SectionId } from '../../registry'
import type { CdeFile } from '../../../../lib/workspace/cde/model'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { countedIn, isOpen, isOverdue } from '../../../../lib/workspace/issues/model'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { loadPerson, publishedIn, useGateLog } from '../../../../lib/workspace/projects/gate'
import { official, officialStreams, openOptions, withoutCurrent } from '../../../../lib/workspace/projects/lines'
import { inStream, previous, removeProject, setArchived, streamOf, updateProject, verdict, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, dropIssues, keptFile } from '../../../../lib/workspace/projects/store'
import { hoursIn, keepWork } from '../../../../lib/workspace/hours/orphans'
import { dropDecisions } from '../../../../lib/workspace/decide/log'
import { dropAgendas } from '../../../../lib/workspace/meeting/kept'
import { dropClashRuns } from '../../../../lib/workspace/round-clash/store'
import { dropProofs, dropSiteModels, useEvidence, useProofCount } from '../../../../lib/evidence/store'
import { dropFolders } from '../../../../lib/workspace/round/folder-store'
import { dropBuilds } from '../../../../lib/workspace/build/store'
import { dropRounds } from '../../../../lib/workspace/round/store'
import { newerRules, ruleSetCheck } from '../../../../lib/workspace/rules/store'
import { useAllRules } from '../../../../lib/workspace/rules/company'
import { isLate, isOpen as openTask } from '../../../../lib/workspace/work/model'
import { useWork } from '../../work/useWork'
import { FullViewer } from '../FilePreview'
import { OldFiles } from '../../together/Newer'
import { openWorkspace } from '../MyChecklist'
import { lastSeven, reportPath } from './send/period'
import { page } from '../../page'
import { useClues } from '../../../../lib/requirements/suggest/project-clues'
import { Suggestions } from '../../Suggestions'
import RealActivity from '../RealActivity'
import ProjectTalk from '../../together/ProjectTalk'
import AddDelivery from '../projects/AddDelivery'
import DeliveryDetail, { VerdictLine } from '../projects/DeliveryDetail'
import { checkName } from '../projects/ProjectForm'
import ProjectTasks, { tasksOf } from '../projects/ProjectTasks'
import { Settings, exportHistory } from '../projects/RealProjects'
import { useF } from '../../attach/strings'
import { useJ } from '../projects/strings'
import { useAgain } from './again'
import { asksText } from './asks-text'
import { reviewPath } from './asks'
import { listText } from './clash/strings'
import { leaving, useCameBack } from './came-back'
import { hasFiles } from './drop'
import { grab } from './grab'
import { csvMore } from './history-csv'
import { trFor } from '../../../../lib/workspace/round-send/strings'
import { bring } from '../../attach/heap/bring'
import { HeapHere, HeapItem } from '../../attach/heap/HeapHere'
import { leaveExample } from './example-run'
import { ExampleBar } from './FirstTime'
import { FolderItem, FolderLine } from './folder/Folder'
import { useReread } from '../../../../lib/workspace/round/reread'
import NewVersion from './NewVersion'
import OtherRules from './OtherRules'
import { useReads, type ClashRead, type VersionRead } from './reads'
import RulesLink from './send/RulesLink'
import RoundMarks, { type Marks } from './RoundMarks'
import { useFolder } from './SectionLinks'
import Timeline from './history/Timeline'
import { lanesOf } from './options/lanes'
import WaitingLine from './options/WaitingLine'
import { optionsPath } from './options/path'
import { clashes } from './clash/session'
import { session, useLines } from './session'
import { form, many, useR } from './strings'
import { tallyOf } from './review/list'
import { lastTaken } from '../../../../lib/workspace/round-send/copied'
import { asksOf, ORDER, settledLate, togetherOf, whyOf } from './today'
import { roundPath } from './view'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { donePath, ownPath, fitsPath } from '../site/path'
import { buildT } from '../build/strings'
import DayLink from '../day/DayLink'
import { outText } from '../site/seat-words'
import SiteLine from '../site/SiteLine'
import GiveCopy from './GiveCopy'
import { useS } from '../site/strings'
import TogetherLine from '../site/TogetherLine'
import InboxLine, { InboxItem } from '../inbox/InboxLine'
import ShareFirst from '../company/ShareFirst'
import ShareLine from '../company/ShareLine'
import { LookOnly, useMay } from '../../together/may'
import { OnlyYours } from '../../together/OutLine'
import { useOut } from '../../../../lib/workspace/live/out'
import { useI } from '../inbox/strings'
import SetsLine from '../site/SetsLine'
import { chainText } from './words'
import { toldOf } from './clash/affected'
import { groupText } from './clash/affected-words'
import { useC } from './clash/strings'
import { useClashT } from './viewer/clash-strings'
import Cover from '../../../covers/Cover'
import Hint from '../../../covers/Hint'
import { useK } from '../../../covers/strings'
import { dropCovers } from '../../../../lib/covers/store'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import { useE } from '../../end/strings'
import CopyLink from '../../links/CopyLink'
import MeetingItem from '../../meeting/Item'
import FiguresItem from '../../figures/FiguresItem'
import ModelMap, { type Places as Placed } from '../../kit/seen/ModelMap'
import Places, { GREY, type Place } from '../../kit/seen/Places'
import { useSeen } from '../../kit/seen/strings'
import ToDecide, { askedOf, goTo, PinsNote } from './ToDecide'
import ProjectTips from '../../tips/ProjectTips'
import { endTip } from '../../tips/Tip'
import { useDaysPlace, useIssuesPlace, usePapersPlace, usePhotosPlace } from './ProjectPlaces'
import { projectThing } from '../../../../lib/workspace/theirs/fields'

/** `minutes`: one paper for the client, of all its models. */
const SUB = ['tasks', 'activity', 'settings', 'minutes', 'received', 'documents'] as const
const HowItGoes = page(() => import('./history/HowItGoes'), true)
const NotApproved = page(() => import('../rules/NotApproved'))
const PinnedFigures = page(() => import('../../figures/Pinned'))
const ProjectMinutes = page(() => import('./send/ProjectMinutes'))
const InboxPage = page(() => import('../inbox/InboxPage')), OwnBlock = page(() => import('../../theirs/OwnBlock')), Documents = page(() => import('../../papers/Papers')), HandOver = page(() => import('../../end/HandOver'))
type Sub = (typeof SUB)[number]
const subFromUrl = (): Sub | null => SUB.find((t) => t === new URLSearchParams(location.search).get('tab')) ?? null
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const link = `text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`
const NO_MARKS: Marks = new Map()
const siteOn = isSiteOn()

/** It had others to be crossed with, and nobody has done it with the versions of today, or where they are today: it is not calm. */
const crossed = ({ checked: c, project }: VersionRead): boolean => !!c && officialStreams(project).length > 1 && (c.clashes.state === 'out-of-date' || (c.clashes.state === 'not-searched' && !!c.clashes.elsewhere))

/** Beams that lost their wall cross nothing: they are not among the decisions, and it is said here. */
function LostText({ lost: { run, a } }: { lost: NonNullable<VersionRead['lost']> }) {
  const c = useC(), tr = useClashT(), { groups } = toldOf(run, a), more = groups.length - 1
  return <p data-testid="lost-text" className="mt-0.5 text-[13px] [overflow-wrap:anywhere]">{groupText(groups[0], c, tr).title}.{more > 0 && ` ${form(c('And {{n}} more thing/And {{n}} more things', { n: fmtInt(more) }), more, tr.lang)}.`}</p>
}

function Discipline({ v, first, seen, children }: { v: VersionRead; /** With what it looks like: not needed when there is only one, that is the cover of the page. */ seen: boolean; /** The one that asks for more: it has the main button. */ first: boolean; /** What it asks for, thing by thing. */ children?: ReactNode }) {
  const tx = useTx(), j = useJ(), r = useR(), w = useW(), lang = wsLocale(), { project: p, d, state } = v
  const why = whyOf(v), again = useAgain(d.id) === 'working', making = useLines().some((l) => l.make === d.id && l.state !== 'done' && l.state !== 'failed')
  const mine = publishedIn(useGateLog(), p, streamOf(d)), tried = openOptions(p, streamOf(d))
  const says = again || making ? r('Comparing it…') : state === 'unread' ? r('This browser does not let us read what is kept here')
    : state === 'stale' ? r('It has to be compared again') : state === 'other' ? r('One of its versions looks like another building')
      : state === 'lost' ? r('What was kept of it is no longer in this browser') : state === 'none' ? (previous(p, d.id) ? r('It was never compared with the version before in this browser') : r('Its review is not in this browser: what there is to decide is not known'))
        : why === 'review' || why === 'back' ? [many(w('{{n}} thing to decide/{{n}} things to decide'), togetherOf([v]).left, lang), why === 'back' && (asksOf(v).back === 1 ? r('1 issue fails again') : r('{{n}} issues fail again', { n: fmtInt(asksOf(v).back) }))].filter(Boolean).join(' · ') : asksText(r, lang, asksOf(v), tallyOf(v.left, d.label)) || (crossed(v) ? r('Nothing new to decide in what was checked: its clashes have to be looked for') : state === 'first' ? r('First version: there is nothing to compare it with yet') : r('Nothing new to decide'))
  const act = why === 'back' || why === 'review' ? tx('Review') : why === 'half' ? r('Go on') : why === 'compare' ? (previous(p, d.id) ? r('Compare it now') : r('Check it now')) : state === 'lost' ? tx('Open') : r('See the version')
  const run = (): void => (why === 'compare' ? session.make(p.id, d.id, d.fileName, `${p.name} · ${d.label}`) : (leaving(d.id), openWorkspace(state === 'lost' || !why ? roundPath(p.id, d.id) : reviewPath(p.id, d.id))))
  const part = chainText(r, p, d), name = [part, d.label].filter(Boolean).join(' · ')
  // Beside the picture of the project there is no room for the text and the button in one line until the window is wide: names were cut in two.
  return (
    <li data-cover-card className="grid gap-x-8 py-4 sm:grid-cols-[minmax(0,1fr)_auto] lg:max-xl:grid-cols-1 items-start" data-testid="discipline" data-why={why ?? ''}>
      <div className="min-w-0 flex items-start gap-4">{seen && <Cover of={{ kind: 'version', project: p, delivery: d }} size="sm" className="!w-[96px] !h-[60px]" />}<div className="min-w-0 flex-1">
        <h3 className={`flex flex-wrap items-baseline gap-x-3 font-semibold tracking-[-0.01em] text-[15px] [overflow-wrap:anywhere]`}>{part || d.label}<span className="text-[13px] font-normal text-[var(--text-dim)]">{[part && d.label, shortDay(d.at)].filter(Boolean).join(' · ')}</span></h3>
        <p className={`mt-0.5 [overflow-wrap:anywhere] ${why && !children ? 'text-[15px] font-medium' : 'text-[13px] text-[var(--text-dim)]'}`}>{says}{v.fresh !== undefined && !again && !making && <> · <span data-testid="fresh-clashes" className={v.fresh ? 'text-[var(--text)]' : ''}>{v.fresh ? many(w('{{n}} new clash/{{n}} new clashes'), v.fresh, lang) : w('No new clashes')}</span></>}</p>
        {v.lost && !again && !making && <LostText lost={v.lost} />}
        {(verdict(p, d) !== 'unset' || (p.check.kind === 'ids' && d.ids)) && <div className="mt-1 empty:hidden"><VerdictLine project={p} d={d} /></div>}
        {mine && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{mine.d.label} · {j('Published by {{who}} on {{date}}.', { who: mine.e.by, date: new Date(mine.e.at).toLocaleDateString(lang) })}</p>}
        {tried.length > 0 && <WaitingLine project={p} stream={streamOf(d)} tried={tried} />}
      </div></div>
      <div data-from={d.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 sm:mt-0 sm:justify-end lg:max-xl:mt-2 lg:max-xl:justify-start ${seen ? 'lg:max-xl:pl-[112px]' : ''}`}>{state === 'unread' ? null : first && why && why !== 'compare'
        ? <Primary className="!h-[44px] sm:!h-[34px] justify-self-start" disabled={again || making} aria-label={`${act}: ${name}`} onClick={run}>{act}</Primary>
        : <button type="button" disabled={again || making} aria-label={`${act}: ${name}`} onClick={run} className={`justify-self-start inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-[28px] text-[13px] font-medium whitespace-nowrap disabled:opacity-50 ${link}`}>{act}<ArrowRight aria-hidden size={15} /></button>}
        </div>
      {children && <div className="min-w-0 sm:col-span-2 lg:max-xl:col-span-1">{children}</div>}
    </li>
  )
}

/** Its versions were deleted and its options are here: it is still a discipline of the job, and nobody has said which one counts. */
function NoCurrent({ project: p, stream }: { project: Project; stream: string }) {
  const r = useR(), tried = openOptions(p, stream)
  return (
    <li className="py-4" data-testid="no-current">
      <h3 className="text-[15px] font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">{chainText(r, p, { stream }) || p.name}</h3>
      <p className="mt-1 text-[15px]">{r('Without a current version')}</p>
      {tried.length > 0 ? <WaitingLine project={p} stream={stream} tried={tried} /> : <button type="button" onClick={() => openWorkspace(optionsPath(p.id, stream))} className={`mt-1 inline-flex items-center min-h-[44px] sm:min-h-[28px] text-[13px] ${link}`}>{r('See its options')}</button>}
    </li>
  )
}

/** Another count, of another thing: it never goes next to the problems of the data. */
/** Why a model has no clashes that anybody knows. */
const UNSEEN = { 'no-file': 'The file of {{name}} is not in this browser.', 'too-big': '{{name}} is too big for this computer.', unreadable: '{{name}} could not be read.', units: '{{name}} could not be read.' } as const
function Clashes({ p, c }: { p: Project; c: ClashRead }) {
  const noSearch = useNoSearchHere(p.id), k = useC(), r = useR(), w = useW(), { t } = useS(), lang = wsLocale()
  if (c.state === 'alone') return null
  const found = c.total === 0 ? r('None found') : many(r('{{n}} clash/{{n}} clashes'), c.total, lang), on = c.at ? shortDay(c.at) : ''
  const says = c.state === 'unread' ? r('This browser does not let us read what is kept here') : c.state === 'never' ? noSearch ?? w('Not looked for yet with these versions.')
    : c.state === 'old' && c.elsewhere ? r('{{found}} on {{date}}, with one of the models in another place.', { found, date: on })
      : c.out && c.state === 'partial' ? r('{{found}} on {{date}}, with models out of their place: they are not worth anything yet.', { found, date: on })
      : c.loose && c.state === 'partial' ? w('{{found}}, to be confirmed: it is not known if the models fit.', { found })
      : c.state === 'old' ? r('{{found}} on {{date}}, with versions that are not the last ones any more.', { found, date: on })
      : c.state === 'partial' ? r('{{found}} on {{date}}, but not everything could be measured.', { found, date: on }) : r('{{found}} on {{date}}, with these versions.', { found, date: on })
  const ran = c.state === 'partial' || (c.state === 'old' && c.elsewhere), wrong = siteOn && c.seats && (c.state === 'partial' || (c.state === 'old' && c.elsewhere)) ? outText(c.seats, (s) => chainText(r, p, s) || s.fileName, t, lang) : []
  if (siteOn && ran) wrong.push(...(c.odd ?? []).map((s) => t('{{b}} is not of its real size: its unit of length is wrong.', { b: chainText(r, p, s) || s.fileName })).filter((x) => !wrong.includes(x)))
  const act = c.state === 'never' ? r('Look for clashes') : c.state === 'old' ? r('Look again') : r('See the clashes')
  return (
    <div data-testid="project-clashes" data-cover-card data-state={c.state} className="grid gap-x-8 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto] items-start">
      <div className="min-w-0 flex items-start gap-4">{!!c.total && <Cover of={{ kind: 'clash', project: p }} size="sm" className="!w-[96px] !h-[60px]" otherwise={null} />}<div className="min-w-0 flex-1"><h3 className="text-[15px] font-medium">{r('Clashes between disciplines')}</h3>{wrong.length > 0 && <p data-testid="clashes-out" className="mt-1 text-[15px] font-medium [overflow-wrap:anywhere]">{wrong.map((x) => <span key={x} className="block">{x}</span>)}</p>}{c.unseen?.map((x) => <p key={x.side.deliveryId} data-testid="clashes-unseen" className="mt-1 text-[15px] font-medium [overflow-wrap:anywhere]">{k(UNSEEN[x.why], { name: chainText(r, p, x.side) || x.side.fileName })} {r('Its clashes are not known.')}</p>)}<p className="mt-1 text-[13px] text-[var(--text-dim)]">{says}</p>{!!c.twins && c.state !== 'unread' && <p className="mt-0.5 text-[13px] text-[var(--text-dim)]">{many(r('And {{n}} element drawn twice inside one model/And {{n}} elements drawn twice inside one model'), c.twins, lang)}</p>}</div></div>
      {c.state !== 'unread' && <div className="flex flex-wrap gap-2 sm:justify-end">{wrong.length > 0 && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(fitsPath(p.id))}>{t('See how they fit')}</Quiet>}<Hint id="clashes" project={p} side="left"><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => { if (c.state === 'never' || c.state === 'old') clashes.start(p, c.deliveryId); openWorkspace(`${roundPath(p.id, c.deliveryId)}?view=clashes`) }}>{act}</Quiet></Hint></div>}
    </div>
  )
}

export default function ProjectPage({ project, onBack }: { project: Project; onBack: () => void }) {
  const { t: i } = useI(), { t: site } = useS(), f = useF(), kept = useEvidence(siteOn ? project.id : undefined), papers = kept === 'loading' ? 0 : kept.papers.length, w = useW(), shared = usePaidLive(), [offer, setOffer] = useState<'sets' | 'share' | null>(null), k = useK(), tx = useTx(), j = useJ(), r = useR(), lang = wsLocale(), { can } = useAccess(), work = useWork({ sample: false })
  const [sub, setSub] = useState<Sub | null>(subFromUrl), [look, setLook] = useState<string | null>(null)
  const [viewing, setViewing] = useState<CdeFile | null>(null), [gone, setGone] = useState(false), [giving, setGiving] = useState(false), [ending, setEnding] = useState(false), end = useE(), hands = siteOn && !project.example, [over, setOver] = useState(false), [marks, setMarks] = useState<Marks>(NO_MARKS)
  const top = useRef<HTMLDivElement>(null), more = useRef<HTMLButtonElement | null>(null), folder = useFolder(project); useReread(project)
  const reads = useReads(useMemo(() => [project], [project]), true), clashes = reads.clashes.get(project.id), reading = reads.left > 0
  useCameBack(!reading)
  const { ours: issues, aside } = countedIn((useIssues() ?? []).filter((i) => i.projectId === project.id && isOpen(i)), [project]), late = issues.filter((i) => isOverdue(i, work.today)).length, settled = settledLate({ issues, projects: [project], versions: reads.versions, copied: (p, who) => lastTaken(p.deliveries.map((d) => d.id), who), day: work.today }).size
  const tasks = tasksOf(work.items, project.id).filter(openTask), lateTasks = tasks.filter((i) => isLate(i, work.today)).length, anyTask = tasksOf(work.items, project.id).length > 0
  const { change: may } = useMay(project.id), out = useOut(), newer = newerRules(project.check, useAllRules(shared && !project.example && project.check.kind === 'ids' && !!project.check.set)), takes = !project.archived && !project.example && can('version.upload') && may
  const clues = useClues(project, takes && project.deliveries.length > 0)
  const versions = [...reads.versions].filter((v) => v.project.id === project.id).sort((a, b) => rank(a) - rank(b) || Number(!!b.fresh) - Number(!!a.fresh) || b.d.at.localeCompare(a.d.at)), asks = !project.archived && versions.some((v) => whyOf(v) && whyOf(v) !== 'compare')
  const { t: seen } = useSeen(), asked = useMemo(() => askedOf(project.archived ? [] : versions, (d) => [chainText(r, project, d), d.label].filter(Boolean).join(' ')), [reads, project]), [lit, setLit] = useState<string | null>(null), [placed, setPlaced] = useState<Placed>(undefined) // eslint-disable-line react-hooks/exhaustive-deps -- `versions` is made of the two
  const none = withoutCurrent(project), shown = project.deliveries.find((d) => d.id === look), both = togetherOf(versions)

  // In the address, so Back from a task returns to where it was opened from.
  const open = useCallback((t: Sub | null): void => {
    const q = new URLSearchParams(location.search)
    if (t) q.set('tab', t); else q.delete('tab')
    history.pushState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}`)
    setSub(t)
    requestAnimationFrame(() => { if (t) top.current?.querySelector<HTMLElement>('button')?.focus(); else more.current?.focus() })
  }, [])
  useEffect(() => { const on = (): void => setSub(subFromUrl()); addEventListener('popstate', on); return () => removeEventListener('popstate', on) }, [])

  const remove = (): void => {
    if (project.example) { void leaveExample().then((ok) => { if (ok) onBack() }); return }
    const ids = project.deliveries.map((d) => d.id)
    if (changeProjects((l) => removeProject(l, project.id))) { void dropIssues(ids); void dropRounds(ids); void dropClashRuns(ids); void dropDecisions([project.id]); dropAgendas([project.id]); void keepWork(project.id, project.name, loadPerson()).then((ok) => { if (ok) void dropProofs(project.id) }); void dropSiteModels(ids); void dropFolders([project.id]); void dropBuilds(project.deliveries.map((d) => d.sha256)); if (siteOn) void import('../../attach/heap/kept').then((m) => m.dropHeaps(project.id)); void dropCovers({ projects: [project.id] }); onBack() }
  }
  const photos = useProofCount(project.id), [worked, setWorked] = useState(0)
  useEffect(() => { let live = true; if (gone) void hoursIn(project.id).then((n) => { if (live) setWorked(n) }).catch(() => undefined); return () => { live = false } }, [gone, project.id])
  const go = (id: SectionId, to: string = id) => (canSee(id, can) ? { id, to } : null)
  // What is used every day is under the title; the client pages, the certificates and the reception are of all the projects, in Tools.
  const files = go('files', folder ? `files/${encodeURIComponent(folder)}` : 'files'), allIssues = go('issues', `issues?project=${encodeURIComponent(project.id)}`)
  const count = (n: number) => (n > 0 ? <span className="ml-2 tabular-nums text-[var(--text-dim)]">{fmtInt(n)}</span> : null)

  // Every way in keeps its address; the ones with something inside show it.
  const small = `min-h-[44px] sm:min-h-[28px] text-left ${GREY}`, photosWay = usePhotosPlace(project, kept, site('Photos and plans')), papersWay = usePapersPlace(kept, f('Documents'), () => open('documents'), project.deliveries.length ? 1 : 3), issuesWay = useIssuesPlace(project, issues, tx('Issues')), daysWay = useDaysPlace(project, buildT(lang, 'How it gets built')), has = project.deliveries.length > 0
  const list: Array<Place | null | false> = [
    issues.length > 0 && { ...issuesWay, ...(issues.length === late ? { onOpen: () => openWorkspace(`issues?tab=overdue&project=${encodeURIComponent(project.id)}`) } : {}), ...(late > 0 ? { more: <button type="button" onClick={() => openWorkspace(`issues?tab=overdue&project=${encodeURIComponent(project.id)}`)} className={`${small} !text-[var(--danger)]`}>{many(r('{{n}} overdue issue/{{n}} overdue issues'), late, lang)}{settled > 0 && ` (${many(r('{{n}} of them looks fixed or has an answer/{{n}} of them look fixed or have an answer'), settled, lang)})`}</button> } : {}) },
    photosWay, papersWay, daysWay,
    aside.length > 0 && { id: 'aside', name: '', own: <button type="button" data-testid="project-aside" onClick={() => openWorkspace(aside.length === 1 ? `issues/${aside[0].guid}` : `issues?project=${encodeURIComponent(project.id)}`)} className={small}>{many(r('{{n}} open issue of an option that does not count/{{n}} open issues of options that do not count'), aside.length, lang)}</button> },
    lateTasks > 0 && { id: 'late-tasks', name: '', own: <button type="button" onClick={() => open('tasks')} className={`${small} !text-[var(--danger)]`}>{j('Overdue tasks: {{n}}', { n: lateTasks })}</button> },
    !has && tasks.length > lateTasks && { id: 'tasks', name: `${tx('Tasks')} ${fmtInt(tasks.length)}`, onOpen: () => open('tasks') },
    files && { id: 'files', name: '', own: <Hint id="files" project={project} side="below"><button type="button" onClick={() => openWorkspace(files.to)} className={small}>{tx('Files')}</button></Hint> },
    siteOn && has && { id: 'done', name: site('What is built'), onOpen: () => openWorkspace(donePath(project.id)) },
    siteOn && { id: 'maps', name: seen('Maps and drawings'), testId: 'project-maps', onOpen: () => openWorkspace(ownPath(project.id)) },
    has && { id: 'report', name: k('Report for the client'), testId: 'project-report', onOpen: () => open('minutes') },
    // Without a model there is nothing to say of how it is now: what was done is in the last days.
    siteOn && !has && { id: 'report', name: k('Report for the client'), testId: 'project-report', onOpen: () => openWorkspace(reportPath(project.id, lastSeven())) },
    siteOn && { id: 'day', name: '', own: <DayLink projectId={project.id} className={small} /> },
  ]
  // With only papers in it, the page is its papers and the place to bring a model: the rest waits in "More".
  const moves = issues.length > 0 || aside.length > 0 || anyTask || has, inside = (moves ? list : [papersWay]).filter((x): x is Place => !!x)
  const ways = inside.length > 0 && <div className={has ? 'mt-7' : 'mb-6'}><Places testId="project-places" label={seen('What is inside')} list={inside} /></div>
  const theirs = <Suspense fallback={null}><OwnBlock on="project" projectId={project.id} thing={projectThing(project.id)} name={project.name} className="mt-6 max-w-[520px]" /></Suspense>
  const dialogs = <>
    {giving && <GiveCopy project={project} onClose={() => setGiving(false)} />}
    {ending && <Suspense fallback={null}><HandOver project={project} onClose={() => setEnding(false)} /></Suspense>}
    {shown && <DeliveryDetail key={shown.id} project={project} d={shown} onClose={() => setLook(null)} onView={setViewing} onCompare={previous(project, shown.id) ? () => openWorkspace(roundPath(project.id, shown.id)) : undefined} />}
    {viewing && <FullViewer store={localCdeStore} f={viewing} profile={project.check.kind === 'profile' ? project.check.id : 'none'} onClose={() => setViewing(null)} old={<OldFiles ids={[viewing.id]} has={() => true} onFile={(id) => void keptFile(id).then((n) => { if (n) setViewing(n) })} />} />}
    {gone && (
      <Dialog title={tx('Delete {{name}}?', { name: project.name })} onClose={() => setGone(false)} footer={<><Quiet onClick={() => setGone(false)}>{tx('Cancel')}</Quiet><Danger onClick={remove}>{tx('Delete project')}</Danger></>}>
        {project.example ? <p className="text-[13px]">{r('The example goes away with everything made from it: its files, its issues and its tasks.')}</p> : <>
          <p className="text-[13px]">{j('Deliveries deleted with their history: {{count}}. This cannot be undone. The IFC files stay in Files.', { count: project.deliveries.length })}</p>
          {photos > 0 && <p className="mt-2 text-[13px]">{j('Its photos of the site are deleted too, and they cannot be made again: {{n}}.', { n: photos })}</p>}
          {tasksOf(work.items, project.id).length > 0 && <p className="mt-2 text-[13px]">{j('Its tasks are not deleted: they stay in Work, without a project.')}</p>}
          {worked > 0 && <p className="mt-2 text-[13px]">{j('The hours booked in it are not deleted: {{n}} h. They stay in Hours, with its name.', { n: new Intl.NumberFormat(wsLocale(), { maximumFractionDigits: 2 }).format(worked) })}</p>}
        </>}
      </Dialog>
    )}
  </>
  const back = `inline-flex items-center min-h-[44px] min-w-[44px] sm:min-h-[28px] mb-2 max-w-full text-left text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`

  if (sub) return (
    <div ref={top} data-testid="project-sub">
      <button type="button" onClick={() => open(null)} className={back}><span className="truncate">← {project.name}</span></button>
      <HeapHere project={project} />
      <Head title={sub === 'tasks' ? tx('Tasks') : sub === 'activity' ? tx('Activity') : sub === 'minutes' ? k('Report for the client') : sub === 'received' ? i('Files that others send you') : sub === 'documents' ? f('Documents') : tx('Settings')} help={sub === 'minutes' ? 'minutes' : sub === 'documents' ? 'documents' : undefined} />
      {sub === 'tasks' && <ProjectTasks work={work} projectId={project.id} closed={project.archived} />}
      {sub === 'activity' && <><ProjectTalk project={project.id} /><Suspense fallback={null}><HowItGoes project={project} /></Suspense><RealActivity project={project.id} /></>}
      {sub === 'minutes' && <Suspense fallback={<Skeleton rows={6} />}><ProjectMinutes project={project} /></Suspense>}
      {sub === 'received' && <Suspense fallback={<Skeleton rows={6} />}><InboxPage project={project} /></Suspense>}
      {sub === 'documents' && siteOn && <Suspense fallback={<Skeleton rows={6} />}><Documents project={project} /></Suspense>}
      {sub === 'settings' && !may && <LookOnly project={project.id} className="mb-4" />}
      {sub === 'settings' && <Settings project={project} onDelete={() => setGone(true)}>
        {takes && <SettingGroup title={w('How files come in')}><FolderItem project={project} /><RulesLink project={project} /></SettingGroup>}
        {(!project.example || project.deliveries.length > 0) && <SettingGroup title={r('Take it elsewhere')}>
          {!project.example && <SettingRow title={r('Give this project to somebody')}><Quiet onClick={() => setGiving(true)}>{r('Make the file')}</Quiet></SettingRow>}
          {hands && <SettingRow title={end('Hand over the job')} detail={end('A folder that your client opens in any browser, also in ten years.')}><Quiet onClick={() => setEnding(true)}>{end('Make the folder')}</Quiet></SettingRow>}
          {project.deliveries.length > 0 && <SettingRow title={j('Export history (CSV)')} detail={r('Every version and its result, for a spreadsheet.')}><Quiet onClick={() => exportHistory(project, tx, j, csvMore(project, trFor(wsLocale()), [r('Discipline'), r('Option')]))}>{tx('Download')}</Quiet></SettingRow>}
        </SettingGroup>}
      </Settings>}
      {dialogs}
    </div>
  )
  return (
    <div data-testid="real-project" className={over ? 'rounded-[12px] outline outline-2 outline-dashed outline-offset-8 outline-[var(--accent)]' : ''}
      // Dropped on its page, there is nothing to ask about the project.
      onDragOver={takes ? (e) => { if (hasFiles(e.dataTransfer)) { e.preventDefault(); setOver(true) } } : undefined} onDragLeave={takes ? (e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) } : undefined}
      onDrop={takes ? (e) => { setOver(false); if (hasFiles(e.dataTransfer)) { e.preventDefault(); endTip('drop-it'); bring(grab(e.dataTransfer), project.id, (f) => session.take(f, { into: project.id })) } } : undefined}>
      <button type="button" onClick={onBack} className={back}>{tx('← Projects')}</button>
      <Head title={project.name} help="projects" sub={project.client || undefined} action={<>
        <CopyLink of={{ kind: 'project', project: project.id }} name={project.name} />
        {project.example && can('version.upload') && <NewVersion mine quiet />}
        {takes && project.deliveries.length > 0 && <NewVersion into={project.id} quiet={asks || reading} />}
        <More at={more}>{(close) => { const at = (f: () => void) => () => { close(); f() }, rule = <div className="my-1.5 border-t border-[var(--border)]" />; return <>
          {/* What is done with the project; then how it works. What is done once in its life is in its settings. */}
          {allIssues && !issues.length && !aside.length && <Hint id="issues" project={project} side="left"><MenuItem onClick={at(() => openWorkspace(allIssues.to))}>{tx('Issues')}</MenuItem></Hint>}
          {tasks.length > 0 && <MenuItem onClick={at(() => open('tasks'))}>{tx('Tasks')}{count(tasks.length)}</MenuItem>}
          {siteOn && <MenuItem onClick={at(() => open('documents'))}>{f('Documents')}{count(papers)}</MenuItem>}
          <MeetingItem project={project.id} onPick={close} />
          <MenuItem onClick={at(() => open('activity'))}>{tx('Activity')}</MenuItem>
          <FiguresItem project={project.id} onPick={close} />
          {rule}
          {takes && <HeapItem projectId={project.id} onPick={close} />}
          {takes && <InboxItem project={project} onOpen={at(() => open('received'))} />}
          {siteOn && officialStreams(project).length > 1 && <MenuItem onClick={at(() => setOffer('sets'))}>{site('Save the set of today')}</MenuItem>}
          {takes && shared && !out && <MenuItem onClick={at(() => setOffer('share'))}>{w('Share with your company')}</MenuItem>}
          {hands && <MenuItem onClick={at(() => setEnding(true))}>{end('Hand over the job')}</MenuItem>}
          <MenuItem onClick={at(() => open('settings'))}>{tx('Settings')}</MenuItem>
        </> }}</More>
      </>} />
      <LookOnly project={project.id} className="mb-4" /><OnlyYours project={project.id} className="mb-4" />
      <HeapHere project={project} />
      {project.example && <ExampleBar project={project} />}
      {takes && <ShareFirst project={project} className="mb-5" />}
      <ProjectTips project={project} />
      {project.archived && <Banner tone="info" title={j('Archived. It stays here, out of the list.')} action={<Quiet onClick={() => changeProjects((l) => setArchived(l, project.id, false))}>{j('Bring back')}</Quiet>} />}
      {shared && !project.example && !project.archived && project.check.kind === 'ids' && project.check.set && <Suspense fallback={null}><NotApproved project={project} /></Suspense>}
      {newer && may && !project.archived && (
        <Banner tone="info" title={j('Your rules have a newer version: v{{a}}. This project checks against v{{b}}.', { a: newer.version, b: newer.from })}
          action={<Quiet onClick={() => void ruleSetCheck(newer.set).then((check) => { if (check) changeProjects((l) => updateProject(l, project.id, { check })) })}>{j('Use v{{n}} from now on', { n: newer.version })}</Quiet>}>
          {j('Deliveries already checked keep their result.')}
        </Banner>
      )}
      {takes && <OtherRules project={project} />}
      {!project.deliveries.length && <>{ways}{theirs}</>}
      {takes && <FolderLine project={project} />}
      {project.deliveries.length === 0 ? takes && <><AddDelivery project={project} onAdded={() => undefined} />{siteOn && <div className="mt-8"><SiteLine project={project} /></div>}<div className="mt-8"><ShareLine project={project} brief={offer !== 'share'} /><InboxLine project={project} brief onOpen={() => open('received')} /></div></> : <>
        {siteOn && <SiteLine project={project} at="top" quiet />}
        <RoundMarks project={project} onMarks={setMarks} />
        <div className="lg:grid lg:grid-cols-[minmax(0,1.32fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-10 items-start">
        <div className="min-w-0">
          <div data-testid="project-cover"><ModelMap of={{ kind: 'project', project }} lines={[officialStreams(project).length > 1 ? k('{{n}} disciplines', { n: officialStreams(project).length }) : project.discipline || 'IFC']} pins={asked.pins} lit={lit} onLit={setLit} onGo={(id) => { const a = asked.pins.find((p) => p.id === id); if (a) goTo(a) }} onPlaces={setPlaced} />
            <PinsNote places={placed} pins={asked.pins} />{siteOn && <TogetherLine project={project} brief />}</div>
        </div>
        <section aria-label={r('Disciplines')} className="min-w-0 mt-5 lg:mt-0 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          {/* The same clash is asked of the two that cross: the sum of the lines is more than what there is. */}
          {both.twice > 0 && <p data-testid="decisions-together" className="mb-2 text-[13px] text-[var(--text-dim)]">{w('{{n}} things to decide; some are of two models at once.', { n: fmtInt(both.left) })}</p>}
          {versions.length + none.length > 0 && <ul className="k-rows lg:-mt-4" data-testid="disciplines">{versions.map((v, i) => { const rows = asked.rows.get(v.d.id) ?? []; return <Discipline key={v.d.id} v={v} first={i === 0 && !project.archived} seen={versions.length > 1 && !rows.length}>{rows.length > 0 && <ToDecide rows={rows} all={v.left.filter((x) => !x.done).length} places={placed} lit={lit} onLit={setLit} />}</Discipline> })}{none.map((s) => <NoCurrent key={`none ${s}`} project={project} stream={s} />)}</ul>}
          {reading && <div className="mt-3"><Skeleton rows={versions.length ? 1 : 2} /></div>}
          {!reading && clashes && <Clashes p={project} c={clashes} />}
          {/* What is only an offer waits in "More"; what has something in it, or was asked for there, is here. */}
          {siteOn && <SetsLine project={project} brief={offer !== 'sets'} />}
          {takes && <ShareLine project={project} brief={offer !== 'share'} />}
          {takes && <InboxLine project={project} brief onOpen={() => open('received')} />}
          {/* An offer: not while there is something to decide. */}
          {clues && !asks && !reading && <div className="mt-5"><Suggestions key={project.id} project={project} clues={clues} onUse={(check) => changeProjects((l) => updateProject(l, project.id, { check }))} /></div>}
        </section>
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">{ways}{theirs}</div>
        </div>
        {siteOn && <Suspense fallback={null}><PinnedFigures where="project" project={project.id} className="mt-10" /></Suspense>}
        {/* With one version of each there is no history yet: it is one line. */}
        {officialStreams(project).some((s) => inStream(project, s).length > 1 || lanesOf(project, s).length > 0) ? <Timeline project={project} marks={marks} onLook={setLook} />
          : <details className="group/all mt-8"><summary className={`list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[28px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`}><ChevronRight aria-hidden size={14} className="transition-transform group-open/all:rotate-90" />{r('Versions')} {fmtInt(official(project).length)}</summary><div className="[&>section]:!mt-3"><Timeline project={project} marks={marks} onLook={setLook} /></div></details>}
      </>}
      {dialogs}
    </div>
  )
}

/** The one that asks for something more urgent first; the ones that ask for nothing, last. */
const rank = (v: VersionRead): number => { const w = whyOf(v); return w ? ORDER.indexOf(w) : ORDER.length }
