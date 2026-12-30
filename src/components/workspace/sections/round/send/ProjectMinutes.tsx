// The minutes of a whole project: one paper for the client, with a picture of
// each thing that is open. The ones of one version are in ./ClientMinutes.

import { Suspense, useEffect, useMemo, useState } from 'react'
import { Primary, Quiet, Skeleton, Tabs, Toggle } from '../../../ui'
import { isSiteOn } from '../../../../../lib/evidence/flag'
import { replaceWorkspace } from '../../MyChecklist'
import { lastSeven, reportPath, usePaper } from './period'
import { useW } from '../../../clean/strings'
import { printHtml } from '../../../../delivery/download'
import { useBrandPaper } from '../../brand/useBrandPaper'
import { openReview, runOf } from '../../../../../lib/workspace/decide/open'
import { useDecisions } from '../../../../../lib/workspace/decide/log'
import { picturesToGive } from '../../../../../lib/workspace/issues/given'
import { issuesBlocked, useIssues } from '../../../../../lib/workspace/issues/store'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import { newest, official } from '../../../../../lib/workspace/projects/lines'
import { outOfPlace } from '../../../../../lib/workspace/round/buildings'
import { isOtherModel, isStale } from '../../../../../lib/workspace/round/stale'
import { getRound } from '../../../../../lib/workspace/round/store'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../../lib/workspace/projects/store'
import { textOf, type Block } from '../../../../../lib/workspace/round-send/minutes'
import MoneySaid from './MoneySaid'
import { projectBlocks, projectMinutes, type NowRead, type ProjectMinutes as Data } from '../../../../../lib/workspace/round-send/project-minutes'
import { leftToDecide } from '../asks'
import { acceptedPairs } from '../review/accepted'
import { useClashesFound } from '../clash/session'
import Failed from '../Failed'
import { page } from '../../../page'
import { pictureScene } from '../viewer/picture-scene'
import { paperHtml } from '../minutes'
import { placesOf } from '../../../../../lib/evidence/rows'
import { downloadFile } from '../../../../../lib/share-file'
import { localDate } from '../../../../../lib/site/local-date'
import { builtThen, type BuiltThen } from '../../../../../lib/workspace/round-built/check'
import { builtLines } from '../../../../../lib/workspace/round-built/said'
import { streamOf } from '../../../../../lib/workspace/projects/model'
import { builtToday, weekBlocks } from '../../../../../lib/workspace/round-send/week'
import { wordOf } from './word'
import { useS } from './strings'
import { useAll } from '../../all-work/data'
import { optionTasks } from '../../../../../lib/workspace/round-send/options-said'
import { counts, isLate, isOpen } from '../../../../../lib/workspace/work/work-all'

const Pictures = page(() => import('../viewer/Pictures'))
const PaperGraphs = page(() => import('../../../figures/InReport'))
const Week = page(() => import('./Week')), OnePage = page(() => import('./OnePage'))

/** One after another: a round and its problems can be some megabytes. Nothing is worked out for the minutes, only what is known is read. */
export async function readNow(project: Project, issues: readonly Issue[] | null): Promise<{ data: Data; run: ClashRun | null; now: ReadonlyMap<string, NowRead> }> {
  const last = newest(project), now = new Map<string, NowRead>()
  for (const d of last) {
    const o = await openReview(project.id, d.id).catch(() => null), round = o?.ok ? o.input.round : null
    now.set(d.id, { found: await getFindings(d.id).catch(() => null), round, undecided: o?.ok ? leftToDecide(o.input).left.flatMap((x) => (x.done ? [] : [x.about === 'cause' ? x.id : `${d.id}|${x.id}`])) : null, ...(o?.ok ? { accepted: acceptedPairs(o.input) } : {}) })
  }
  const run = last.length > 1 ? await runOf(project, last[0].id).catch(() => null) : null, open = (issues ?? []).filter((i) => i.projectId === project.id && (i.status === 'open' || i.status === 'in_progress'))
  const ids = new Set(last.map((d) => d.id)), whole = run && run.sides.every((s) => ids.has(s.deliveryId)) ? run : null
  // What the page of the project doubts, its report doubts too: also when the one of another building was some versions ago.
  const breaks = new Set<string>(), odd = new Set<string>()
  for (const d of official(project)) { const r = await getRound(d.id).catch(() => null); if (r && !isStale(project, r) && isOtherModel(r)) breaks.add(d.id) }
  for (const id of breaks) for (const x of outOfPlace(project, id, (d) => breaks.has(d.id))) odd.add(x.id)
  return { data: projectMinutes({ project, issues, now, odd, run: whole, pictures: await picturesToGive(open).catch(() => ({})) }), run: whole, now }
}

