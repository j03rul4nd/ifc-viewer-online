// A project, with the round on: how is each discipline, and what does it ask
// for? One line for each, the one that asks for more on top; then its versions.
// What is not an answer to that is under "More".

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, ChevronDown } from 'lucide-react'
import { Banner, Danger, Dialog, Head, Primary, Quiet, Skeleton, fmtInt } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import { MenuItem, Pop } from '../../Pop'
import { shortDay } from '../../dates'
import { canSee, useAccess } from '../../roles'
import type { SectionId } from '../../registry'
import type { CdeFile } from '../../../../lib/workspace/cde/model'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { isOpen, isOverdue } from '../../../../lib/workspace/issues/model'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { publishedIn, useGateLog } from '../../../../lib/workspace/projects/gate'
import { officialStreams, openOptions } from '../../../../lib/workspace/projects/lines'
import { latestIn, previous, removeProject, setArchived, streamOf, updateProject, verdict, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, dropIssues } from '../../../../lib/workspace/projects/store'
import { dropDecisions } from '../../../../lib/workspace/decide/log'
import { dropClashRuns } from '../../../../lib/workspace/round-clash/store'
import { dropProofs, dropSiteModels, useProofCount } from '../../../../lib/evidence/store'
import { dropFolders } from '../../../../lib/workspace/round/folder-store'
import { dropRounds } from '../../../../lib/workspace/round/store'
import { newerRules, ruleSetCheck, useRuleSets } from '../../../../lib/workspace/rules/store'
import { isLate, isOpen as openTask } from '../../../../lib/workspace/work/model'
import { useWork } from '../../work/useWork'
import { FullViewer } from '../FilePreview'
import { openWorkspace } from '../MyChecklist'
import { page } from '../../page'
import RealActivity from '../RealActivity'
import AddDelivery from '../projects/AddDelivery'
import DeliveryDetail, { VerdictLine } from '../projects/DeliveryDetail'
import { checkName } from '../projects/ProjectForm'
import ProjectTasks, { tasksOf } from '../projects/ProjectTasks'
import { Settings, exportHistory } from '../projects/RealProjects'
import { useJ } from '../projects/strings'
import { useAgain } from './again'
import { asksText } from './asks-text'
import { countedAbove, reviewPath } from './asks'
import { listText } from './clash/strings'
import { leaving, useCameBack } from './came-back'
import { filesFrom, hasFiles } from './drop'
import { leaveExample } from './example-run'
import { ExampleBar } from './FirstTime'
import { FolderItem, FolderLine } from './folder/Folder'
import NewVersion from './NewVersion'
import { useReads, type ClashRead, type VersionRead } from './reads'
import RulesLink from './send/RulesLink'
import RoundMarks, { type Marks } from './RoundMarks'
import { isCloudEnabled } from '../../../../lib/cloud/api-client'
import { useFolder } from './SectionLinks'
import Timeline from './history/Timeline'
import { clashes } from './clash/session'
import { session, useLines } from './session'
import { form, many, useR } from './strings'
import { tallyOf } from './review/list'
import { lastTaken } from '../../../../lib/workspace/round-send/copied'
import { asksOf, ORDER, settledLate, togetherOf, whyOf } from './today'
import { roundPath } from './view'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { fitsPath } from '../site/path'
import { outText } from '../site/seat-words'
import SiteLine from '../site/SiteLine'
import GiveCopy from './GiveCopy'
import { useS } from '../site/strings'
import TogetherLine from '../site/TogetherLine'
import SetsLine from '../site/SetsLine'
import { chainText, linesText } from './words'
import { toldOf } from './clash/affected'
import { groupText } from './clash/affected-words'
import { useC } from './clash/strings'
import { useClashT } from './viewer/clash-strings'

/** `minutes`: one paper for the client, of all its models. */
const SUB = ['tasks', 'activity', 'settings', 'minutes'] as const
const ProjectMinutes = page(() => import('./send/ProjectMinutes'))
type Sub = (typeof SUB)[number]
const subFromUrl = (): Sub | null => SUB.find((t) => t === new URLSearchParams(location.search).get('tab')) ?? null
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const link = `text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`
const NO_MARKS: Marks = new Map()
const siteOn = isSiteOn()

