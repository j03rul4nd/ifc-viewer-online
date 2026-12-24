// A project, with the round on: how is each discipline, and what does it ask
// for? One line for each, the one that asks for more on top; then its versions.
// What is not an answer to that is under "More".

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, ChevronDown, ChevronRight } from 'lucide-react'
import { Banner, Danger, DataList, Dialog, Head, Primary, Quiet, Skeleton, fmtInt, inputClass } from '../../ui'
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
import { openOptions } from '../../../../lib/workspace/projects/lines'
import { inStream, latestIn, previous, removeProject, setArchived, streamOf, updateProject, verdict, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, dropIssues } from '../../../../lib/workspace/projects/store'
import { dropDecisions } from '../../../../lib/workspace/decide/log'
import { dropClashRuns } from '../../../../lib/workspace/round-clash/store'
import { dropRounds, getRound } from '../../../../lib/workspace/round/store'
import type { RoundCounts } from '../../../../lib/workspace/round/types'
import { newerRules, ruleSetCheck, useRuleSets } from '../../../../lib/workspace/rules/store'
import { isLate, isOpen as openTask } from '../../../../lib/workspace/work/model'
import { useWork } from '../../work/useWork'
import { FullViewer } from '../FilePreview'
import { openWorkspace } from '../MyChecklist'
import RealActivity from '../RealActivity'
import AddDelivery from '../projects/AddDelivery'
import Comparison from '../projects/Comparison'
import DeliveryDetail, { VerdictLine } from '../projects/DeliveryDetail'
import { checkName } from '../projects/ProjectForm'
import ProjectTasks, { tasksOf } from '../projects/ProjectTasks'
import { Settings, exportHistory } from '../projects/RealProjects'
import ScoreHistory from '../projects/ScoreHistory'
import { useJ } from '../projects/strings'
import { useAgain } from './again'
import { asksText } from './asks-text'
import { reviewPath } from './asks'
import { leaving, useCameBack } from './came-back'
import { filesFrom, hasFiles } from './drop'
import { leaveExample } from './example-run'
import { ExampleBar } from './FirstTime'
import NewVersion from './NewVersion'
import { useReads, type ClashRead, type VersionRead } from './reads'
import RoundAction from './RoundAction'
import RoundMarks, { OtherMark, type Marks } from './RoundMarks'
import { useFolder } from './SectionLinks'
import { session, useLines } from './session'
import { many, useR } from './strings'
import { asksOf, decidedOf, ORDER, whyOf } from './today'
import { roundPath } from './view'
import { chainText, linesText } from './words'

const SUB = ['tasks', 'activity', 'settings'] as const
type Sub = (typeof SUB)[number]
const subFromUrl = (): Sub | null => SUB.find((t) => t === new URLSearchParams(location.search).get('tab')) ?? null
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const link = `text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`
/** Versions on show at first; a project keeps up to a hundred. */
const SHOW = 8, MORE = 20
const NO_MARKS: Marks = new Map()

/** What a delivery says of its checks; with a round, also what became of each problem. */
function useFigures() {
  const r = useR(), lang = wsLocale()
  return (p: Project, d: Delivery, counts: RoundCounts | null, accepted: number): string => {
    const b = previous(p, d.id), change = b && b.checkKey === d.checkKey ? d.score - b.score : 0
    const score = [r('score {{n}}', { n: d.score }), change !== 0 && b && (change > 0 ? r('{{n}} more than {{label}}', { n: change, label: b.label }) : r('{{n}} less than {{label}}', { n: -change, label: b.label }))].filter(Boolean).join(', ')
    const still = counts && !counts.new && !counts.fixed && !counts.gone && !counts.unknown
    const since = still ? counts.same > 0 && r('the same ones as in the version before') : counts && b ? [
      many(r('{{n}} is new/{{n}} are new'), counts.new, lang), counts.fixed > 0 && many(r('{{n}} was fixed/{{n}} were fixed'), counts.fixed, lang),
      counts.gone > 0 && (counts.gone === 1 ? r('1 went away with its element') : r('{{n}} went away with their elements', { n: fmtInt(counts.gone) })),
      counts.unknown > 0 && (counts.unknown === 1 ? r('1 could not be compared') : r('{{n}} could not be compared', { n: fmtInt(counts.unknown) })),
    ].filter(Boolean).join(', ') : ''
    return [score, [many(r('{{n}} problem/{{n}} problems'), d.total, lang), accepted > 0 && many(r('{{n}} accepted/{{n}} accepted'), accepted, lang)].filter(Boolean).join(', '), since].filter(Boolean).join(' · ')
  }
}

