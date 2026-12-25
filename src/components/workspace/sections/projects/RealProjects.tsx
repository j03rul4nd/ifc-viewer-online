// The user's own projects: the list, and one project with its deliveries and
// settings. Everything here is saved on this device (lib/workspace/projects).

import { Suspense, useMemo, useRef, useState } from 'react'
import { page } from '../../page'
import {
  Panel, Head, Primary, Quiet, Danger, Empty, DataList, Sparkline, Tabs, Dialog, SettingGroup, SettingRow, Banner, Skeleton,
  scoreColor, fmtInt, inputClass,
} from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import type { CdeFile } from '../../../../lib/workspace/cde/model'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { createProject, inStream, latest, previous, removeProject, scoreDrop, setArchived, streamOf, updateProject, verdict, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, dropIssues } from '../../../../lib/workspace/projects/store'
import { publishedIn, useGateLog } from '../../../../lib/workspace/projects/gate'
import { csvCell } from '../../../../lib/meeting/minutes'
import { FullViewer } from '../FilePreview'
import { makeBackup, restoreBackup, type Lacking } from '../../../../lib/workspace/projects/backup'
import { isZip, makeFullBackup, restoreFullBackup } from '../../../../lib/workspace/projects/full-backup'
import { markBackup, useLastBackup } from '../../../../lib/workspace/projects/last-backup'
import { requestPersistence } from '../../../../lib/opfs-cache'
import AddDelivery from './AddDelivery'
import Comparison, { signed } from './Comparison'
import DeliveryDetail, { VerdictLine } from './DeliveryDetail'
import { newerRules, ruleSetCheck, useRuleSets } from '../../../../lib/workspace/rules/store'
import FollowUpSettings from './FollowUpSettings'
import ProjectForm, { blankForm, checkName, minOf, type FormState } from './ProjectForm'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { isOpen, isOverdue } from '../../../../lib/workspace/issues/model'
import { issueUrl } from '../issues/shared'
import { useJ, type Jt } from './strings'
import ProjectTasks, { tasksOf } from './ProjectTasks'
import RealActivity from '../RealActivity'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { chainName } from './chain-name'
import ScoreHistory from './ScoreHistory'
import { useWork } from '../../work/useWork'
import { isLate, isOpen as openTask } from '../../../../lib/workspace/work/model'
import { localDayOf } from '../../../../lib/site/local-date'
import { dropFolders } from '../../../../lib/workspace/round/folder-store'
import { dropRounds } from '../../../../lib/workspace/round/store'
import { dropProofs, dropSiteModels, proofCount, useProofCount } from '../../../../lib/evidence/store'
import { dropDecisions } from '../../../../lib/workspace/decide/log'
import SectionLinks, { ProjectLinks } from '../round/SectionLinks'
import { dropClashRuns } from '../../../../lib/workspace/round-clash/store'
import { useRoundOn } from '../round/on'
import type { Marks } from '../round/RoundMarks'

const ProjectPage = page(() => import('../round/ProjectPage'))
const NewVersion = page(() => import('../round/NewVersion'))
const RoundAction = page(() => import('../round/RoundAction'))
const RoundMarks = page(() => import('../round/RoundMarks'))
const OtherMark = page(() => import('../round/RoundMarks').then((m) => ({ default: m.OtherMark })))

const day = (iso: string): string => new Date(iso).toLocaleDateString(wsLocale())

const NO_MARKS: Marks = new Map()

/** Nothing new and nothing fixed with another total is not "no change": the two could not be compared. */
const compared = (p: Project, d: Delivery): boolean => { const b = previous(p, d.id); return !!b && !d.recount && (d.newIssues > 0 || d.fixedIssues > 0 || d.total === b.total) }

