// Projects: the list (search, sort, archived) and one project's page with its
// deliveries, jobs, certificates and settings. A project has its own URL,
// /workspace/projects/<id>, so a coordinator can send a colleague straight to it.

import { useAccess } from '../roles'
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { page } from '../page'
import type { SampleProject } from '../sample-data'
import type { SectionProps } from '../registry'
import {
  Panel, Head, Primary, Quiet, Danger, Empty, DataList, Sparkline, Tabs, Dialog, Field, Toggle,
  SettingGroup, SettingRow, scoreColor, fmtInt, inputClass, notifyNav, Banner,
} from '../ui'
import { featureName, inDemo } from './Overview'
import { useTx } from '../i18n'
import VersionCompare from './pro/VersionCompare'
import ClientLinks from './pro/ClientLinks'
import { isRoundOn } from '../../../lib/workspace/round/flag'
import MonthSummary from './pro/MonthSummary'
import { useP } from './pro/pro-i18n'
import More from '../clean/More'
import { useBackupDialog } from '../clean/backup'
import { useW } from '../clean/strings'
import { MenuItem } from '../Pop'
import { BackupBar, NewProject, RealDetail, RealList } from './projects/RealProjects'
import { useProjects } from '../../../lib/workspace/projects/store'
import { useJ } from './projects/strings'
import { shortDay } from '../dates'
import { Skeleton } from '../ui'
import { useRoundOn } from './round/on'
import { roundFromPath } from './round/view'
import { isDaysView, isDoneView, isOwnView, isSitePath } from './site/path'
import { isPhotoMapPath } from './site/photo-map/path'
import { isDayPath } from './day/path'
import { optionsFromPath } from './round/options/path'
import { compareFromPath } from './round/history/place'
import { useExampleRun } from './round/example-run'

const RoundPage = page(() => import('./round/RoundPage'))
const SitePage = page(() => import('./site/SitePage')), DonePage = page(() => import('./site/DonePage')), BuildPage = page(() => import('./build/BuildPage'), true), OwnPage = page(() => import('./own/OwnPage'), true)
const PhotoMapPage = page(() => import('./site/photo-map/PhotoMapPage'))
const DayPage = page(() => import('./day/DayPage'))
const OptionsPage = page(() => import('./round/options/OptionsPage'))
const WayBack = page(() => import('../meeting/WayBack'), true)
const ComparePage = page(() => import('./round/history/ComparePage'))
const FirstTime = page(() => import('./round/FirstTime'))
const NewVersion = page(() => import('./round/NewVersion'))
const FromCompany = page(() => import('./company/FromCompany'))
const TheirProject = page(() => import('../together/Missing').then((m) => ({ default: m.TheirProject })))


const PROFILES = ['Health Score only', 'ISO 19650 basics', 'IDS CatSalut', 'EIR Ajuntament de Sabadell 2026']
const BASE = `${import.meta.env.BASE_URL ?? '/'}workspace/projects`

/** What decides which page is drawn: photos and what is built share the address, and only its end tells them apart. */
export const pageAsked = (): string => `${location.pathname}${isDoneView() ? '|built' : isDaysView() ? '|days' : isOwnView() ? '|own' : ''}`
function projectFromPath(): string | null {
  if (typeof location === 'undefined') return null
  return location.pathname.split('/workspace/projects/')[1]?.split('/')[0] || ((roundFromPath(location.pathname) ?? compareFromPath(location.pathname))?.projectId ?? null)
}

function Delta({ project }: { project: SampleProject }) {
  const v = project.versions, prev = v[v.length - 2]
  if (!prev) return <span className="text-[var(--text-faint)]">—</span>
  const d = v[v.length - 1].score - prev.score
  // Only a drop gets colour: a rise is the expected case and stays quiet.
  return <span className={`tabular-nums whitespace-nowrap ${d < 0 ? '' : 'text-[var(--text-dim)]'}`} style={d < 0 ? { color: 'var(--danger)' } : undefined}>{d > 0 ? '+' : d < 0 ? '−' : '±'}{Math.abs(d)}</span>
}