/** What stands, of every model, counted on its version of now. */
async function standsNow(project: Project): Promise<BuiltThen[]> {
  const { rows, ok } = await placesOf(project.id), lines = builtLines(rows).filter((l) => l.day <= localDate())
  if (!ok) throw new Error('places')
  return lines.length ? builtThen(project, lines, new Map(newest(project).map((d) => [streamOf(d), d.id]))) : []
}

/** The papers for a client: one page to understand it at a glance, everything there is now, and what happened between two days. The address says which, so that it can be sent to a colleague. */
export default function ClientReport({ project }: { project: Project }) {
  const { s } = useS(), { period: asked, everything } = usePaper()
  if (!isSiteOn()) return <ProjectMinutes project={project} />
  const pick = (to: string): void => replaceWorkspace(reportPath(project.id, to === 'week' ? lastSeven() : null, to === 'all'))
  return <>
    <div className="mb-4 max-w-[520px]"><Tabs label={s('What it tells')} value={asked ? 'week' : everything ? 'all' : 'one'} onChange={pick} tabs={[{ id: 'one', label: s('In one page') }, { id: 'all', label: s('Everything') }, { id: 'week', label: s('The last days') }]} /></div>
    {asked ? <Week key={`${asked.from}|${asked.to}`} project={project} from={asked.from} to={asked.to} /> : everything ? <ProjectMinutes project={project} /> : <OnePage project={project} />}
  </>
}