export function NewProject({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const tx = useTx(), j = useJ(), round = useRoundOn()
  const [f, setF] = useState<FormState>(blankForm)
  const [failed, setFailed] = useState(false)
  const create = (): void => {
    let id = ''
    const ok = changeProjects((l) => { const [next, p] = createProject(l, { ...f, minScore: minOf(f.min) }); id = p?.id ?? ''; return next })
    // Something to keep: ask the browser not to clear it when space runs short.
    if (ok && id) { requestPersistence(); onCreated(id) } else setFailed(true)
  }
  return (
    <Dialog title={tx('New project')} onClose={onClose} footer={<><Quiet onClick={onClose}>{tx('Cancel')}</Quiet><Primary disabled={f.name.trim().length < 2} onClick={create}>{j('Create project')}</Primary></>}>
      {failed && <p role="alert" className="mb-3 text-[12.5px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
      {/* Enter in a field creates it. In the one with a list, it chooses from the list. */}
      <div onKeyDown={round ? (e) => { if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(e.target as HTMLElement).matches('input:not([list]):not([type=file]):not([role=combobox])') || f.name.trim().length < 2) return; e.preventDefault(); create() } : undefined}><ProjectForm value={f} onChange={setF} /></div>
    </Dialog>
  )
}

type Sort = 'recent' | 'score_asc' | 'name'

interface Note { note: string | null; onNote: (s: string | null) => void }

export function RealList({ projects, onOpen, onNew, ...note }: Note & { projects: Project[]; onOpen: (id: string) => void; onNew: () => void }) {
  const tx = useTx(), j = useJ(), round = useRoundOn()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('recent')
  const [old, setOld] = useState(false)
  const archived = projects.filter((p) => p.archived).length
  const work = useWork({ sample: false })
  const issues = useIssues() ?? []
  const open = (id: string) => { const l = issues.filter((i) => i.projectId === id && isOpen(i)); return { open: l.length, late: l.filter((i) => isOverdue(i, work.today)).length } }
  const count = (t: { open: number; late: number }) => (t.open
    ? <span className="tabular-nums">{fmtInt(t.open)}{t.late > 0 && <span className="text-[12px] text-[var(--danger)]"> · {j('Late: {{n}}', { n: t.late })}</span>}</span>
    : <span className="text-[var(--text-faint)]">—</span>)
  const tasks = (id: string) => { const l = tasksOf(work.items, id).filter(openTask); return { open: l.length, late: l.filter((i) => isLate(i, work.today)).length } }
  const showOld = old && archived > 0
  const rows = useMemo(() => {
    const words = q.toLowerCase().trim()
    return projects.filter((p) => !!p.archived === showOld && (!words || `${p.name} ${p.client} ${p.discipline}`.toLowerCase().includes(words)))
      .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'score_asc' ? (latest(a)?.score ?? 101) - (latest(b)?.score ?? 101) : b.updated.localeCompare(a.updated))
  }, [projects, q, sort, showOld])
  return (
    <>
      <Head title={tx('Projects')} sub={round ? undefined : tx('Each delivery keeps its Health Score, so you can see whether a model got better or worse — and prove it.')} action={round ? <><Quiet onClick={onNew}>{tx('New project')}</Quiet><Suspense fallback={null}><NewVersion /></Suspense></> : <Primary onClick={onNew}>{tx('New project')}</Primary>} />
      <div className="flex flex-col sm:flex-row gap-2 mb-3">
        <input data-tour="project-search" type="search" aria-label={tx('Search projects')} placeholder={tx('Search by project or client')} className={`${inputClass} sm:max-w-[320px]`} value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label={tx('Sort projects')} className={`${inputClass} sm:!w-auto`} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="recent">{tx('Latest delivery first')}</option><option value="score_asc">{tx('Lowest score first')}</option><option value="name">{tx('Name')}</option>
        </select>
        {archived > 0 && <button className="sm:ml-auto min-h-[var(--tap,32px)] sm:min-h-[32px] text-[12.5px] text-[var(--text-dim)] hover:text-[var(--text)]" onClick={() => setOld(!showOld)}>{showOld ? j('Show active') : j('Show archived ({{n}})', { n: archived })}</button>}
      </div>
      {rows.length === 0 ? <Empty title={tx('No project matches')} body={tx('Nothing called “{{q}}”. Check the spelling or search by client.', { q })} /> : (
        <div data-tour="project-list" data-testid="real-projects">
          <DataList rows={rows} rowKey={(p) => p.id} primaryHeader={tx('Project')}
            primary={(p) => <><button onClick={() => onOpen(p.id)} className="min-h-[var(--tap,0px)] min-w-[var(--tap,0px)] sm:min-h-0 sm:min-w-0 font-medium text-left hover:underline [overflow-wrap:anywhere]">{p.name}</button>
              <span className="block text-[12px] text-[var(--text-faint)]">{[(!round || new Set(p.deliveries.map(streamOf)).size < 2) && p.discipline, tx('{{count}} deliveries', { count: p.deliveries.length })].filter(Boolean).join(' · ')}</span></>}
            columns={[
              { key: 'client', header: tx('Client'), desktopOnly: true, cell: (p) => <span className="text-[var(--text-dim)]">{p.client || '—'}</span> },
              { key: 'latest', header: tx('Latest'), cell: (p) => { const l = latest(p); return l ? <><span className="font-semibold tabular-nums" style={{ color: scoreColor(l.score) }}>{l.score}</span> <span className="text-[12px] text-[var(--text-faint)]">{[round && officialStreams(p).length > 1 && chainName(j, p, streamOf(l)), l.label].filter(Boolean).join(' · ')}</span>{verdict(p, l) === 'below' && <span className="block text-[12px] text-[var(--danger)]">{j('Does not meet the requirements')}</span>}</> : <span className="text-[var(--text-faint)]">—</span> } },
              { key: 'change', header: j('Difference'), cell: (p) => { const l = latest(p), b = l && previous(p, l.id); const n = l && b ? l.score - b.score : null; return <span className="tabular-nums" style={{ color: n !== null && n < 0 ? 'var(--danger)' : 'var(--text-dim)' }}>{n === null ? '—' : signed(n)}</span> } },
              { key: 'issues', header: tx('Issues'), hideOnPhone: true, cell: (p) => count(open(p.id)) },
              { key: 'tasks', header: tx('Tasks'), hideOnPhone: true, cell: (p) => count(tasks(p.id)) },
              { key: 'history', header: tx('History'), hideOnPhone: true, cell: (p) => (latest(p) && inStream(p, streamOf(latest(p)!)).length > 1 ? <Sparkline values={inStream(p, streamOf(latest(p)!)).map((d) => d.score)} /> : null) },
            ]} />
        </div>
      )}
      <BackupBar {...note} />
    </>
  )
}