export function ProjectList({ projects, onOpen }: { projects: SampleProject[]; onOpen: (id: string) => void }) {
  const tx = useTx()
  return (
    <DataList
      rows={projects}
      rowKey={(p) => p.id}
      primaryHeader={tx("Project")}
      primary={(p) => (
        <>
          <button onClick={() => onOpen(p.id)} className="font-medium text-left hover:underline">{p.name}</button>
          <span className="block text-[12px] text-[var(--text-faint)]">{p.discipline && `${p.discipline} · `}{tx('{{count}} deliveries', { count: p.versions.length })}</span>
        </>
      )}
      columns={[
        { key: 'client', header: tx("Client"), desktopOnly: true, cell: (p) => <span className="text-[var(--text-dim)]">{p.client}</span> },
        { key: 'latest', header: tx("Latest"), cell: (p) => { const l = p.versions[p.versions.length - 1]; return <><span className="font-semibold tabular-nums" style={{ color: scoreColor(l.score) }}>{l.score}</span> <span className="text-[12px] text-[var(--text-faint)]">{l.label}</span></> } },
        { key: 'change', header: tx("Score change"), cell: (p) => <Delta project={p} /> },
        { key: 'history', header: tx("History"), hideOnPhone: true, cell: (p) => <Sparkline values={p.versions.map((x) => x.score)} /> },
      ]}
    />
  )
}

const DETAIL_TABS = [
  { id: 'deliveries', label: 'Deliveries' },
  { id: 'jobs', label: 'Cloud jobs' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'settings', label: 'Settings' },
] as const
type DetailTab = (typeof DETAIL_TABS)[number]['id'] | 'links'