/** It had others to be crossed with, and nobody has done it with the versions of today, or where they are today: it is not calm. */
const crossed = ({ checked: c, project }: VersionRead): boolean => !!c && officialStreams(project).length > 1 && (c.clashes.state === 'out-of-date' || (c.clashes.state === 'not-searched' && !!c.clashes.elsewhere))

/** Beams that lost their wall cross nothing: they are not among the decisions, and it is said here. */
function LostText({ lost: { run, a } }: { lost: NonNullable<VersionRead['lost']> }) {
  const c = useC(), tr = useClashT(), { groups } = toldOf(run, a), more = groups.length - 1
  return <p data-testid="lost-text" className="mt-0.5 text-[13.5px] [overflow-wrap:anywhere]">{groupText(groups[0], c, tr).title}.{more > 0 && ` ${form(c('And {{n}} more thing/And {{n}} more things', { n: fmtInt(more) }), more, tr.lang)}.`}</p>
}

function Discipline({ v, first, above }: { v: VersionRead; /** The lines before it. */ above: readonly VersionRead[]; /** The one that asks for more: it has the main button. */ first: boolean }) {
  const tx = useTx(), j = useJ(), r = useR(), lang = wsLocale(), { project: p, d, state } = v
  const why = whyOf(v), again = useAgain(d.id) === 'working', making = useLines().some((l) => l.make === d.id && l.state !== 'done' && l.state !== 'failed')
  const mine = publishedIn(useGateLog(), p, streamOf(d)), tried = openOptions(p, streamOf(d))
  const says = again || making ? r('Comparing it…') : state === 'unread' ? r('This browser does not let us read what is kept here')
    : state === 'stale' ? r('It has to be compared again') : state === 'other' ? r('One of its versions looks like another building')
      : state === 'lost' ? r('What was kept of it is no longer in this browser') : state === 'none' ? r('It was never compared with the version before in this browser')
        : asksText(r, lang, asksOf(v), tallyOf(v.left, d.label)) || (crossed(v) ? r('Nothing new to decide in what was checked: its clashes have to be looked for') : state === 'first' ? r('First version: there is nothing to compare it with yet') : r('Nothing new to decide'))
  const twice = countedAbove(v, above)
  const act = why === 'back' || why === 'review' ? tx('Review') : why === 'half' ? r('Go on') : why === 'compare' ? r('Compare it now') : state === 'lost' ? tx('Open') : r('See the version')
  const run = (): void => (why === 'compare' ? session.make(p.id, d.id, d.fileName, `${p.name} · ${d.label}`) : (leaving(d.id), openWorkspace(state === 'lost' || !why ? roundPath(p.id, d.id) : reviewPath(p.id, d.id))))
  const name = [chainText(r, p, d), d.label].filter(Boolean).join(' · ')
  return (
    <li className="grid gap-x-8 py-4 border-b border-[var(--border)] sm:grid-cols-[minmax(0,1fr)_auto] items-start" data-testid="discipline" data-why={why ?? ''}>
      <div className="min-w-0">
        <h3 className={`flex flex-wrap items-baseline gap-x-3 font-semibold tracking-[-0.01em] [overflow-wrap:anywhere] ${why ? 'text-[18px]' : 'text-[15px]'}`}>{name}<span className="text-[13px] font-normal text-[var(--text-dim)]">{shortDay(d.at)}</span></h3>
        <p className={`mt-1 text-[14px] [overflow-wrap:anywhere] ${why ? 'font-medium' : 'text-[var(--text-dim)]'}`}>{says}</p>
        {v.fresh !== undefined && !again && !making && <p className="mt-0.5 text-[13.5px]" data-testid="fresh-clashes">{v.fresh ? many(r('{{n}} clash that was not in the version before/{{n}} clashes that were not in the version before'), v.fresh, lang) : r('No clash that was not in the version before')}</p>}
        {v.lost && !again && !making && <LostText lost={v.lost} />}
        {twice.n > 0 && !again && !making && <p className="mt-0.5 text-[13px] text-[var(--text-dim)]" data-testid="counted-above">{many(r('{{n}} about clashes is the same as in {{list}}: it is decided only once./{{n}} about clashes are the same as in {{list}}: they are decided only once.'), twice.n, lang, { list: listText(lang, twice.of.map((x) => chainText(r, p, x.d))) })}</p>}
        {verdict(p, d) !== 'unset' && <div className="mt-1"><VerdictLine project={p} d={d} /></div>}
        {mine && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{mine.d.label} · {j('Published by {{who}} on {{date}}.', { who: mine.e.by, date: new Date(mine.e.at).toLocaleDateString(lang) })}</p>}
        {tried.length > 0 && <p className="mt-1 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{r('Being tried, and not counted here')}: {tried.map((s) => [...linesText(r, p, s).slice(-1), latestIn(p, s)?.label].filter(Boolean).join(' ')).join(', ')}</p>}
      </div>
      <div data-from={d.id}>{state === 'unread' ? null : first && why && why !== 'compare'
        ? <Primary className="mt-3 sm:mt-0 !h-[44px] sm:!h-[38px] !px-5 justify-self-start" disabled={again || making} aria-label={`${act}: ${name}`} onClick={run}>{act}</Primary>
        : <button type="button" disabled={again || making} aria-label={`${act}: ${name}`} onClick={run} className={`justify-self-start inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-[28px] text-[14px] font-medium whitespace-nowrap disabled:opacity-50 ${link}`}>{act}<ArrowRight aria-hidden size={15} /></button>}</div>
    </li>
  )
}

/** Another count, of another thing: it never goes next to the problems of the data. */
function Clashes({ p, c }: { p: Project; c: ClashRead }) {
  const r = useR(), { t } = useS(), lang = wsLocale()
  if (c.state === 'alone') return null
  const found = c.total === 0 ? r('None found') : many(r('{{n}} clash/{{n}} clashes'), c.total, lang), on = c.at ? shortDay(c.at) : ''
  const says = c.state === 'unread' ? r('This browser does not let us read what is kept here') : c.state === 'never' ? r('Nobody has looked for them with these versions, so it is not known if there are any.')
    : c.state === 'old' && c.elsewhere ? r('{{found}} on {{date}}, with one of the models in another place.', { found, date: on })
      : c.out && c.state === 'partial' ? r('{{found}} on {{date}}, with models out of their place: they are not worth anything yet.', { found, date: on })
      : c.loose && c.state === 'partial' ? r('{{found}} on {{date}}, but it is not known if the models are in their place.', { found, date: on })
      : c.state === 'old' ? r('{{found}} on {{date}}, with versions that are not the last ones any more.', { found, date: on })
      : c.state === 'partial' ? r('{{found}} on {{date}}, but not everything could be measured.', { found, date: on }) : r('{{found}} on {{date}}, with these versions.', { found, date: on })
  const ran = c.state === 'partial' || (c.state === 'old' && c.elsewhere), wrong = siteOn && c.seats && (c.state === 'partial' || (c.state === 'old' && c.elsewhere)) ? outText(c.seats, (s) => chainText(r, p, s) || s.fileName, t, lang) : []
  if (siteOn && ran) wrong.push(...(c.odd ?? []).map((s) => t('{{b}} is not of its real size: its unit of length is wrong.', { b: chainText(r, p, s) || s.fileName })).filter((x) => !wrong.includes(x)))
  const act = c.state === 'never' ? r('Look for clashes') : c.state === 'old' ? r('Look again') : r('See the clashes')
  return (
    <div data-testid="project-clashes" data-state={c.state} className="grid gap-x-8 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto] items-start">
      <div className="min-w-0"><h3 className="text-[15px] font-medium">{r('Clashes between disciplines')}</h3>{wrong.length > 0 && <p data-testid="clashes-out" className="mt-1 text-[14px] font-medium [overflow-wrap:anywhere]">{wrong.map((x) => <span key={x} className="block">{x}</span>)}</p>}<p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{says}</p></div>
      {c.state !== 'unread' && <div className="flex flex-wrap gap-2 sm:justify-end">{wrong.length > 0 && <Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => openWorkspace(fitsPath(p.id))}>{t('See how they fit')}</Quiet>}<Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => { if (c.state === 'never' || c.state === 'old') clashes.start(p, c.deliveryId); openWorkspace(`${roundPath(p.id, c.deliveryId)}?view=clashes`) }}>{act}</Quiet></div>}
    </div>
  )
}