export function save(name: string, data: string | Blob, type: string): void {
  const url = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type }) : data), a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

const LACKS: Record<Lacking, string> = { projects: 'all the projects', issues: 'the issues', problems: 'the problems of each version', rounds: 'the comparisons', decisions: 'what was decided', clashes: 'the clashes', files: 'the files', photos: 'the photos of the site' }
export const lacksText = (j: Jt, l: readonly Lacking[]): string => l.map((x) => j(LACKS[x])).join(', ')

/** Downloads the copy and notes the day. Says what could not go in: that copy is not the last one, whoever has an older one still needs it. */
export async function downloadBackup(j: Jt): Promise<string | null> {
  const b = await makeBackup()
  save(`ifc-projects-${localDayOf(b.at)}.json`, JSON.stringify(b), 'application/json')
  if (b.missing) return j('Downloaded, but it is not a whole copy: this browser has not let us read {{list}}. Keep the copies you had.', { list: lacksText(j, b.missing) })
  markBackup(b.at)
  const photos = await proofCount()
  return photos ? j('Downloaded, without the photos of the site ({{n}}): only the full copy has them.', { n: photos }) : null
}

/** A button for the whole workspace in one ZIP, files included: it takes a while, and may not fit. */
export function FullBackup({ onNote }: { onNote: (s: string | null) => void }) {
  const j = useJ()
  const [busy, setBusy] = useState(false)
  const run = async (): Promise<void> => {
    setBusy(true); onNote(null)
    try {
      const b = await makeFullBackup()
      if (b) { save(`ifc-workspace-${localDayOf(b.at)}.zip`, b.blob, 'application/zip'); if (b.missing) onNote(j('Downloaded, but it is not a whole copy: this browser has not let us read {{list}}. Keep the copies you had.', { list: lacksText(j, b.missing) })); else { markBackup(b.at); onNote([b.hollow && j('Downloaded, without the contents of {{list}}: this browser no longer has them. Keep those files yourself.', { list: namesText(b.hollow) }), b.photosLeft && j('It does not all fit in one copy: {{n}} photos of the site go in a smaller size, without their original.', { n: b.photosLeft }), b.photosBare && j('{{n}} photos of the site go without their picture, because it is not in this browser. Drop them again on the site and make the copy again.', { n: b.photosBare })].filter(Boolean).join(' ') || null) } } else onNote(j('Too big for one copy (over 3.9 GB). Download the largest files from Files and delete them there first.'))
    } catch { onNote(j('The copy could not be made. Nothing changed.')) }
    setBusy(false)
  }
  return <Quiet disabled={busy} onClick={() => void run()}>{busy ? j('Preparing the copy…') : j('Full copy, with files')}</Quiet>
}