/** A project of the sample account: to look around in. What it offers to do starts a real one. */
function SampleDetail({ project, data, actions, onBack, onNew }: SectionProps & { project: SampleProject; onBack: () => void; onNew: () => void }) {
  const tx = useTx()
  const j = useJ()
  const [tab, setTab] = useState<DetailTab>('deliveries')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [alerts, setAlerts] = useState(true)
  const p = useP()
  const [compare, setCompare] = useState<{ from: string; to: string } | null>(null)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkPreset, setLinkPreset] = useState<string | undefined>()
  const versions = [...project.versions].reverse()
  const prevOf = (label: string) => versions[versions.findIndex((v) => v.label === label) + 1]
  const jobs = data.jobs.filter((j) => j.project === project.id)
  const certs = data.certificates.filter((c) => c.project === project.name)
  const last = project.versions[project.versions.length - 1]

  return (
    <>
      <button onClick={onBack} className="text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] mb-3 min-h-[34px]">{tx("← Projects")}</button>
      <Head title={project.name} sub={tx('{{client}} · {{discipline}} · checked against {{profile}}', { client: project.client, discipline: project.discipline, profile: tx(PROFILES[0]) })}
        action={<><Quiet onClick={actions.newJob}>{tx("Run a job")}</Quiet><Primary onClick={onNew}>{tx("Add delivery")}</Primary></>} />
      <Banner tone="info" title={j('This is a sample project. Create your own to add deliveries.')} action={<Quiet onClick={onNew}>{tx("New project")}</Quiet>} />

      <div className="grid gap-3 grid-cols-3 mb-5" data-tour="kpis">
        {[[tx('Latest score'), <span key="s" style={{ color: scoreColor(last.score) }}>{last.score}</span>], [tx('Open issues'), fmtInt(last.issues)], [tx('Deliveries'), project.versions.length]].map(([k, v]) => (
          <Panel key={String(k)} className="p-3 sm:p-4">
            <p className="text-[12px] text-[var(--text-dim)]">{k}</p>
            <p className="mt-1 text-[20px] sm:text-[20px] font-semibold tabular-nums">{v}</p>
          </Panel>
        ))}
      </div>

      <Tabs label={tx("Project")} tabs={[...DETAIL_TABS.slice(0, 3).map((t) => ({ ...t, count: t.id === 'jobs' ? jobs.length : t.id === 'certificates' ? certs.length : t.id === 'deliveries' ? versions.length : undefined })), { id: 'links' as const, label: p('Client links') }, DETAIL_TABS[3]]} value={tab} onChange={setTab} />

      {tab === 'deliveries' && (
        <>
          <Panel tour="score-history" className="p-4 sm:p-5 mb-4">
            <p className="text-[12px] text-[var(--text-dim)] mb-2">{tx("Health Score per delivery")}</p>
            <Sparkline values={project.versions.map((v) => v.score)} width={560} height={90} className="w-full h-[90px]" />
          </Panel>
          <DataList
            rows={versions}
            rowKey={(v) => v.label}
            primaryHeader={tx("Delivery")}
            primary={(v) => <span className="font-medium">{v.label} <span className="font-normal text-[12px] text-[var(--text-faint)] md:hidden">· {shortDay(v.date)}</span></span>}
            columns={[
              { key: 'date', header: tx("Date"), hideOnPhone: true, cell: (v) => <span className="text-[var(--text-dim)]">{shortDay(v.date)}</span> },
              { key: 'score', header: tx("Score"), cell: (v) => {
                const prev = prevOf(v.label)
                return <span className="tabular-nums"><span className="font-semibold" style={{ color: scoreColor(v.score) }}>{v.score}</span>{prev && v.score < prev.score && <span className="ml-2 text-[12px] text-[var(--danger)]">{tx('lower than {{version}}', { version: prev.label })}</span>}</span>
              } },
              { key: 'open', header: tx("Open issues"), cell: (v) => <span className="tabular-nums">{fmtInt(v.issues)}</span> },
              { key: 'new', header: tx("New"), cell: (v) => <span className="tabular-nums text-[var(--text-dim)]">+{v.newIssues}</span> },
              { key: 'fixed', header: tx("Fixed"), cell: (v) => <span className="tabular-nums text-[var(--text-dim)]">−{v.fixedIssues}</span> },
            ]}
            actions={(v) => { const prev = prevOf(v.label); return <><Quiet className="md:hidden lg:inline-flex">{tx("Open in viewer")}</Quiet>{prev && <Quiet onClick={() => setCompare({ from: prev.label, to: v.label })}>{tx('Compare with {{version}}', { version: prev.label })}</Quiet>}</> }}
          />
        </>
      )}

      {tab === 'jobs' && (jobs.length === 0
        ? <Empty title={tx("No cloud jobs on this project")} body={tx("Auto-fix, large-file validation and clash detection results land here.")} action={<Primary onClick={actions.newJob}>{tx("Run a job")}</Primary>} />
        : <DataList rows={jobs} rowKey={(j) => j.id} primaryHeader={tx("Job")}
            primary={(j) => <><p className="font-medium">{featureName(j.feature, tx)}</p><p className="text-[12px] text-[var(--text-faint)]">{j.id} · {j.startedAt}</p></>}
            columns={[
              { key: 'file', header: tx("File"), wide: true, className: 'max-w-[220px] [overflow-wrap:anywhere]', cell: (j) => <span className="text-[var(--text-dim)]">{j.file}</span> },
              { key: 'status', header: tx("Status"), cell: (j) => <span className="capitalize">{j.status}</span> },
              { key: 'credits', header: tx("Credits"), align: 'right', cell: (j) => <span className="tabular-nums">{j.credits}</span> },
            ]}
            actions={(j) => (j.status === 'failed' ? <Quiet onClick={() => actions.contact('bug', j.id)}>{tx("Report")}</Quiet> : null)} />)}

      {tab === 'certificates' && (certs.length === 0
        ? <Empty title={tx("No certificates for this project")} body={tx("Issue one from a delivery that passes its requirements; your client checks it with one link.")} />
        : <DataList rows={certs} rowKey={(c) => c.id} primaryHeader={tx("Certificate")}
            primary={(c) => <><p className="font-medium break-all">{c.file}</p><p className="text-[12px] text-[var(--text-faint)]">{c.id} · {c.issuedAt}</p></>}
            columns={[
              { key: 'score', header: tx("Score"), cell: (c) => <span className="tabular-nums font-semibold">{c.score}</span> },
              { key: 'status', header: tx("Status"), cell: (c) => (c.revoked ? tx('Revoked') : tx('Valid')) },
            ]} />)}

      {tab === 'links' && <ClientLinks versions={versions.map((v) => v.label)} newOpen={linkOpen} setNewOpen={setLinkOpen} preset={linkPreset} />}

      {compare && <VersionCompare from={compare.from} to={compare.to} single={project.versions.length < 2} onClose={() => setCompare(null)}
        onShare={() => { setLinkPreset(p('What changed {{from}} → {{to}}', compare)); setCompare(null); setTab('links'); setLinkOpen(true) }} />}

      {tab === 'settings' && (
        <>
          <SettingGroup title={tx("Project")}>
            <div className="p-4 sm:p-5 grid gap-4 sm:grid-cols-2">
              <Field label={tx("Name")}><input className={inputClass} defaultValue={project.name} /></Field>
              <Field label={tx("Client")}><input className={inputClass} defaultValue={project.client} /></Field>
              <Field label={tx("Discipline")}><input className={inputClass} defaultValue={project.discipline} /></Field>
              <Field label={tx("Checked against")} hint={tx("Changing it rescores every delivery; the old scores stay in the history.")}>
                <select className={inputClass} defaultValue={PROFILES[0]}>{PROFILES.map((p) => <option key={p} value={p}>{tx(p)}</option>)}</select>
              </Field>
            </div>
            <div className="px-4 sm:px-5 py-3 flex justify-end"><Primary>{tx("Save")}</Primary></div>
          </SettingGroup>
          <SettingGroup title={tx("Alerts")} tour="project-alerts">
            <SettingRow title={tx("Email me when a delivery scores lower than the previous one")}><Toggle label={tx("Score drop alerts")} checked={alerts} onChange={setAlerts} /></SettingRow>
          </SettingGroup>
          <SettingGroup title={tx("Archive or delete")} tone="danger">
            <SettingRow title={tx("Archive")} detail={tx("Hidden from lists and alerts; nothing is deleted. Unarchive any time.")}><Quiet>{tx("Archive project")}</Quiet></SettingRow>
            <SettingRow title={tx("Delete project")} detail={tx("Deliveries, scores and files go. Issued certificates stay verifiable.")}><Danger onClick={() => setDeleteOpen(true)}>{tx("Delete…")}</Danger></SettingRow>
          </SettingGroup>
        </>
      )}

      {deleteOpen && (
        <Dialog title={tx('Delete {{name}}?', { name: project.name })} onClose={() => setDeleteOpen(false)}
          footer={<><Quiet onClick={() => setDeleteOpen(false)}>{tx("Cancel")}</Quiet><Danger onClick={() => { setDeleteOpen(false); onBack() }}>{tx("Delete project")}</Danger></>}>
          <p className="text-[13px]">{tx("{{count}} deliveries and their history are deleted now. This can't be undone — archive it instead if you may need it again.", { count: project.versions.length })}</p>
        </Dialog>
      )}
    </>
  )
}