function ProjectMinutes({ project }: { project: Project }) {
  const w = useW(), { s, tr, lang } = useS(), issues = useIssues(), log = useDecisions(project.id), found = useClashesFound(), blind = !!issues && issuesBlocked()
  const [got, setGot] = useState<{ data: Data; run: ClashRun | null; then: BuiltThen[] } | null>(null), data = got?.data ?? null, [tried, setTried] = useState<ReadonlySet<string>>(new Set()), [making, setMaking] = useState<Issue[] | null>(null), [at, setAt] = useState<{ n: number; of: number } | null>(null), [people, setPeople] = useState(false), [timed, setTimed] = useState(false), [told, setTold] = useState(false), [said, setSaid] = useState(''), [wrong, setWrong] = useState(false), [broken, setBroken] = useState(false)
  useEffect(() => {
    // While its pictures are being made the paper waits: it is made once, with all of them.
    if (!issues || log === 'loading' || making) return
    let live = true
    setBroken(false)
    void Promise.all([readNow(project, blind ? null : issues), isSiteOn() ? standsNow(project) : []]).then(([d, then]) => { if (live) setGot({ ...d, then }) }).catch(() => { if (live) setBroken(true) })
    return () => { live = false }
  }, [project, issues, blind, log, found, making])
  const { entries, extras, today, name } = useAll(), tasks = useMemo(() => optionTasks(project, entries, name), [project, entries]), // eslint-disable-line react-hooks/exhaustive-deps
    dates = useMemo(() => { const open = entries.filter((e) => e.projectId === project.id && isOpen(e) && counts(e)); return { openTasks: open.filter((e) => e.kind === 'task' || e.kind === 'question').length, goal: extras.goal.get(project.id) ?? '', open: open.length, late: open.filter((e) => isLate(e, today)).length } }, [entries, extras, project.id, today])
  const look = useBrandPaper({ doc: 'client', project, names: people })
  // The graphs that somebody put in it. Until they are drawn there is no paper, or it would go without them.
  const siteOn = isSiteOn(), [graphs, setGraphs] = useState<Block[] | null>(siteOn ? null : [])
  const paper = useMemo(() => {
    if (!data || !graphs) return null
    const stands = builtToday({ project, then: got?.then ?? [], today: localDate(), cls: wordOf(lang) }, tr, lang, people), built = stands.length ? weekBlocks({ project: '', client: '', from: '', to: '' }, stands, tr, lang).slice(1) : []
    const blocks = projectBlocks(data, tr, lang, { people, money: told, tasks, dates: timed ? dates : null, built, openTasks: dates.openTasks }).concat(graphs)
    return { html: paperHtml(blocks, project.name, look.brand, lang), text: textOf(blocks, lang) }
  }, [data, got, people, timed, told, dates, tasks, tr, lang, project, look.brand, graphs])
  const copy = async (): Promise<void> => { if (!paper) return; try { await navigator.clipboard.writeText(paper.text); setWrong(false); setSaid(s('Copied')) } catch { setSaid(''); setWrong(true) } }
  const bare = got && !blind ? (issues ?? []).filter((i) => i.projectId === project.id && (i.status === 'open' || i.status === 'in_progress') && !i.viewpoints.length && pictureScene(i, got.run)) : [], rest = bare.filter((i) => !tried.has(i.guid)), none = bare.length - rest.length
  const tap = '!h-[44px] sm:!h-[34px]'
  return (
    <div data-testid="project-minutes" className="max-w-[820px]">
      <p className="mb-2 max-w-[64ch] text-[14px] leading-relaxed text-[var(--text-dim)]">{isSiteOn() ? w('What is built, what is open and what was closed. The photos go in “The last days”.') : w('What is open and what was closed.')}</p>
      <label className="flex items-center gap-3 py-[11px] sm:py-2 cursor-pointer"><Toggle checked={people} onChange={(v) => { setPeople(v); setSaid('') }} label={s('Include people’s names')} /><span aria-hidden className="text-[13.5px]">{s('Include people’s names')}</span></label>
      <label className="flex items-center gap-3 py-[11px] sm:py-2 cursor-pointer"><Toggle checked={timed} onChange={(v) => { setTimed(v); setSaid('') }} label={s('Include the end date and the work that is late')} /><span aria-hidden className="text-[13.5px]">{s('Include the end date and the work that is late')}</span></label>
      <MoneySaid of={data?.options ?? []} on={told} onChange={(v) => { setTold(v); setSaid('') }} />
      <div className="mt-2 mb-3 flex flex-wrap items-center gap-2">
        <Primary className={tap} disabled={!paper} onClick={() => paper && printHtml(paper.html)}>{s('Print or save as PDF')}</Primary>
        <Quiet className={tap} disabled={!paper} onClick={() => { if (!paper) return; downloadFile(new Blob([paper.html], { type: 'text/html' }), `${project.name.replace(/[\\/:*?"<>|]+/g, ' ').trim()} ${localDate()}.html`); setSaid(s('Saved: one file that opens on any phone.')) }}>{s('Save as a file')}</Quiet>
        <Quiet className={tap} disabled={!paper} onClick={() => void copy()}>{s('Copy text')}</Quiet>
        <span role="status" className="text-[13px] text-[var(--text-dim)]">{said}</span>
      </div>
      {look.line}
      {(making || rest.length > 0) && <div data-testid="minutes-bare" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[14px]"><p role="status">{making ? s('Making the pictures: {{n}} of {{of}}', { n: at?.n ?? 1, of: at?.of ?? making.length }) : rest.length === 1 ? s('1 open issue goes without a picture.') : s('{{n}} open issues go without a picture.', { n: rest.length })}</p>{!making && <Quiet className={tap} onClick={() => setMaking(rest)}>{s('Make them')}</Quiet>}</div>}
      {making && <Suspense fallback={null}><Pictures project={project} run={got?.run ?? null} issues={making} onAt={(n, of) => setAt({ n, of })} onEnd={() => { setTried(new Set([...tried, ...making.map((i) => i.guid)])); setMaking(null); setAt(null) }} /></Suspense>}
      {!making && none > 0 && <p role="status" data-testid="minutes-no-shape" className="mb-3 text-[13.5px] text-[var(--text-dim)]">{none === 1 ? s('One open issue has no picture: what it is about could not be drawn in 3D.') : s('{{n}} open issues have no picture: what they are about could not be drawn in 3D.', { n: none })}</p>}
      {siteOn && <Suspense fallback={null}><PaperGraphs project={project.id} people={people} onBlocks={setGraphs} /></Suspense>}
      {wrong && <Failed className="mb-3 text-[13px]">{s('It could not be copied. Select the text and copy it.')}</Failed>}
      {broken && <Failed className="mb-3 text-[13px]">{s('It could not be made. Close other tabs and open this page again.')}</Failed>}
      {/* A new frame for each change: a frame that loads again adds a step to the browser's way back. */}
      {/* theme-allow-color: a printed report is always on white paper */}
      {!paper ? !broken && <Skeleton rows={6} /> : <iframe key={paper.html.length + String(people) + String(timed) + String(told)} title={s('Minutes for the client')} sandbox="" srcDoc={paper.html} className="block w-full h-[70dvh] min-h-[480px] rounded-[10px] border border-[var(--border)] bg-white" />}
    </div>
  )
}