/** A few names, and how many more. */
const namesText = (l: readonly string[]): string => l.slice(0, 3).join(', ') + (l.length > 3 ? ` +${l.length - 3}` : '')

export function BackupBar({ restoreOnly = false, note: msg, onNote: setMsg }: Note & { restoreOnly?: boolean }) {
  const j = useJ(), round = useRoundOn()
  const input = useRef<HTMLInputElement>(null)
  const last = useLastBackup(), own = useIssues()?.length
  const only = restoreOnly && !own
  const backUp = (): Promise<void> => downloadBackup(j).then(setMsg)
  const restore = async (f: File | undefined): Promise<void> => {
    if (!f) return
    const full = (await isZip(f)) ? await restoreFullBackup(f) : null, r = full ?? await restoreBackup(await f.text()), hollow = full?.ok ? full.hollow : undefined
    setMsg(r.ok ? [j('Restored. New projects: {{p}}. New deliveries: {{d}}.', { p: r.projects, d: r.deliveries }), full?.ok && j('New files: {{n}}.', { n: full.files }), full?.ok && full.photos && j('New photos of the site: {{n}}.', { n: full.photos }), full?.ok && full.photosMended && j('Photos of the site that have their picture again: {{n}}.', { n: full.photosMended }), full?.ok && full.photosLost && j('Photos of the site that are not whole here: {{n}}. Keep this copy: once there is room, restore it again.', { n: full.photosLost }), full?.ok && full.photosBare && j('Photos of the site that came without their picture: {{n}}. Drop them again on the site to add it.', { n: full.photosBare }), full?.ok && full.signs && j('Here you sign as {{name}}. If that is not you, change it in Settings.', { name: full.signs }), hollow && j('The copy came without the contents of {{list}}. Add those files again to open them here.', { list: namesText(hollow) }), round && r.tracked && j('New issues: {{n}}.', { n: r.tracked }), round && r.changed && j('Issues brought up to date: {{n}}.', { n: r.changed }), round && r.decided && j('New decisions: {{n}}.', { n: r.decided }), round && r.twice && j('About the same thing: {{list}}. Keep one of each.', { list: r.twice.slice(0, 5).map(([a, b]) => `#${a} = #${b}`).join(', ') + (r.twice.length > 5 ? ` +${r.twice.length - 5}` : '') }), r.filled && j('Versions that have their problems again: {{n}}.', { n: r.filled }), r.without && j('That copy was made without {{list}}: what there is here was not touched.', { list: lacksText(j, r.without) })].filter(Boolean).join(' ')
      : r.why === 'unread' ? j('This browser does not let us read what is kept here, so nothing was restored. Close the other tabs of this page and try again.') : r.why === 'no-room' ? j('Not saved: this browser has no storage left. Delete an old project or free some space.') : j('This file is not a projects backup. Nothing changed.'))
  }
  return (
    <div className={`mt-5 flex flex-col ${round ? 'lg:flex-row lg:items-center' : 'sm:flex-row sm:items-center'} gap-3`}>
      <p className="flex-1 min-w-0 text-[12.5px] text-[var(--text-dim)]" role="status">{msg ?? (only ? '' : <>{j('These projects are only in this browser. Keep a backup, or take it to another computer. The IFC files are not inside.')} {last ? j('Last backup: {{date}}.', { date: day(last) }) : j('No backup yet.')}</>)}</p>
      <div className="flex gap-2 flex-wrap">
        {!only && <Quiet onClick={() => void backUp()}>{j('Back up projects')}</Quiet>}
        {!only && <FullBackup onNote={setMsg} />}
        <Quiet onClick={() => input.current?.click()}>{j('Restore a backup')}</Quiet>
      </div>
      <input ref={input} id="projects-backup" type="file" accept=".json,.zip,application/json,application/zip" className="hidden" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = '' }} />
    </div>
  )
}

export function historyCsv(p: Project, head: string[]): string {
  const rows = [head, ...p.deliveries.map((d) => [d.label, d.at, d.fileName, String(d.score), String(d.errors), String(d.warnings), String(d.newIssues), String(d.fixedIssues), d.sha256, d.note ?? ''])]
  return `\uFEFF${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`
}