type Sort = 'recent' | 'score_asc' | 'name'

export default function Projects(props: SectionProps) {
  const adds = useAccess().can('version.upload')
  const tx = useTx()
  const { data } = props
  const [open, setOpenState] = useState<string | null>(projectFromPath)
  const [newOpen, setNewOpen] = useState(false)
  // /workspace/projects/<id>/round/<delivery>
  const rounds = useRoundOn()
  const [round, setRound] = useState(() => (typeof location === 'undefined' ? null : roundFromPath(location.pathname)))
  // /workspace/round/<id>/compare?from=&to=
  const [comparing, setComparing] = useState(() => (typeof location === 'undefined' ? null : compareFromPath(location.pathname)))
  // Kept here: restoring into an empty browser swaps the samples for the list, and its bar with them.
  const [restored, setRestored] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('recent')
  const [, look] = useState('')
  const setOpen = useCallback((id: string | null) => {
    setOpenState(id); setRound(null); setComparing(null)
    const url = id ? `${BASE}/${id}` : BASE
    if (typeof history !== 'undefined' && location.pathname !== url) { history.pushState(null, '', url); notifyNav() }
  }, [])
  useEffect(() => {
    const onPop = () => { setOpenState(projectFromPath()); setRound(roundFromPath(location.pathname)); setComparing(compareFromPath(location.pathname)); look(pageAsked()) }
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])

  const list = useMemo(() => {
    const last = (p: SampleProject) => p.versions[p.versions.length - 1]
    const f = data.projects.filter((p) => !q || `${p.name} ${p.client}`.toLowerCase().includes(q.toLowerCase()))
    return [...f].sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'score_asc' ? last(a).score - last(b).score : last(b).date.localeCompare(last(a).date))
  }, [data.projects, q, sort])

  const j = useJ(), w = useW(), copies = useBackupDialog({ note: restored, onNote: setRestored }, true)
  const real = useProjects(), making = useExampleRun().state === 'working'
  const dialog = newOpen && <NewProject onClose={() => setNewOpen(false)} onCreated={(id) => { setNewOpen(false); setOpen(id) }} />

  // The user's own projects first; the sample ones only until there is one.
  const mine = real.find((p) => p.id === open)
  const back = rounds && mine ? <Suspense fallback={null}><WayBack key={mine.id} project={mine.id} /></Suspense> : null
  if (rounds && round) return <>{back}<Suspense fallback={<Skeleton rows={4} />}><RoundPage key={round.deliveryId} project={mine} deliveryId={round.deliveryId} /></Suspense></>
  if (rounds && comparing) return <Suspense fallback={<Skeleton rows={4} />}><ComparePage project={mine} /></Suspense>
  const start = (label: string) => (rounds ? <><Quiet onClick={() => setNewOpen(true)}>{label}</Quiet><Suspense fallback={null}><NewVersion /></Suspense></> : <Primary onClick={() => setNewOpen(true)}>{label}</Primary>)
  if (rounds && real.length > 0 && isPhotoMapPath(location.pathname)) return <Suspense fallback={<Skeleton rows={5} />}><PhotoMapPage projects={real} /></Suspense>
  // The first day, and while the example is being made. Samples are only for the guided demo.
  if (rounds && !open && (making || !real.length) && !inDemo()) return (
    <>
      <Head title={tx("Projects")} help="projects" action={making ? undefined : <More>{(close) => <>{adds && <MenuItem onClick={() => { close(); setNewOpen(true) }}>{tx("New project")}</MenuItem>}<MenuItem onClick={() => { close(); copies.ask() }}>{w('Backup copies')}</MenuItem></>}</More>} />
      <Suspense fallback={<Skeleton rows={3} />}><FromCompany />{adds && <FirstTime short />}</Suspense>
      {!making && copies.dialog}
      {dialog}
    </>
  )
  if (rounds && mine && optionsFromPath(location.pathname)) return <>{back}<Suspense fallback={<Skeleton rows={5} />}><OptionsPage key={`${mine.id}|options`} project={mine} /></Suspense></>
  if (rounds && mine && isDayPath(location.pathname)) return <Suspense fallback={<Skeleton rows={5} />}><DayPage key={`${mine.id}|day`} project={mine} /></Suspense>
  if (mine && isSitePath(location.pathname)) return <Suspense fallback={<Skeleton rows={5} />}>{isDaysView() ? <BuildPage key={`${mine.id}|days`} project={mine} /> : isOwnView() ? <OwnPage key={`${mine.id}|own`} project={mine} /> : isDoneView() ? <DonePage key={`${mine.id}|built`} project={mine} /> : <SitePage key={mine.id} project={mine} />}</Suspense>
  if (mine) return <>{back}<RealDetail key={mine.id} project={mine} onBack={() => setOpen(null)} /></>
  const project = data.projects.find((p) => p.id === open)
  if (project) return <><SampleDetail {...props} project={project} onBack={() => setOpen(null)} onNew={() => setNewOpen(true)} />{dialog}</>
  // A link that somebody sent, or of a project deleted: it is said, and not "there are no projects".
  if (rounds && open && !inDemo()) return (
    <div data-testid="project-gone">
      <Suspense fallback={null}><TheirProject id={open}>
      <Head title={w('This project is not in this browser')} />
      <p className="-mt-2 mb-5 max-w-[560px] text-[15px] leading-relaxed text-[var(--text-dim)]">{w('What you make stays in the browser where you made it. Open the link there, or ask who sent it to share the project.')}</p>
      <Primary onClick={() => setOpen(null)}>{w('See the projects that are here')}</Primary>
      <FromCompany />
      </TheirProject></Suspense>
    </div>
  )
  if (real.length > 0) return <><RealList projects={real} note={restored} onNote={setRestored} onOpen={setOpen} onNew={() => setNewOpen(true)} />{dialog}</>
  return (
    <>
      <Head title={tx("Projects")} sub={tx("Each delivery keeps its Health Score, so you can see whether a model got better or worse — and prove it.")}
        action={data.projects.length > 0 ? start(tx("New project")) : undefined} />
      {data.projects.length === 0 ? (
        <Empty title={tx("No projects yet")} body={tx("A project groups the deliveries of one model. Upload the first one and every later version is compared against it automatically.")} action={start(tx("Create a project"))} />
      ) : (
        <>
          <Banner tone="info" title={j('Sample projects')}>{j('Create your own and these go away. Yours stay on this device: models are checked in your browser and not uploaded.')}</Banner>
          {!isRoundOn() && <MonthSummary />}
          <div className="flex flex-col sm:flex-row gap-2 mb-3">
            <input data-tour="project-search" type="search" aria-label={tx("Search projects")} placeholder={tx("Search by project or client")} className={`${inputClass} sm:max-w-[320px]`} value={q} onChange={(e) => setQ(e.target.value)} />
            <select aria-label={tx("Sort projects")} className={`${inputClass} sm:!w-auto`} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="recent">{tx("Latest delivery first")}</option><option value="score_asc">{tx("Lowest score first")}</option><option value="name">{tx("Name")}</option>
            </select>
          </div>
          {list.length === 0 ? <Empty title={tx("No project matches")} body={tx('Nothing called “{{q}}”. Check the spelling or search by client.', { q })} /> : <div data-tour="project-list"><ProjectList projects={list} onOpen={setOpen} /></div>}
        </>
      )}
      <BackupBar restoreOnly note={restored} onNote={setRestored} />
      {dialog}
    </>
  )
}
