// One version against the one before it: what is new, what is still the same
// and what was fixed, with the issues that can be settled and the 3D beside it.
// /workspace/projects/<project>/round/<delivery>

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import What from '../../what/What'
import { page } from '../../page'
import { ChevronLeft } from 'lucide-react'
import { Banner, Primary, Quiet, Skeleton, Tabs, fmtInt } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { SiteLink } from '../site/SiteLine'
import ShareFirst from '../company/ShareFirst'
import { isOption, officialStreams } from '../../../../lib/workspace/projects/lines'
import { wasOption } from './options/lanes'
import { useO } from './options/strings'
import { trendOf } from '../../../../lib/workspace/decide/open'
import { scopeRun } from '../../../../lib/workspace/decide/scope'
import { fmtBytes, type CdeFile } from '../../../../lib/workspace/cde/model'
import { latestIn, inStream, isRequirement, previous, removeDelivery, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { loadLog, versionDeleted } from '../../../../lib/workspace/projects/gate'
import { copiesIn } from '../../../../lib/workspace/round-clash/where'
import { changeProjects, dropIssues, keptFile, useProjects } from '../../../../lib/workspace/projects/store'
import { empty, useHas, useRestored } from '../../../../lib/workspace/keep/state'
import { changeRound, dropRounds, putShot, useRound } from '../../../../lib/workspace/round/store'
import { isOtherModel, isStale } from '../../../../lib/workspace/round/stale'
import { standsFor, type Round, type RoundState } from '../../../../lib/workspace/round/types'
import { openWorkspace, replaceWorkspace } from '../MyChecklist'
import { upToDate } from '../../../../lib/workspace/round-clash/follow'
import { dropClashRuns } from '../../../../lib/workspace/round-clash/store'
import { versionGone } from './again'
import HelpButton from '../../help/HelpButton'
import { useCompareVersion } from './ask/CompareWith'
import { useA as useAny } from '../../../compare/any/strings'
import { MenuItem } from '../../Pop'
import { NewerLine } from '../../together/Newer'
import More from '../../clean/More'
import { attach, shotKey } from './decisions'
import StoryLink from './history/StoryLink'
import IssuesBlock from './IssuesBlock'
import { Changes, Numbers, Problems } from './Lists'
import { MovedLine, MoveTo, OtherFoot, OtherNotice, useOwn } from './OtherBuilding'
import { affectedBy } from './clash/affected'
import AffectedLine from './clash/AffectedLine'
import { clashes, useClashRun } from './clash/session'
import { session, useLines } from './session'
import Stage from './Stage'
import StaleRound from './StaleRound'
import WhyNew from './WhyNew'
import type { RoundViewerHandle } from './viewer/RoundViewer'
import Changed from '../../kit/seen/Changed'
import { firstChange, firstProblem } from './alike'
import { rulesName } from '../projects/ProjectForm'
import { useJ } from '../projects/strings'
import { changesCount, changesIn, firstState, isFirst, kindCounts, landOn, noticeOf, roundPath, type Look, type Shown } from './view'
import { chainText, dayText, looseText, scaleText, stepText, whyText } from './words'
import { many, useR } from './strings'
import { MARKS3, markOf, marksOf, stepOf, type MarkOf } from '../../../../lib/workspace/round/marks'
import Amounts from './cost/Amounts'
import { reviewFromPath } from './review/place'
import SendBar, { isSendPath } from './send/SendBar'
import { useS } from './send/strings'
import { versionName } from '../../../../lib/workspace/round-send/name'
import { trFor } from '../../../../lib/workspace/round-send/strings'
import CopyLink from '../../links/CopyLink'
import { NOT_WRITTEN } from '../../../../lib/workspace/round-send/rule-words'

const RoundViewer = page(() => import('./viewer/RoundViewer'), true)
const ClashTab = page(() => import('./clash/ClashTab'))
const AffectedTab = page(() => import('./clash/AffectedTab'))
const ReviewEntry = page(() => import('./review/Entry'))
const ReviewPage = page(() => import('./review/ReviewPage'))
const SendPage = page(() => import('./send/SendPage'))
const OptionBar = page(() => import('./options/OptionBar'), true)
const Attached = page(() => import('../../attach/Attached'))
const HandoverLine = page(() => import('../all-work/Line')), DaysLine = page(() => import('../build/DaysLine'))

type View = 'problems' | 'model' | 'amounts' | 'clashes' | 'affected'
/** These bring their own 3D. */
const own3d = (v: View): boolean => v === 'clashes' || v === 'affected'
const STATES: readonly RoundState[] = ['new', 'same', 'fixed', 'gone', 'unknown']
const param = (k: string): string | null => new URLSearchParams(location.search).get(k)
/** In the address, so a reload or a link opens the same list. */
function keep(k: string, v: string | null): void {
  const q = new URLSearchParams(location.search)
  if (v) q.set(k, v); else q.delete(k)
  history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}`)
}

function useWide(): boolean {
  const media = '(min-width: 1024px)', [wide, set] = useState(() => (typeof matchMedia === 'undefined' ? true : matchMedia(media).matches))
  useEffect(() => { const m = matchMedia(media), on = (): void => set(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on) }, [])
  return wide
}

/** The entry in Files of a delivery: null when it is not on this device, undefined while it is looked for. */
function useKept(d: Delivery | undefined): CdeFile | null | undefined {
  const [f, set] = useState<{ id: string; file: CdeFile | null }>()
  const id = d?.fileId ?? ''
  useEffect(() => { let live = true; void keptFile(id || undefined).then((file) => { if (live) set({ id, file }) }); return () => { live = false } }, [id])
  return f?.id === id ? f.file : undefined
}

function Frame({ project, d, title, children, compared = true }: { project?: Project; d?: Delivery; title: string; children: ReactNode; /** False while there is no comparison with the version before. */ compared?: boolean }) {
  const tx = useTx(), r = useR(), o = useO(), say = useAny(), compare = useCompareVersion(), h = useRef<HTMLHeadingElement>(null)
  const [again, setAgain] = useState<(() => void) | null>(null), offer = useCallback((run: (() => void) | null) => setAgain(() => run), [])
  // Arriving here by itself or by a link: a screen reader starts at the title.
  useEffect(() => { if (!document.activeElement || document.activeElement === document.body) h.current?.focus({ preventScroll: true }) }, [d?.id, project?.id])
  const before = project && d ? inStream(project, streamOf(d)) : [], prev = d && before[before.indexOf(d) - 1], name = project && d ? [chainText(r, project, d), d.label].filter(Boolean).join(' · ') : title
  return (
    <div data-testid="round-page">
      <button type="button" onClick={() => openWorkspace(project ? `projects/${project.id}` : 'projects')} className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[34px] mb-2 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronLeft aria-hidden size={15} />{project ? r('Back to the project') : tx('Projects')}</button>
      <div className="mb-5">
        <div className="flex items-center gap-1.5"><h1 ref={h} tabIndex={-1} className="min-w-0 text-[20px] font-semibold tracking-[-0.015em] outline-none [overflow-wrap:anywhere]">{name}</h1>{project && d && <HelpButton id="review" name={name} />}<span className="ml-auto" />{project && d && <CopyLink of={{ kind: 'version', project: project.id, id: d.id }} name={[chainText(r, project, d), d.label].filter(Boolean).join(' · ')} facts={[dayText(d.at)]} />}{project && d && (project.deliveries.length > 1 || again) && <More width={270}>{(close) => <>
          {/* With only one there is nothing to compare it with yet. */ project.deliveries.length > 1 && <MenuItem onClick={() => { close(); compare(project, d) }}>{say('Compare with another version')}</MenuItem>}
          {again && <MenuItem onClick={() => { close(); again() }}>{o('It was another option')}</MenuItem>}
        </>}</More>}</div>
        {project && d && <p className="mt-1 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[project.name, !prev ? !isOption(streamOf(d)) && (firstLeft(project, d) ? r('The first one that is left') : r('First version')) : compared && r('compared with {{before}}', { before: prev.label }), dayText(d.at)].filter(Boolean).join(' · ')}</p>}
        {project && d && <div className="mt-1 flex flex-wrap items-center gap-x-5">{!isOption(streamOf(d)) && !wasOption(project, d) && compared && <Suspense fallback={null}><HandoverLine projectId={project.id} id={d.id} /></Suspense>}{isSiteOn() && <SiteLink project={project} first={project.deliveries.length === 1} />}{isSiteOn() && <Suspense fallback={null}><DaysLine projectId={project.id} d={d} /></Suspense>}</div>}
      </div>
      {project && d && (isOption(streamOf(d)) || d.from || previous(project, d.id)) && <Suspense fallback={null}><OptionBar project={project} d={d} onOffer={offer} /></Suspense>}
      {project && !project.archived && <ShareFirst project={project} className="mb-5" />}
      {children}
    </div>
  )
}

/** The file of one of these versions, chosen again: only the very same one will do. */
function ChooseFile({ project, of, onWrong }: { project: Project; of: readonly Delivery[]; onWrong: (said: string) => void }) {
  const r = useR(), input = useRef<HTMLInputElement>(null)
  const found = async (file: File | undefined): Promise<void> => {
    if (!file) return
    onWrong('')
    const { hashFile } = await import('../../../../lib/workspace/projects/check'), got = await hashFile(file).catch(() => null), x = of.find((y) => y.sha256 === got?.sha256)
    if (x) session.fill(project.id, x.id, file, `${project.name} · ${x.label}`); else onWrong(r('This is not the file of {{label}}.', { label: of.map((y) => y.label).join(' / ') }))
  }
  return <><Primary className="!h-[44px] sm:!h-[34px]" onClick={() => input.current?.click()}>{r('Choose the file')}</Primary><input ref={input} type="file" accept=".ifc" hidden data-testid="round-old-file" onChange={(e) => { void found(e.target.files?.[0]); e.target.value = '' }} /></>
}
/** Things that end change what is here: the versions are looked at again. */
const useEnded = (): string => { const back = useRestored(); return `${back}|${useLines().filter((l) => l.state === 'done' || l.state === 'failed').map((l) => l.id).join()}` }

/** Which of the two files is not here is looked at now, not when the round was made: it may be back, or it may be the other one. */
function NoFile({ round, project, d, prev, again }: { round: Round; project: Project; d: Delivery; prev: Delivery | undefined; again: () => void }) {
  const r = useR(), has = useHas([d, prev], `${useEnded()}|${round.at}`), [wrong, setWrong] = useState(''), lines = useLines(), busy = lines.some((l) => l.state === 'opening' || l.state === 'working' || l.state === 'waiting')
  if (!has) return null
  const gone = [d, prev].filter((x): x is Delivery => { const h = x && has.get(x.id); return !!h && !h.file && !h.model })
  if (!gone.length) return <Banner tone="warn" title={r('The two models were not compared')} action={<Quiet disabled={busy} className="!h-[44px] sm:!h-[32px]" onClick={again}>{r('Compare them now')}</Quiet>} />
  return (
    <Banner tone="warn" title={gone.length > 1 ? r('The files of {{label}} and {{before}} are not in this browser', { label: d.label, before: prev?.label ?? '' }) : r('The file of {{label}} is not in this browser', { label: gone[0].label })}
      action={busy ? undefined : <ChooseFile project={project} of={gone} onWrong={setWrong} />}>
      {wrong ? <span role="alert" className="text-[var(--danger)]">{wrong} {gone.map((x) => x.fileName).join(' · ')}</span> : <>{r('Without it, we cannot see what changed in the model.')} {gone.map((x) => x.fileName).join(' · ')}</>}
    </Banner>
  )
}

/** Why there is no full answer, and the one thing to do about it. */
function Notice({ round, project, d, onSee }: { round: Round; project: Project; d: Delivery; onSee: () => void }) {
  const r = useR(), n = noticeOf(round), prev = project.deliveries.find((x) => x.id === round.fromId), before = prev?.label ?? ''
  if (!n) return null
  const again = (): void => session.make(project.id, d.id, d.fileName, `${project.name} · ${d.label}`)
  if (n.kind === 'unknown') return (
    // What fails is said first; that nobody can tell if it is new comes after.
    <Banner tone="warn" title={looseText(r, n)} action={<Quiet className="!h-[44px] sm:!h-[32px]" onClick={onSee}>{r('See which')}</Quiet>}>
      {[n.now > 0 && r('It is not known if they were there before.'), n.now > 0 && n.now < n.n && many(r('{{n}} more could not be compared./{{n}} more could not be compared.'), n.n - n.now, wsLocale()), ...n.why.slice(0, 2).map(([w]) => whyText(r, w))].filter(Boolean).join(' ')}
    </Banner>
  )
  if (n.kind === 'scale') return <Banner tone="warn" title={scaleText(r, n.times)}>{r('One of the two files seems to have the wrong units. Check it before going on.')}</Banner>
  if (n.kind === 'unread') return <Banner tone="warn" title={r('Part of a file could not be read')}>{r('Lines of the file that could not be read: {{n}}', { n: fmtInt(n.n) })}</Banner>

  const torn = round.model.detail === 'cut-short'
  const retry = <Quiet className="!h-[44px] sm:!h-[32px]" onClick={again}>{r('Try again')}</Quiet>
  switch (n.failure) {
    case 'no-file': return <NoFile round={round} project={project} d={d} prev={prev} again={again} />
    // Said to be the same project: why there are no numbers, and nothing to press.
    case 'other-model': return round.sameProject ? <p className="mb-4 text-[13px] text-[var(--text-dim)]">{r('Almost none of the elements of {{label}} are in {{before}}, so there is nothing to compare.', { label: d.label, before })}</p> : <OtherNotice round={round} project={project} d={d} />
    case 'too-big': return <Banner tone="warn" title={r('This computer ran out of memory comparing the models')} action={retry}>{r('Close other tabs and try again. What was checked is saved.')}</Banner>
    case 'skipped': return <Banner tone="warn" title={r('The two models were not compared')} action={<Quiet className="!h-[44px] sm:!h-[32px]" onClick={again}>{r('Compare them now')}</Quiet>} />
    default: return <Banner tone="warn" title={r('The two models could not be compared')} action={torn ? undefined : retry}>{torn ? r('The file is not whole: parts of it are missing. Ask for it to be exported again.') : r('One of the two files could not be read. What was checked is saved.')}</Banner>
  }
}

/** The newest version of its chain, when this one is not it. */
function newerThan(p: Project, d: Delivery): { label: string; open: () => void } | undefined {
  const last = latestIn(p, streamOf(d))
  return last && last.id !== d.id ? { label: last.label, open: () => openWorkspace(roundPath(p.id, last.id)) } : undefined
}

/** Bigger than this, the 3D is not loaded without asking. */
const SELF_3D = 40 * 1024 * 1024

/** There was another one before it in its line, and somebody deleted it. */
const firstLeft = (p: Project, d: Delivery): boolean => loadLog().some((e) => e.type === 'version_deleted' && e.projectId === p.id && e.stream === streamOf(d))

async function remove(project: Project, d: Delivery): Promise<boolean> {
  // What was said to be built outlives the version it was said on.
  if (!(await import('../../../../lib/workspace/round-built/gone').then((m) => m.keepBuilt(project, d)).catch(() => false))) return false
  if (!changeProjects((l) => removeDelivery(l, project.id, d.id))) return false
  versionDeleted(project, d)
  void dropIssues([d.id]); void dropRounds([d.id]); void dropClashRuns([d.id]); void versionGone(project, d)
  openWorkspace(`projects/${project.id}`)
  return true
}

/** Of another building there is nothing to compare: what is shown is its own. */
function Ready({ round, project, d }: { round: Round; project: Project; d: Delivery }) {
  const own = useOwn(round, project, d)
  return own ? <Answer round={own} kept={round} project={project} d={d} /> : <><Notice round={round} project={project} d={d} onSee={() => undefined} /><Skeleton rows={4} /></>
}

function Answer({ round: read, kept, project, d }: { round: Round; /** As it is saved. */ kept: Round; project: Project; d: Delivery }) {
  // What a search for clashes said, only while it is of the versions of today.
  const { run: searched, placed } = useClashRun(project, d.id), round = useMemo(() => upToDate(read, project, placed), [read, project, placed])
  // Until it is known, nothing else is the main button of the screen.
  const [toDecide, setToDecide] = useState(1)
  const r = useR(), { s } = useS(), wide = useWide(), first = isFirst(round), prev = project.deliveries.find((x) => x.id === round.fromId)
  const [view, setView] = useState<View>(() => { const v = param('view'); return v === 'clashes' || (v === 'affected' && isSiteOn() && !first) ? v : first ? 'problems' : v === 'model' || (v === 'amounts' && round.quantities) ? v : 'problems' })
  const [state, setState] = useState<Shown>(() => (param('show') === 'now' ? 'now' : STATES.find((s) => s === param('show') && round.counts[s] > 0) ?? firstState(round)))
  const [only, setOnly] = useState<MarkOf | null>(() => (first ? null : MARKS3.find((k) => k === param('kind')) ?? null))
  const [look, setLook] = useState<Look | null>(null), [side, setSide] = useState<'before' | 'after'>('after')
  /** Counts without the rules that gave them say nothing. */
  // The missing materials of a list are not asked for by a file of three rules on walls.
  const j = useJ(), rules = rulesName(project, d, j), byRules = project.check.kind === 'ids', byUs = round.items.some((i) => !isRequirement(i.rule))
  const [mounted, setMounted] = useState(false), [full, setFull] = useState(false), [ready, setReady] = useState(false)
  const handle = useRef<RoundViewerHandle>(null), opener = useRef<HTMLElement | null>(null)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null), /** Measured with a model in another place, its numbers are not of now: the tab says so, and nothing else repeats them. */ clashRun = useMemo(() => (placed ? null : searched ? scopeRun(searched, null, d.id).run : searched), [searched, placed, d.id])
  /** What this version did to the other disciplines: with another version before and somebody to do it to. */
  const others = isSiteOn() && !first && officialStreams(project).length > 1, did = others && !placed ? affectedBy(searched, d.id) : null, hit = did ? new Set(did.items.map((i) => `${i.x.d}|${i.x.g || i.x.n}`)).size : 0
  const after = useKept(d), before = useKept(prev), can3d = !!after || !!before
  const tried = useRef(new Set<string>()), shooting = useRef(false), [turn, setTurn] = useState(0)
  // Nothing new and nothing fixed in the data: what is new is somewhere else (./view, landOn), and not in the same list as ever.
  // And a first version whose data only has advice opens on what crosses, when something does.
  const [landed, setLanded] = useState(() => !!param('view') || !!param('show') || (first ? round.items.some((i) => i.severity === 'error') : round.counts.new + round.counts.fixed > 0)), landing = !landed, struck = !!did && (did.items.length > 0 || !!did.whole)
  useEffect(() => {
    if (landed || searched === undefined) return
    const x = { affected: struck, clashes: !!clashRun?.causes.length, changes: !first && changesIn(round) > 0 }
    let live = true
    const go = (fresh: boolean): void => { if (live) { setLanded(true); setView(landOn({ ...x, fresh })) } }
    // Whether some is new matters only when there is something else to open on.
    if (searched && x.clashes && x.changes && !x.affected) void trendOf(project, searched, d.id).then((t) => go(!!scopeRun(searched, t, d.id).trend?.now.some((c) => c.state === 'new'))).catch(() => go(false)); else go(false)
    return () => { live = false }
  }, [landed, searched, clashRun, round, struck, project, d.id, first])
  // A project that has just come in opens before its clashes are found. If nobody has touched the page when they come, it goes to them; if somebody is reading, they are offered and the list stays.
  const touched = useRef(false), advice = first && !round.items.some((i) => i.severity === 'error'), [late] = useState(() => advice && !param('view') && !param('show')), crossing = clashRun?.causes.length ? clashRun.total : 0
  useEffect(() => {
    if (!late) return
    const on = (): void => { touched.current = true }, on4 = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    on4.forEach((e) => addEventListener(e, on, { capture: true, passive: true }))
    return () => on4.forEach((e) => removeEventListener(e, on, { capture: true }))
  }, [late])
  useEffect(() => { if (late && landed && crossing > 0 && !touched.current && view === 'problems') { touched.current = true; setView('clashes'); setMounted(false); setFull(false); setReady(false); setLook(null); tried.current.clear() } }, [late, landed, crossing]) // eslint-disable-line react-hooks/exhaustive-deps -- once, when they come
  /** The first thing of a list: what the 3D shows until somebody chooses. */
  const firstOf = (v: View, s: Shown): Look | null => (v === 'model' ? firstChange(only ? { model: { ...round.model, changes: round.model.changes.filter((c) => markOf(c) === only) } } : round, kindCounts(round).map((k) => k.kind)) : v === 'problems' ? firstProblem(round, first ? 'all' : s) : null)
  // The 3D never shows something of another list than the one in sight.
  const show = (l: Look | null): void => { const x = wide ? l : null; setLook(x); if (x) setSide(x.side) }
  const pickState = (s: Shown): void => { setState(s); keep('show', s); if (mounted) show(firstOf(view, s)) }
  const pickView = (v: View): void => {
    setLanded(true)
    setView(v); keep('view', v === 'problems' ? null : v); setOnly(null); keep('kind', null)
    // The clashes bring their own 3D, and two at once is too much memory for a tab.
    if (own3d(v)) { setMounted(false); setFull(false); setReady(false); setLook(null); tried.current.clear() } else if (mounted) show(firstOf(v, state))
  }

  const choose = useCallback((l: Look) => {
    setView((v) => { const other = own3d(v) || v === 'amounts'; if (other) keep('view', null); return other ? 'problems' : v })
    opener.current = document.activeElement as HTMLElement | null
    setLook(l); setSide(l.side); setMounted(true); setFull(true)
  }, [])
  const close = useCallback(() => { setFull(false); opener.current?.focus() }, [])

  // Pictures of the issues, one after another, while the 3D is open anyway: they stay in the issue when it is closed.
  useEffect(() => {
    if (!ready || shooting.current) return
    const missing = round.proposals.filter((p) => !p.shots && !tried.current.has(p.guid) && p.done?.what !== 'kept' && p.now.length + p.before.length > 0), p = missing[0]
    if (!p) return
    shooting.current = true
    tried.current.add(p.guid)
    void (async () => {
      const got = await handle.current?.shoot({ now: p.now, before: p.before }).catch(() => undefined)
      const shots: NonNullable<typeof p.shots> = {}
      for (const s of ['before', 'after'] as const) { const url = got?.[s], key = shotKey(round.id, p.guid, s); if (url && await putShot(key, url)) shots[s] = key }
      let now: typeof p | undefined
      if (shots.before || shots.after) await changeRound(round.id, (x) => ({ ...x, proposals: x.proposals.map((y) => (y.guid === p.guid ? (now = { ...y, shots }) : y)) }))
      if (now?.done?.what === 'resolved') await attach(now)
      shooting.current = false; setTurn((n) => n + 1)
    })()
  }, [ready, round, turn])

  // On a big screen the first of the list is there without asking, once the page is quiet. A big file waits to be asked, with its size said.
  const size = Math.max(after?.size ?? 0, before?.size ?? 0), known = after !== undefined && (before !== undefined || !prev)
  useEffect(() => {
    if (!landed || own3d(view) || view === 'amounts' || !wide || !known || !can3d || mounted || size > SELF_3D || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    const t = setTimeout(() => {
      const l = firstOf(view, state)
      if (l) { setLook((was) => was ?? l); setSide(l.side); setMounted(true) }
    }, 700)
    return () => clearTimeout(t)
    // `firstOf` is of this same round, list and state.
  }, [wide, known, can3d, mounted, size, view, round, first, state, landed]) // eslint-disable-line react-hooks/exhaustive-deps

  const found = after !== undefined && (before !== undefined || !prev), empty = found && !can3d
  // What it was as an option is already two lines: what came after goes under them.
  const was = !isOtherModel(kept) && !!wasOption(project, d), handover = !isOption(streamOf(d)) && <Suspense fallback={null}><HandoverLine projectId={project.id} id={d.id} /></Suspense>
  return (
    <>
      {!first && !isOtherModel(kept) && <Changed marks={marksOf(round)} step={stepOf(round)} line className="mb-4" onGo={(to) => { if ('mark' in to) { pickView('model'); setOnly(to.mark); keep('kind', to.mark); return } pickView('problems'); pickState('show' in to ? to.show : 'now') }} />}
      <MovedLine project={project} d={d} />
      <Notice round={kept} project={project} d={d} onSee={() => { pickView('problems'); pickState('unknown') }} />
      {!isOtherModel(kept) && <Suspense fallback={null}><ReviewEntry project={project} deliveryId={d.id} old={!!newerThan(project, d)} onLeft={setToDecide} more={was && handover} /></Suspense>}
      {/* While there is something to decide, that is the one thing to do here; sending is next to it. */}
      {!isOtherModel(kept) && (toDecide === 0 || !!newerThan(project, d)) && <SendBar round={kept} project={project} d={d} quiet={own3d(view)} />}
      <div className={view === 'amounts' ? '' : 'lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6'}>
        <div className="min-w-0">
          <IssuesBlock round={round} label={d.label} old={!!newerThan(project, d)} />
          <div className={`[&>select]:h-[44px]`}><Tabs label={r('What to look at')} value={view} onChange={pickView} tabs={[{ id: 'problems' as const, label: r('Problems') }, ...(first ? [] : [{ id: 'model' as const, label: r('Changes'), count: changesCount(round) || undefined }, ...(others ? [{ id: 'affected' as const, label: r('Affected'), count: hit || undefined }] : []), ...(round.quantities ? [{ id: 'amounts' as const, label: s('Quantities') }] : [])]), { id: 'clashes' as const, label: r('Clashes'), count: (clashRun && clashRun.total - copiesIn(clashRun)) || undefined }]} /></div>
          {struck && !landing && view !== 'affected' && <AffectedLine run={searched!} a={did!} than={round.fromId} onSee={() => pickView('affected')} />}
          {view === 'problems' && advice && !landing && crossing > 0 && <div data-testid="clashes-line" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3"><p className="flex-1 min-w-[160px] text-[15px] font-medium">{many(r('{{n}} clash/{{n}} clashes'), crossing, wsLocale())}</p><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => pickView('clashes')}>{r('See the clashes')}</Quiet></div>}
          {view === 'problems' && first && <Found round={round} />}
          {view === 'problems' && !first && <div className="mb-4"><Numbers round={round} value={state} onChange={pickState} /></div>}
          {view === 'problems' && !first && !landing && <WhyNew round={round} project={project} d={d} />}
          {view === 'problems' && !landing && rules && <p data-testid="round-rules" className="mb-3 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{byRules && byUs ? r('Checked with “{{rules}}”, and with the quality checks that every model has.', { rules }) : j('Checked with “{{rules}}”', { rules })}</p>}
          {landing ? <Skeleton rows={4} /> : view === 'problems' ? <Problems key={state} round={round} project={project} d={d} state={state} chosen={look?.key ?? null} onLook={choose} /> : view === 'model' ? <Changes round={round} chosen={look?.key ?? null} onLook={choose} only={only} onAll={() => { setOnly(null); keep('kind', null) }} /> : view === 'amounts' ? <Amounts round={round} project={project} /> : view === 'affected' ? <Suspense fallback={<Skeleton rows={3} />}><AffectedTab key={d.id} project={project} d={d} slot={slot} wide={wide} /></Suspense> : <Suspense fallback={<Skeleton rows={3} />}><ClashTab key={d.id} project={project} d={d} slot={slot} wide={wide} /></Suspense>}
          {kept.model.failure === 'other-model' && <OtherFoot round={kept} project={project} d={d} onRemove={() => remove(project, d)} />}
          {kept.model.failure !== 'other-model' && <div className="mt-6 pt-2 border-t border-[var(--border)]"><MoveTo project={project} d={d} /></div>}
        </div>
        {/* Quantities are of the whole version: no picture proves them. It waits hidden, with what it has read. */}
        <div className={view === 'amounts' ? 'hidden' : 'min-w-0'}>
          {own3d(view) ? <div key={view} ref={setSlot} className="contents" /> : (
            <Stage testId="round-3d" mounted={mounted} full={full} wide={wide} onClose={close}
              idle={empty ? <p className="px-8 text-center text-[13px] text-[var(--text-dim)]">{r('The file of this version is not in this browser, so it cannot be seen in 3D.')}</p>
                : <Quiet disabled={!found} onClick={() => { setMounted(true); setFull(true) }}>{r('See in 3D')}{size > SELF_3D && ` · ${fmtBytes(size, wsLocale())}`}</Quiet>}>
              {found && !empty && (
                <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
                  <RoundViewer ref={handle} className="flex-1" before={before && prev ? { file: before, label: prev.label } : null} after={after ? { file: after, label: d.label } : null}
                    target={look ? { now: look.now, before: look.before, change: look.change } : null} side={side} onSide={setSide} shift={round.model.originShift} onReady={() => setReady(true)} />
                </Suspense>
              )}
              <StoryLink project={project} look={look} now={d} before={prev} />
            </Stage>
          )}
        </div>
      </div>
    </>
  )
}

/** A delivery without a round: checked before there were rounds, or in another browser. */
function Missing({ project, d }: { project: Project; d: Delivery }) {
  const r = useR(), lines = useLines(), line = lines.find((l) => (l.state === 'waiting' || l.state === 'working' || l.state === 'opening') && l.make === d.id), has = useHas([d], useEnded())?.get(d.id), [wrong, setWrong] = useState('')
  const gone = has === undefined || !empty(has) ? null : <>
    <p className="mt-2 mx-auto max-w-[56ch] text-[13px] text-[var(--text-dim)]">{r('Choose its file and it will be checked again. If you have a backup, restore it in Projects: it also brings back the issues and what was decided.')}</p>
    <p className="mt-2 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{wrong && <span role="alert" className="text-[var(--danger)]">{wrong} </span>}<What of={{ kind: 'version', project, delivery: d }}>{d.fileName}</What></p>
    <div className="mt-4 flex flex-wrap justify-center gap-2"><ChooseFile project={project} of={[d]} onWrong={setWrong} /><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace('projects')}>{r('Go to Projects')}</Quiet></div>
  </>
  return (
    <div className="rounded-[8px] border border-dashed border-[var(--border-strong)] px-5 py-10 text-center" data-testid={gone ? 'round-lost' : undefined}>
      <p className="text-[15px] font-medium">{line ? stepText(r, line) : gone ? r('What was kept of {{label}} is no longer in this browser', { label: d.label }) : r('This version has not been compared in this browser')}</p>
      {!line && (gone ?? (has !== undefined && <div className="mt-4"><Primary className="!h-[44px] sm:!h-[36px]" onClick={() => session.make(project.id, d.id, d.fileName, `${project.name} · ${d.label}`)}>{r('Prepare this version')}</Primary></div>))}
    </div>
  )
}

/** A review of a version that lost everything has nothing to ask: its round says what happened. */
function useLost(d: Delivery | undefined): boolean {
  const review = reviewFromPath(location.pathname), has = useHas([review ? d : undefined], useEnded()), round = useRound(d?.id ?? '')
  return !!d && !!review && round === null && empty(has?.get(d.id) ?? null)
}

export default function RoundPage(p: { project: Project | undefined; deliveryId: string }) {
  const lost = useLost(p.project?.deliveries.find((x) => x.id === p.deliveryId))
  // Its own page, with its own way of saying that something is missing.
  return reviewFromPath(location.pathname) && !lost ? <Suspense fallback={<Skeleton rows={4} />}><ReviewPage key={p.deliveryId} {...p} /></Suspense> : <RoundOf {...p} />
}
function RoundOf({ project, deliveryId }: { project: Project | undefined; deliveryId: string }) {
  const r = useR(), round = useRound(deliveryId), d = project?.deliveries.find((x) => x.id === deliveryId), home = useProjects().find((p) => p.deliveries.some((x) => x.id === deliveryId))
  // It went to another project, or came back: an old link still finds it.
  const to = d || !home ? '' : roundPath(home.id, deliveryId)
  useEffect(() => { if (to) replaceWorkspace(to) }, [to])
  if (to) return <Skeleton rows={4} />
  if (!project) return <Frame title={r('This version is not in this browser')}><p className="max-w-[60ch] text-[15px] text-[var(--text-dim)]">{r('Rounds are kept in the browser where they were made. Open it there, or drop the version here.')}</p></Frame>
  if (!d) return <Frame project={project} title={r('This version is not here')}><p className="max-w-[60ch] text-[15px] text-[var(--text-dim)]">{r('It was deleted, or it was added in another browser.')}</p></Frame>
  const newer = <NewerLine thing={{ kind: 'version', project: project.id, id: d.id }} className="mb-4" />
  // The numbers of another comparison are not shown, and not sent.
  if (round && round !== 'loading' && isStale(project, round)) return <Frame project={project} d={d} title={project.name} compared={false}>{newer}<StaleRound project={project} d={d} /></Frame>
  // Its own page, so it can be reloaded and the way back is the browser's.
  if (round && round !== 'loading' && isSendPath(location.pathname)) return <Suspense fallback={<Skeleton rows={4} />}><SendPage round={round} project={project} d={d} /></Suspense>
  // Left without a round halfway: it is made by itself too.
  if (!round && d.recount) return <Frame project={project} d={d} title={project.name} compared={false}>{newer}<StaleRound project={project} d={d} /></Frame>
  return (
    <Frame project={project} d={d} title={project.name} compared={!!round && (round === 'loading' || round.model.failure !== 'other-model')}>
      {newer}{round === 'loading' ? <Skeleton rows={4} /> : round ? <Ready key={`${project.id}|${round.fromId}`} round={round} project={project} d={d} /> : <Missing project={project} d={d} />}
      {isSiteOn() && <div className="mt-8 max-w-[640px]"><Suspense fallback={null}><Attached projectId={project.id} level={2} quiet spot={{ to: 'version', id: d.id, name: versionName(trFor(wsLocale()), project, d) }} onAll={(path) => openWorkspace(path)} /></Suspense></div>}
    </Frame>
  )
}

/** One wall of a curtain wall is called as the next one, and in many models no element says its type: each is counted apart, or nine things that matter are four hundred. */
function Found({ round }: { round: Round }) {
  const r = useR(), all = STATES.reduce((n, s) => n + round.counts[s], 0), names = round.items.length === all ? round.items.filter((x) => x.rule === 'RULE_DUPLICATE_NAME').length : 0
  const blank = round.items.length === all ? round.items.filter((x) => NOT_WRITTEN.has(x.rule)).length : 0, real = all - names - blank + round.items.reduce((n, i) => n + standsFor(i) - 1, 0)
  return <h2 data-testid="round-found" className="mb-3 text-[15px] font-semibold">{real || !blank ? r('Problems found: {{n}}', { n: fmtInt(real) }) : r('Missing information: {{n}}', { n: fmtInt(blank) })}{blank > 0 && <span className="block mt-0.5 text-[15px] font-normal text-[var(--text-dim)]">{real > 0 && `${r('Missing information: {{n}}', { n: fmtInt(blank) })}. `}{r('The model looks right without it; it is missed when measuring, buying or maintaining.')}</span>}{names > 0 && <span className="block mt-0.5 text-[15px] font-normal text-[var(--text-dim)]">{many(r('And {{n}} repeated name, that is seldom a fault/And {{n}} repeated names, that are seldom a fault'), names, wsLocale())}</span>}</h2>
}