const TABS = ['deliveries', 'tasks', 'activity', 'settings'] as const
type TabId = (typeof TABS)[number]
const tabFromUrl = (): TabId => TABS.find((t) => t === new URLSearchParams(location.search).get('tab')) ?? 'deliveries'

/** The history of a project, one line per delivery, to a spreadsheet. */
export function exportHistory(project: Project, tx: (t: string) => string, j: (t: string) => string): void {
  const head = [tx('Delivery'), tx('Date'), 'IFC', tx('Score'), j('Errors'), j('Warnings'), j('New ones'), j('Fixed ones'), 'SHA-256', j('Note')]
  save(`${project.name.replace(/[\\/:*?"<>|]/g, '-')}.csv`, historyCsv(project, head), 'text/csv')
}

/** With the round, the page of a project is another one: it answers for each discipline. */
export function RealDetail(p: { project: Project; onBack: () => void }) {
  return useRoundOn() ? <Suspense fallback={<Skeleton rows={4} />}><ProjectPage {...p} /></Suspense> : <PlainDetail {...p} />
}

function PlainDetail({ project, onBack }: { project: Project; onBack: () => void }) {
  const tx = useTx(), j = useJ(), round = useRoundOn()
  const [tab, setTab] = useState<TabId>(tabFromUrl)
  // In the address, so Back from a task returns to the tab it was opened from.
  const openTab = (t: TabId): void => {
    setTab(t)
    const q = new URLSearchParams(location.search)
    if (t === 'deliveries') q.delete('tab'); else q.set('tab', t)
    history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}`)
  }
  const work = useWork({ sample: false })
  const [look, setLook] = useState<string | null>(null)
  const [compare, setCompare] = useState<{ from: string; to: string } | null>(null)
  const [viewing, setViewing] = useState<CdeFile | null>(null)
  const [gone, setGone] = useState(false)
  const last = latest(project), prev = last && previous(project, last.id), drop = scoreDrop(project)
  const rows = [...project.deliveries].reverse(), several = new Set(rows.map(streamOf)).size > 1
  const log = useGateLog(), pub = last ? publishedIn(log, project, streamOf(last)) : null
  const tracked = (useIssues() ?? []).filter((i) => i.projectId === project.id && isOpen(i)).length
  const lateTasks = tasksOf(work.items, project.id).filter((i) => isLate(i, work.today)).length
  // What waits in this project, said once whether or not it has deliveries yet.
  const links = <>
    {tracked > 0 && <p className="mt-1 text-[13px]"><a href={issueUrl(null, project.id)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); history.pushState(null, '', issueUrl(null, project.id)); dispatchEvent(new PopStateEvent('popstate')) }} className="text-[var(--accent-text)] hover:underline">{j('Open issues of this project: {{n}}', { n: tracked })}</a></p>}
    {lateTasks > 0 && <p className="mt-1 text-[13px]"><button type="button" onClick={() => openTab('tasks')} className="text-[var(--danger)] hover:underline">{j('Overdue tasks: {{n}}', { n: lateTasks })}</button></p>}
  </>
  const [marks, setMarks] = useState<Marks>(NO_MARKS)
  const newer = newerRules(project.check, useRuleSets())
  const shown = project.deliveries.find((d) => d.id === look), photos = useProofCount(project.id)

  const remove = (): void => {
    const ids = project.deliveries.map((d) => d.id)
    if (changeProjects((l) => removeProject(l, project.id))) { void dropIssues(ids); void dropRounds(ids); void dropClashRuns(ids); void dropDecisions([project.id]); void dropProofs(project.id); void dropSiteModels(ids); void dropFolders([project.id]); onBack() }
  }

  return (
    <div data-testid="real-project">
      <button onClick={onBack} className="text-[12.5px] text-[var(--text-dim)] hover:text-[var(--text)] mb-3 min-h-[32px]">{tx('← Projects')}</button>
      <Head title={project.name} sub={[project.client, project.discipline, `${tx('Checked against')}: ${checkName(project.check, j)}`].filter(Boolean).join(' · ')}
        action={project.deliveries.length > 0 ? <Quiet onClick={() => exportHistory(project, tx, j)}>{j('Export history (CSV)')}</Quiet> : undefined} />
      <ProjectLinks project={project} issues={!tracked} />
      {project.archived && <Banner tone="info" title={j('Archived. It stays here, out of the list.')} action={<Quiet onClick={() => changeProjects((l) => setArchived(l, project.id, false))}>{j('Bring back')}</Quiet>} />}
      {newer && !project.archived && (
        <Banner tone="info" title={j('Your rules have a newer version: v{{a}}. This project checks against v{{b}}.', { a: newer.version, b: newer.from })}
          action={<Quiet onClick={() => void ruleSetCheck(newer.set).then((check) => { if (check) changeProjects((l) => updateProject(l, project.id, { check })) })}>{j('Use v{{n}} from now on', { n: newer.version })}</Quiet>}>
          {j('Deliveries already checked keep their result.')}
        </Banner>
      )}
      {!last && (tracked > 0 || lateTasks > 0) && <div className="mb-4">{links}</div>}
      {last && (
        <>
          <div className="grid gap-3 grid-cols-3 mb-3" data-tour="kpis">
            {([[tx('Latest score'), <span key="s" style={{ color: scoreColor(last.score) }}>{last.score}</span>], [j('Problems found'), fmtInt(last.total)], [tx('Deliveries'), project.deliveries.length]] as const).map(([k, v]) => (
              <Panel key={k} className="p-3 sm:p-4"><p className="text-[12px] text-[var(--text-dim)]">{k}</p><p className="mt-1 text-[20px] sm:text-[24px] font-semibold tabular-nums">{v}</p></Panel>
            ))}
          </div>
          <div className="mb-5">
            <VerdictLine project={project} d={last} />
            {links}
            {pub && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{pub.d.label} · {j('Published by {{who}} on {{date}}.', { who: pub.e.by, date: day(pub.e.at) })}{pub.d.id !== last.id && ` ${j('The latest delivery, {{label}}, is not published.', { label: last.label })}`}</p>}
          </div>
          {drop > 0 && prev && !marks.has(last.id) && <Banner tone="warn" title={j('Points lost since {{label}}: {{n}}', { label: prev.label, n: drop })} action={<Quiet onClick={() => setCompare({ from: prev.id, to: last.id })}>{j('See what changed')}</Quiet>} />}
        </>
      )}
      <Tabs label={tx('Project')} tabs={[{ id: 'deliveries' as const, label: tx('Deliveries'), count: project.deliveries.length }, { id: 'tasks' as const, label: tx('Tasks'), count: tasksOf(work.items, project.id).filter(openTask).length || undefined }, { id: 'activity' as const, label: tx('Activity') }, { id: 'settings' as const, label: tx('Settings') }]} value={tab} onChange={openTab} />

      {tab === 'deliveries' && (
        <>
          {!project.archived && <AddDelivery project={project} onAdded={() => undefined} />}
          {round && <Suspense fallback={null}><RoundMarks project={project} onMarks={setMarks} /></Suspense>}
          <ScoreHistory project={project} onOpen={setLook} nameOf={(s) => chainName(j, project, s)} />
          {rows.length > 0 && <DataList rows={rows} rowKey={(d) => d.id} primaryHeader={tx('Delivery')}
            primary={(d) => <><button onClick={() => setLook(d.id)} className="font-medium text-left hover:underline">{[several && chainName(j, project, streamOf(d)), d.label].filter(Boolean).join(' · ')}</button>{publishedIn(log, project, streamOf(d))?.d.id === d.id && <span className="ml-2 text-[12px] text-[var(--ok)]">{j('Published')}</span>}<span className="block text-[12px] text-[var(--text-faint)] [overflow-wrap:anywhere]">{d.fileName} · {day(d.at)}</span>{d.note && <span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{d.note}</span>}{marks.get(d.id) === 'other' && <Suspense fallback={null}><OtherMark project={project} deliveryId={d.id} label={d.label} /></Suspense>}</>}
            columns={[
              { key: 'score', header: tx('Score'), cell: (d: Delivery) => <span className="font-semibold tabular-nums" style={{ color: scoreColor(d.score) }}>{d.score}</span> },
              { key: 'open', header: j('Problems found'), cell: (d: Delivery) => <span className="tabular-nums">{fmtInt(d.total)}</span> },
              { key: 'new', header: j('New ones'), cell: (d: Delivery) => <span className="tabular-nums text-[var(--text-dim)]">{compared(project, d) && !marks.has(d.id) ? (d.newIssues ? `+${fmtInt(d.newIssues)}` : '0') : '—'}</span> },
              { key: 'fixed', header: j('Fixed ones'), cell: (d: Delivery) => <span className="tabular-nums text-[var(--text-dim)]">{compared(project, d) && !marks.has(d.id) ? (d.fixedIssues ? `−${fmtInt(d.fixedIssues)}` : '0') : '—'}</span> },
            ]}
            actions={(d) => {
              const b = previous(project, d.id), details = <Quiet onClick={() => setLook(d.id)}>{j('Details')}</Quiet>, compared = b && <Quiet onClick={() => setCompare({ from: b.id, to: d.id })}>{j('Compare')}</Quiet>
              return round ? <Suspense fallback={details}><RoundAction project={project} d={d} compare={compared}>{details}</RoundAction></Suspense> : <>{details}{compared}</>
            }} />}
        </>
      )}
      {tab === 'tasks' && <ProjectTasks work={work} projectId={project.id} closed={project.archived} />}
      {tab === 'activity' && <RealActivity project={project.id} />}
      {tab === 'settings' && <Settings project={project} onDelete={() => setGone(true)} />}

      {shown && <DeliveryDetail key={shown.id} project={project} d={shown} onClose={() => setLook(null)} onView={setViewing} onCompare={round && previous(project, shown.id) ? () => { setLook(null); setCompare({ from: previous(project, shown.id)!.id, to: shown.id }) } : undefined} />}
      {compare && <Comparison project={project} {...compare} onClose={() => setCompare(null)} />}
      {viewing && <FullViewer store={localCdeStore} f={viewing} profile={project.check.kind === 'profile' ? project.check.id : 'none'} onClose={() => setViewing(null)} />}
      {gone && (
        <Dialog title={tx('Delete {{name}}?', { name: project.name })} onClose={() => setGone(false)} footer={<><Quiet onClick={() => setGone(false)}>{tx('Cancel')}</Quiet><Danger onClick={remove}>{tx('Delete project')}</Danger></>}>
          <p className="text-[13px]">{j('Deliveries deleted with their history: {{count}}. This cannot be undone. The IFC files stay in Files.', { count: project.deliveries.length })}</p>
          {photos > 0 && <p className="mt-2 text-[13px]">{j('Its photos of the site are deleted too, and they cannot be made again: {{n}}.', { n: photos })}</p>}
          {tasksOf(work.items, project.id).length > 0 && <p className="mt-2 text-[13px]">{j('Its tasks are not deleted: they stay in Tasks, without a project.')}</p>}
        </Dialog>
      )}
    </div>
  )
}

export function Settings({ project, onDelete }: { project: Project; onDelete: () => void }) {
  const tx = useTx(), j = useJ()
  const [f, setF] = useState<FormState>({ name: project.name, client: project.client, discipline: project.discipline, check: project.check, min: project.minScore === null ? '' : String(project.minScore) })
  const [msg, setMsg] = useState<string | null>(null)
  const save = (): void => setMsg(changeProjects((l) => updateProject(l, project.id, { ...f, minScore: minOf(f.min) })) ? j('Saved.') : j('Not saved: this browser has no storage left. Delete an old project or free some space.'))
  return (
    <>
      <SettingGroup title={tx('Project')}>
        <div className="p-4 sm:p-5"><ProjectForm value={f} onChange={(x) => { setF(x); setMsg(null) }} hint={j('Deliveries from now on use this. Earlier ones keep the score they had.')} /></div>
        <div className="px-4 sm:px-5 py-3 flex items-center justify-end gap-3"><span role="status" className="text-[12.5px] text-[var(--text-dim)]">{msg}</span><Primary disabled={f.name.trim().length < 2} onClick={save}>{tx('Save')}</Primary></div>
      </SettingGroup>
      <SectionLinks className="-mt-2 mb-4" label={tx('Rules')} links={[{ id: 'rules', label: tx('Rules') }, { id: 'quality', label: tx('Quality gate') }]} />
      {!project.archived && <FollowUpSettings project={project} />}
      <SettingGroup title={tx('Archive or delete')} tone="danger">
        {!project.archived && <SettingRow title={tx('Archive')} detail={tx('Hidden from lists and alerts; nothing is deleted. Unarchive any time.')}><Quiet onClick={() => changeProjects((l) => setArchived(l, project.id, true))}>{tx('Archive project')}</Quiet></SettingRow>}
        <SettingRow title={tx('Delete project')}><Danger onClick={onDelete}>{tx('Delete…')}</Danger></SettingRow>
      </SettingGroup>
    </>
  )
}