function Discipline({ v, first, onScore }: { v: VersionRead; /** The one that asks for more: it has the main button. */ first: boolean; onScore: (d: Delivery) => void }) {
  const tx = useTx(), j = useJ(), r = useR(), lang = wsLocale(), { project: p, d, state } = v, figures = useFigures()
  const why = whyOf(v), before = v.checked?.problems.left.n ?? 0, again = useAgain(d.id) === 'working', making = useLines().some((l) => l.make === d.id && l.state !== 'done' && l.state !== 'failed')
  const mine = publishedIn(useGateLog(), p, streamOf(d)), tried = openOptions(p, streamOf(d))
  const says = again || making ? r('Comparing it…') : state === 'unread' ? r('This browser does not let us read what is kept here')
    : state === 'stale' ? r('It has to be compared again') : state === 'other' ? r('One of its versions looks like another building')
      : state === 'lost' ? r('What was kept of it is no longer in this browser') : state === 'none' ? r('It was never compared with the version before in this browser')
        : [asksText(r, lang, asksOf(v), decidedOf(v)) || (state === 'first' ? r('First version: there is nothing to compare it with yet') : r('Nothing new to decide')), before > 0 && many(r('{{n}} from before that nobody has decided about/{{n}} from before that nobody has decided about'), before, lang)].filter(Boolean).join(' · ')
  const act = why === 'back' || why === 'review' ? tx('Review') : why === 'half' ? r('Go on') : why === 'compare' ? r('Compare it now') : state === 'lost' ? tx('Open') : r('See the round')
  const run = (): void => (why === 'compare' ? session.make(p.id, d.id, d.fileName, `${p.name} · ${d.label}`) : (leaving(d.id), openWorkspace(state === 'lost' ? roundPath(p.id, d.id) : reviewPath(p.id, d.id))))
  const name = [chainText(r, p, d), d.label].filter(Boolean).join(' · ')
  return (
    <li className="grid gap-x-8 py-4 border-b border-[var(--border)] sm:grid-cols-[minmax(0,1fr)_auto] items-start" data-testid="discipline" data-why={why ?? ''}>
      <div className="min-w-0">
        <h3 className={`flex flex-wrap items-baseline gap-x-3 font-semibold tracking-[-0.01em] [overflow-wrap:anywhere] ${why ? 'text-[18px]' : 'text-[15px]'}`}>{name}<span className="text-[13px] font-normal text-[var(--text-dim)]">{shortDay(d.at)}</span></h3>
        <p className={`mt-1 text-[14px] [overflow-wrap:anywhere] ${why ? 'font-medium' : 'text-[var(--text-dim)]'}`}>{says}</p>
        <p className="mt-1 text-[13px] text-[var(--text-dim)] tabular-nums [overflow-wrap:anywhere]"><button type="button" onClick={() => onScore(d)} className={`text-left min-h-[44px] sm:min-h-0 hover:underline rounded-[4px] ${ring}`}>{r('Data rules')}: {figures(p, d, v.counts, v.checked?.problems.accepted ?? 0)}</button></p>
        {verdict(p, d) !== 'unset' && <div className="mt-1"><VerdictLine project={p} d={d} /></div>}
        {mine && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{mine.d.label} · {j('Published by {{who}} on {{date}}.', { who: mine.e.by, date: new Date(mine.e.at).toLocaleDateString(lang) })}</p>}
        {tried.length > 0 && <p className="mt-1 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{r('Being tried, and not counted here')}: {tried.map((s) => [...linesText(r, p, s).slice(-1), latestIn(p, s)?.label].filter(Boolean).join(' ')).join(', ')}</p>}
      </div>
      <div data-from={d.id}>{state === 'unread' ? null : first && why && why !== 'compare'
        ? <Primary className="mt-3 sm:mt-0 !h-[44px] sm:!h-[38px] !px-5 justify-self-start" disabled={again || making} aria-label={`${act}: ${name}`} onClick={run}>{act}</Primary>
        : <button type="button" disabled={again || making} aria-label={`${act}: ${name}`} onClick={run} className={`justify-self-start inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[28px] text-[14px] font-medium whitespace-nowrap disabled:opacity-50 ${link}`}>{act}<ArrowRight aria-hidden size={15} /></button>}</div>
    </li>
  )
}

/** Another count, of another thing: it never goes next to the problems of the data. */
function Clashes({ p, c }: { p: Project; c: ClashRead }) {
  const r = useR(), lang = wsLocale()
  if (c.state === 'alone') return null
  const found = c.total === 0 ? r('None found') : many(r('{{n}} clash/{{n}} clashes'), c.total, lang), on = c.at ? shortDay(c.at) : ''
  const says = c.state === 'unread' ? r('This browser does not let us read what is kept here') : c.state === 'never' ? r('Nobody has looked for them with these versions, so it is not known if there are any.')
    : c.state === 'old' ? r('{{found}} on {{date}}, with versions that are not the last ones any more.', { found, date: on })
      : c.state === 'partial' ? r('{{found}} on {{date}}, but not everything could be measured.', { found, date: on }) : r('{{found}} on {{date}}, with these versions.', { found, date: on })
  const act = c.state === 'never' ? r('Look for clashes') : c.state === 'old' ? r('Look again') : r('See the clashes')
  return (
    <div data-testid="project-clashes" data-state={c.state} className="grid gap-x-8 gap-y-3 py-5 sm:grid-cols-[minmax(0,1fr)_auto] items-start">
      <div className="min-w-0"><h3 className="text-[15px] font-medium">{r('Clashes between disciplines')}</h3><p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{says}</p></div>
      {c.state !== 'unread' && <Quiet className="!h-[44px] sm:!h-[36px] justify-self-start" onClick={() => openWorkspace(`${reviewPath(p.id, c.deliveryId)}?view=clashes`)}>{act}</Quiet>}
    </div>
  )
}

/** Counts of the versions on show, read when they are shown. */
function useCounts(list: readonly Delivery[]): ReadonlyMap<string, RoundCounts | null> {
  const [counts, set] = useState<ReadonlyMap<string, RoundCounts | null>>(new Map()), ids = list.map((d) => d.id).join()
  useEffect(() => {
    let live = true
    void (async () => { const out = new Map<string, RoundCounts | null>(); for (const id of ids.split(',').filter(Boolean)) { const x = await getRound(id).catch(() => null); if (!live) return; out.set(id, x && x.fromId && !x.model.failure ? x.counts : null) } set(out) })()
    return () => { live = false }
  }, [ids])
  return counts
}

function History({ project: p, marks, onLook, onCompare }: { project: Project; marks: Marks; onLook: (id: string) => void; onCompare: (from: string, to: string) => void }) {
  const tx = useTx(), j = useJ(), r = useR(), [only, setOnly] = useState(''), [n, setN] = useState(SHOW), log = useGateLog()
  const rows = useMemo(() => [...p.deliveries].reverse(), [p.deliveries]), chains = [...new Set(rows.map(streamOf))]
  const list = rows.filter((d) => !only || `s:${streamOf(d)}` === only), shown = list.slice(0, n), counts = useCounts(shown)
  const cell = (d: Delivery, k: 'new' | 'fixed' | 'gone') => { const c = marks.has(d.id) ? null : counts.get(d.id); return <span className="tabular-nums text-[var(--text-dim)]">{c ? fmtInt(c[k]) : '—'}</span> }
  return (
    <section aria-labelledby="versions" className="mt-10" data-testid="history">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-3">
        <h2 id="versions" className="text-[16px] font-semibold">{r('Versions')} <span className="font-normal text-[var(--text-dim)] tabular-nums">{fmtInt(list.length)}</span></h2>
        {chains.length > 1 && <select aria-label={r('Which discipline')} className={`${inputClass} !w-auto max-w-full !h-[44px] sm:!h-[34px]`} value={only} onChange={(e) => { setOnly(e.target.value); setN(SHOW) }}>
          <option value="">{r('All disciplines')}</option>
          {chains.map((s) => <option key={s} value={`s:${s}`}>{chainText(r, p, { stream: s }) || r('No discipline')}</option>)}
        </select>}
      </div>
      <div className="[&_button]:min-h-[44px] sm:[&_button]:min-h-0"><DataList rows={shown} rowKey={(d) => d.id} primaryHeader={j('Version')}
        primary={(d) => <><button type="button" onClick={() => onLook(d.id)} className={`font-medium text-left min-w-[44px] sm:min-w-0 hover:underline rounded-[4px] ${ring}`}>{[chains.length > 1 && chainText(r, p, d), d.label].filter(Boolean).join(' · ')}</button>{publishedIn(log, p, streamOf(d))?.d.id === d.id && <span className="ml-2 text-[12px] text-[var(--ok)]">{j('Published')}</span>}
          <span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{d.fileName} · {shortDay(d.at)}</span>{d.note && <span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{d.note}</span>}{marks.get(d.id) === 'other' && <OtherMark project={p} deliveryId={d.id} label={d.label} />}</>}
        columns={[
          { key: 'score', header: tx('Score'), cell: (d) => <span className="tabular-nums">{d.score}</span> },
          { key: 'total', header: r('Problems'), cell: (d) => <span className="tabular-nums">{fmtInt(d.total)}</span> },
          { key: 'new', header: j('New ones'), cell: (d) => cell(d, 'new') }, { key: 'fixed', header: j('Fixed ones'), cell: (d) => cell(d, 'fixed') },
          { key: 'gone', header: r('Gone with their element'), cell: (d) => cell(d, 'gone'), desktopOnly: true },
        ]}
        actions={(d) => { const b = previous(p, d.id); return <RoundAction project={p} d={d} compare={b && <Quiet onClick={() => onCompare(b.id, d.id)}>{j('Compare')}</Quiet>}><Quiet onClick={() => onLook(d.id)}>{j('Details')}</Quiet></RoundAction> }} /></div>
      {list.length > shown.length && <Quiet className="mt-3 !h-[44px] sm:!h-[34px]" onClick={() => setN(n + MORE)}>{r('Show more ({{n}})', { n: fmtInt(list.length - shown.length) })}</Quiet>}
      {chains.some((s) => inStream(p, s).length > 1) && <details className="group mt-4">
        <summary className={`list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] text-[14px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`}><ChevronRight aria-hidden size={14} className="transition-transform group-open:rotate-90" />{r('The score, version by version')}</summary>
        <ScoreHistory project={p} onOpen={onLook} nameOf={(s) => chainText(r, p, { stream: s })} />
      </details>}
    </section>
  )
}

export default function ProjectPage({ project, onBack }: { project: Project; onBack: () => void }) {
  const tx = useTx(), j = useJ(), r = useR(), lang = wsLocale(), { can } = useAccess(), work = useWork({ sample: false })
  const [sub, setSub] = useState<Sub | null>(subFromUrl), [look, setLook] = useState<string | null>(null), [compare, setCompare] = useState<{ from: string; to: string } | null>(null)
  const [viewing, setViewing] = useState<CdeFile | null>(null), [gone, setGone] = useState(false), [over, setOver] = useState(false), [marks, setMarks] = useState<Marks>(NO_MARKS)
  const top = useRef<HTMLDivElement>(null), more = useRef<HTMLButtonElement | null>(null), folder = useFolder(project)
  const reads = useReads(useMemo(() => [project], [project])), clashes = reads.clashes.get(project.id), reading = reads.left > 0
  useCameBack(!reading)
  const issues = (useIssues() ?? []).filter((i) => i.projectId === project.id && isOpen(i)), late = issues.filter((i) => isOverdue(i, work.today)).length
  const tasks = tasksOf(work.items, project.id).filter(openTask), lateTasks = tasks.filter((i) => isLate(i, work.today)).length
  const newer = newerRules(project.check, useRuleSets()), takes = !project.archived && !project.example && can('version.upload')
  const versions = [...reads.versions].filter((v) => v.project.id === project.id).sort((a, b) => rank(a) - rank(b) || b.d.at.localeCompare(a.d.at)), asks = !project.archived && versions.some((v) => whyOf(v) && whyOf(v) !== 'compare')
  const shown = project.deliveries.find((d) => d.id === look)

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
    if (changeProjects((l) => removeProject(l, project.id))) { void dropIssues(ids); void dropRounds(ids); void dropClashRuns(ids); void dropDecisions([project.id]); onBack() }
  }
  const go = (id: SectionId, to: string = id) => (canSee(id, can) ? { id, to } : null)
  const places = [
    [go('issues', `issues?project=${encodeURIComponent(project.id)}`), tx('Issues'), issues.length], [go('files', folder ? `files/${encodeURIComponent(folder)}` : 'files'), tx('Files'), 0],
    [go('scenes'), tx('Scenes'), 0], [go('pages'), tx('Client pages'), 0], [go('certificates'), tx('Certificates'), 0], [go('reception'), tx('Reception'), 0],
  ] as const
  const count = (n: number) => (n > 0 ? <span className="ml-2 tabular-nums text-[var(--text-dim)]">{fmtInt(n)}</span> : null)

  const dialogs = <>
    {shown && <DeliveryDetail key={shown.id} project={project} d={shown} onClose={() => setLook(null)} onView={setViewing} onCompare={previous(project, shown.id) ? () => { setLook(null); setCompare({ from: previous(project, shown.id)!.id, to: shown.id }) } : undefined} />}
    {compare && <Comparison project={project} {...compare} onClose={() => setCompare(null)} />}
    {viewing && <FullViewer store={localCdeStore} f={viewing} profile={project.check.kind === 'profile' ? project.check.id : 'none'} onClose={() => setViewing(null)} />}
    {gone && (
      <Dialog title={tx('Delete {{name}}?', { name: project.name })} onClose={() => setGone(false)} footer={<><Quiet onClick={() => setGone(false)}>{tx('Cancel')}</Quiet><Danger onClick={remove}>{tx('Delete project')}</Danger></>}>
        {project.example ? <p className="text-[13px]">{r('The example goes away with everything made from it: its files, its issues and its tasks.')}</p> : <>
          <p className="text-[13px]">{j('Deliveries deleted with their history: {{count}}. This cannot be undone. The IFC files stay in Files.', { count: project.deliveries.length })}</p>
          {tasksOf(work.items, project.id).length > 0 && <p className="mt-2 text-[13px]">{j('Its tasks are not deleted: they stay in Tasks, without a project.')}</p>}
        </>}
      </Dialog>
    )}
  </>
  const back = `inline-flex items-center min-h-[44px] min-w-[44px] sm:min-h-[32px] mb-2 max-w-full text-left text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[4px] ${ring}`

  if (sub) return (
    <div ref={top} data-testid="project-sub">
      <button type="button" onClick={() => open(null)} className={back}><span className="truncate">← {project.name}</span></button>
      <Head title={sub === 'tasks' ? tx('Tasks') : sub === 'activity' ? tx('Activity') : tx('Settings')} />
      {sub === 'tasks' && <ProjectTasks work={work} projectId={project.id} closed={project.archived} />}
      {sub === 'activity' && <RealActivity project={project.id} />}
      {sub === 'settings' && <Settings project={project} onDelete={() => setGone(true)} />}
      {dialogs}
    </div>
  )
  return (
    <div data-testid="real-project" className={over ? 'rounded-[10px] outline outline-2 outline-dashed outline-offset-8 outline-[var(--accent)]' : ''}
      // Dropped on its page, there is nothing to ask about the project.
      onDragOver={takes ? (e) => { if (hasFiles(e.dataTransfer)) { e.preventDefault(); setOver(true) } } : undefined} onDragLeave={takes ? (e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false) } : undefined}
      onDrop={takes ? (e) => { setOver(false); if (hasFiles(e.dataTransfer)) { e.preventDefault(); void filesFrom(e.dataTransfer).then((f) => session.take(f, { into: project.id })) } } : undefined}>
      <button type="button" onClick={onBack} className={back}>{tx('← Projects')}</button>
      <Head title={project.name} sub={[project.client, `${tx('Checked against')}: ${checkName(project.check, j)}`].filter(Boolean).join(' · ')} action={<>
        {takes && project.deliveries.length > 0 && <NewVersion into={project.id} quiet={asks || reading} />}
        <Pop label={tx('More')} align="end" width={250} button={({ open: on, toggle, ref }) => <button ref={(el) => { (ref as React.MutableRefObject<HTMLButtonElement | null>).current = el; more.current = el }} type="button" aria-haspopup="dialog" aria-expanded={on} onClick={toggle} className={`inline-flex items-center gap-1.5 h-[44px] sm:h-[34px] px-3 rounded-[8px] border border-[var(--border)] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}>{tx('More')}<ChevronDown aria-hidden size={14} /></button>}>
          {(close) => <div className="py-1.5" data-testid="project-more">
            {places.map(([to, label, n]) => to && <MenuItem key={to.id} onClick={() => { close(); openWorkspace(to.to) }}>{label}{count(n)}</MenuItem>)}
            <div className="my-1.5 border-t border-[var(--border)]" />
            <MenuItem onClick={() => { close(); open('tasks') }}>{tx('Tasks')}{count(tasks.length)}</MenuItem>
            <MenuItem onClick={() => { close(); open('activity') }}>{tx('Activity')}</MenuItem>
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
        {late > 0 && <button type="button" onClick={() => openWorkspace(`issues?tab=overdue&project=${encodeURIComponent(project.id)}`)} className={`min-h-[44px] sm:min-h-[28px] ${link} !text-[var(--danger)]`}>{many(r('{{n}} overdue issue/{{n}} overdue issues'), late, lang)}</button>}
        {lateTasks > 0 && <button type="button" onClick={() => open('tasks')} className={`min-h-[44px] sm:min-h-[28px] ${link} !text-[var(--danger)]`}>{j('Overdue tasks: {{n}}', { n: lateTasks })}</button>}
      </p>}

      {project.deliveries.length === 0 ? takes && <AddDelivery project={project} onAdded={() => undefined} /> : <>
        <RoundMarks project={project} onMarks={setMarks} />
        <section aria-label={r('Disciplines')}>
          {versions.length > 0 && <ul className="border-t border-[var(--border)]" data-testid="disciplines">{versions.map((v, i) => <Discipline key={v.d.id} v={v} first={i === 0 && !project.archived} onScore={(d) => setLook(d.id)} />)}</ul>}
          {reading && <div className="mt-3"><Skeleton rows={versions.length ? 1 : 2} /></div>}
          {!reading && clashes && <Clashes p={project} c={clashes} />}
        </section>
        <History project={project} marks={marks} onLook={setLook} onCompare={(from, to) => setCompare({ from, to })} />
      </>}
      {dialogs}
    </div>
  )
}

/** The one that asks for something more urgent first; the ones that ask for nothing, last. */
const rank = (v: VersionRead): number => { const w = whyOf(v); return w ? ORDER.indexOf(w) : ORDER.length }