export default function ProjectPage({ project, onBack }: { project: Project; onBack: () => void }) {
  const tx = useTx(), j = useJ(), r = useR(), lang = wsLocale(), { can } = useAccess(), work = useWork({ sample: false })
  const [sub, setSub] = useState<Sub | null>(subFromUrl), [look, setLook] = useState<string | null>(null)
  const [viewing, setViewing] = useState<CdeFile | null>(null), [gone, setGone] = useState(false), [giving, setGiving] = useState(false), [over, setOver] = useState(false), [marks, setMarks] = useState<Marks>(NO_MARKS)
  const top = useRef<HTMLDivElement>(null), more = useRef<HTMLButtonElement | null>(null), folder = useFolder(project)
  const reads = useReads(useMemo(() => [project], [project])), clashes = reads.clashes.get(project.id), reading = reads.left > 0
  useCameBack(!reading)
  const issues = (useIssues() ?? []).filter((i) => i.projectId === project.id && isOpen(i)), late = issues.filter((i) => isOverdue(i, work.today)).length, settled = settledLate({ issues, projects: [project], versions: reads.versions, copied: (p, who) => lastTaken(p.deliveries.map((d) => d.id), who), day: work.today }).size
  const tasks = tasksOf(work.items, project.id).filter(openTask), lateTasks = tasks.filter((i) => isLate(i, work.today)).length
  const newer = newerRules(project.check, useRuleSets()), takes = !project.archived && !project.example && can('version.upload')
  const versions = [...reads.versions].filter((v) => v.project.id === project.id).sort((a, b) => rank(a) - rank(b) || Number(!!b.fresh) - Number(!!a.fresh) || b.d.at.localeCompare(a.d.at)), asks = !project.archived && versions.some((v) => whyOf(v) && whyOf(v) !== 'compare')
  const shown = project.deliveries.find((d) => d.id === look), both = togetherOf(versions)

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
    if (changeProjects((l) => removeProject(l, project.id))) { void dropIssues(ids); void dropRounds(ids); void dropClashRuns(ids); void dropDecisions([project.id]); void dropProofs(project.id); void dropSiteModels(ids); void dropFolders([project.id]); onBack() }
  }
  const photos = useProofCount(project.id)
  const go = (id: SectionId, to: string = id) => (canSee(id, can) ? { id, to } : null)
  const places = [
    [go('issues', `issues?project=${encodeURIComponent(project.id)}`), tx('Issues'), issues.length], [go('files', folder ? `files/${encodeURIComponent(folder)}` : 'files'), tx('Files'), 0],
    [go('scenes'), tx('Scenes'), 0], ...(isCloudEnabled() ? [[go('pages'), tx('Client pages'), 0], [go('certificates'), tx('Certificates'), 0], [go('reception'), tx('Reception'), 0]] as const : []),
  ] as const
  const count = (n: number) => (n > 0 ? <span className="ml-2 tabular-nums text-[var(--text-dim)]">{fmtInt(n)}</span> : null)

  const dialogs = <>
    {shown && <DeliveryDetail key={shown.id} project={project} d={shown} onClose={() => setLook(null)} onView={setViewing} onCompare={previous(project, shown.id) ? () => openWorkspace(roundPath(project.id, shown.id)) : undefined} />}
    {viewing && <FullViewer store={localCdeStore} f={viewing} profile={project.check.kind === 'profile' ? project.check.id : 'none'} onClose={() => setViewing(null)} />}
    {gone && (
      <Dialog title={tx('Delete {{name}}?', { name: project.name })} onClose={() => setGone(false)} footer={<><Quiet onClick={() => setGone(false)}>{tx('Cancel')}</Quiet><Danger onClick={remove}>{tx('Delete project')}</Danger></>}>
        {project.example ? <p className="text-[13px]">{r('The example goes away with everything made from it: its files, its issues and its tasks.')}</p> : <>
          <p className="text-[13px]">{j('Deliveries deleted with their history: {{count}}. This cannot be undone. The IFC files stay in Files.', { count: project.deliveries.length })}</p>
          {photos > 0 && <p className="mt-2 text-[13px]">{j('Its photos of the site are deleted too, and they cannot be made again: {{n}}.', { n: photos })}</p>}
          {tasksOf(work.items, project.id).length > 0 && <p className="mt-2 text-[13px]">{j('Its tasks are not deleted: they stay in Tasks, without a project.')}</p>}
        </>}
      </Dialog>
    )}
  </>
  const back = `inline-flex items-center min-h-[44px] min-w-[44px] sm:min-h-[32px] mb-2 max-w-full text-left text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[4px] ${ring}`

  if (sub) return (
    <div ref={top} data-testid="project-sub">
      <button type="button" onClick={() => open(null)} className={back}><span className="truncate">← {project.name}</span></button>
      <Head title={sub === 'tasks' ? tx('Tasks') : sub === 'activity' ? tx('Activity') : sub === 'minutes' ? r('Minutes for the client') : tx('Settings')} />
      {sub === 'tasks' && <ProjectTasks work={work} projectId={project.id} closed={project.archived} />}
      {sub === 'activity' && <RealActivity project={project.id} />}
      {sub === 'minutes' && <Suspense fallback={<Skeleton rows={6} />}><ProjectMinutes project={project} /></Suspense>}
      {sub === 'settings' && <Settings project={project} onDelete={() => setGone(true)} />}
      {dialogs}
    </div>
  )
  return (
    <div data-testid="real-project" className={over ? 'rounded-[10px] outline outline-2 outline-dashed outline-offset-8 outline-[var(--accent)]' : ''}
      // Dropped on its page, there is nothing to ask about the project.
      onDragOver={takes ? (e) => { if (hasFiles(e.dataTransfer)) { e.preventDefault(); setOver(true) } } : undefined} onDragLeave={takes ? (e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) } : undefined}
      onDrop={takes ? (e) => { setOver(false); if (hasFiles(e.dataTransfer)) { e.preventDefault(); void filesFrom(e.dataTransfer, siteOn).then((f) => session.take(f, { into: project.id })) } } : undefined}>
      <button type="button" onClick={onBack} className={back}>{tx('← Projects')}</button>
      <Head title={project.name} sub={project.client || undefined} action={<>
        {takes && project.deliveries.length > 0 && <NewVersion into={project.id} quiet={asks || reading} />}
        <Pop label={tx('More')} align="end" width={250} button={({ open: on, toggle, ref }) => <button ref={(el) => { (ref as React.MutableRefObject<HTMLButtonElement | null>).current = el; more.current = el }} type="button" aria-haspopup="dialog" aria-expanded={on} onClick={toggle} className={`inline-flex items-center gap-1.5 h-[44px] sm:h-[34px] px-3 rounded-[8px] border border-[var(--border)] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}>{tx('More')}<ChevronDown aria-hidden size={14} /></button>}>
          {(close) => <div className="py-1.5" data-testid="project-more">
            {places.map(([to, label, n]) => to && <MenuItem key={to.id} onClick={() => { close(); openWorkspace(to.to) }}>{label}{count(n)}</MenuItem>)}
            <div className="my-1.5 border-t border-[var(--border)]" />
            {takes && <><RulesLink project={project} /><FolderItem project={project} /></>}
            <MenuItem onClick={() => { close(); open('tasks') }}>{tx('Tasks')}{count(tasks.length)}</MenuItem>
            <MenuItem onClick={() => { close(); open('activity') }}>{tx('Activity')}</MenuItem>
            {project.deliveries.length > 0 && <MenuItem onClick={() => { close(); open('minutes') }}>{r('Minutes for the client')}</MenuItem>}
            {!project.example && <MenuItem onClick={() => { close(); setGiving(true) }}>{r('Give this project to somebody')}</MenuItem>}
            {project.deliveries.length > 0 && <MenuItem onClick={() => { close(); exportHistory(project, tx, j) }}>{j('Export history (CSV)')}</MenuItem>}
            <MenuItem onClick={() => { close(); open('settings') }}>{tx('Settings')}</MenuItem>
          </div>}
        </Pop>
      </>} />
      {project.example && <ExampleBar project={project} />}
      {project.archived && <Banner tone="info" title={j('Archived. It stays here, out of the list.')} action={<Quiet onClick={() => changeProjects((l) => setArchived(l, project.id, false))}>{j('Bring back')}</Quiet>} />}
      {newer && !project.archived && (
        <Banner tone="info" title={j('Your rules have a newer version: v{{a}}. This project checks against v{{b}}.', { a: newer.version, b: newer.from })}
          action={<Quiet onClick={() => void ruleSetCheck(newer.set).then((check) => { if (check) changeProjects((l) => updateProject(l, project.id, { check })) })}>{j('Use v{{n}} from now on', { n: newer.version })}</Quiet>}>
          {j('Deliveries already checked keep their result.')}
        </Banner>
      )}
      {(issues.length > 0 || lateTasks > 0) && <p className="-mt-3 mb-4 flex flex-wrap gap-x-5 text-[13.5px]">
        {issues.length > 0 && <button type="button" onClick={() => openWorkspace(`issues?project=${encodeURIComponent(project.id)}`)} className={`min-h-[44px] sm:min-h-[28px] ${link}`}>{many(r('{{n}} open issue/{{n}} open issues'), issues.length, lang)}</button>}
        {late > 0 && <button type="button" onClick={() => openWorkspace(`issues?tab=overdue&project=${encodeURIComponent(project.id)}`)} className={`min-h-[44px] sm:min-h-[28px] ${link} !text-[var(--danger)]`}>{many(r('{{n}} overdue issue/{{n}} overdue issues'), late, lang)}{settled > 0 && ` (${many(r('{{n}} of them looks fixed or has an answer/{{n}} of them look fixed or have an answer'), settled, lang)})`}</button>}
        {lateTasks > 0 && <button type="button" onClick={() => open('tasks')} className={`min-h-[44px] sm:min-h-[28px] ${link} !text-[var(--danger)]`}>{j('Overdue tasks: {{n}}', { n: lateTasks })}</button>}
      </p>}

      {takes && <FolderLine project={project} />}
      {project.deliveries.length === 0 ? takes && <><AddDelivery project={project} onAdded={() => undefined} />{siteOn && <div className="mt-8"><SiteLine project={project} /></div>}</> : <>
        {siteOn && <SiteLine project={project} at="top" />}
        <RoundMarks project={project} onMarks={setMarks} />
        <section aria-label={r('Disciplines')}>
          {both.twice > 0 && <p data-testid="decisions-together" className="mb-2 text-[13.5px] text-[var(--text-dim)]">{many(r('{{n}} decision in all/{{n}} decisions in all'), both.left, lang)}</p>}
          {versions.length > 0 && <ul className="border-t border-[var(--border)]" data-testid="disciplines">{versions.map((v, i) => <Discipline key={v.d.id} v={v} above={versions.slice(0, i)} first={i === 0 && !project.archived} />)}</ul>}
          {reading && <div className="mt-3"><Skeleton rows={versions.length ? 1 : 2} /></div>}
          {/* Before what is between models: who has only photos and plans to put does not look for them under four blocks. */}
          {siteOn && <SiteLine project={project} at="end" />}
          {!reading && clashes && <Clashes p={project} c={clashes} />}
          {siteOn && <TogetherLine project={project} />}
          {siteOn && <SetsLine project={project} />}
        </section>
        <Timeline project={project} marks={marks} onLook={setLook} />
      </>}
      {dialogs}
      {giving && <GiveCopy project={project} onClose={() => setGiving(false)} />}
    </div>
  )
}

/** The one that asks for something more urgent first; the ones that ask for nothing, last. */
const rank = (v: VersionRead): number => { const w = whyOf(v); return w ? ORDER.indexOf(w) : ORDER.length }
