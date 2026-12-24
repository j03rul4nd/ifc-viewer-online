// One version against the one before it: what is new, what is still the same
// and what was fixed, with the issues that can be settled and the 3D beside it.
// /workspace/projects/<project>/round/<delivery>

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { Banner, Primary, Quiet, Skeleton, Tabs, fmtInt, inputClass } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import { scopeRun } from '../../../../lib/workspace/decide/scope'
import { fmtBytes, type CdeFile } from '../../../../lib/workspace/cde/model'
import { latestIn, inStream, removeDelivery, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { changeProjects, dropIssues, keepFile, keptFile, useProjects } from '../../../../lib/workspace/projects/store'
import { changeRound, dropRounds, putShot, useRound } from '../../../../lib/workspace/round/store'
import { isOtherModel, isStale } from '../../../../lib/workspace/round/stale'
import type { Round, RoundState } from '../../../../lib/workspace/round/types'
import { ME } from '../team/sample'
import { openWorkspace, replaceWorkspace } from '../MyChecklist'
import { upToDate } from '../../../../lib/workspace/round-clash/follow'
import { dropClashRuns } from '../../../../lib/workspace/round-clash/store'
import { versionGone } from './again'
import { attach, shotKey } from './decisions'
import IssuesBlock from './IssuesBlock'
import { Changes, Numbers, Problems } from './Lists'
import { MovedLine, OtherFoot, OtherNotice, useOwn } from './OtherBuilding'
import { clashes, useClashRun } from './clash/session'
import { session, useLines } from './session'
import Stage from './Stage'
import StaleRound from './StaleRound'
import type { RoundViewerHandle } from './viewer/RoundViewer'
import { changesIn, firstState, groupsOf, isFirst, lookAtChange, lookAtIssue, lookAtItem, noticeOf, roundPath, type Look } from './view'
import { chainText, dayText, scaleText, stepText, whyText } from './words'
import { useR } from './strings'
import Amounts from './cost/Amounts'
import { reviewFromPath } from './review/place'
import SendBar, { isSendPath } from './send/SendBar'
import { useS } from './send/strings'

const RoundViewer = lazy(() => import('./viewer/RoundViewer'))
const ClashTab = lazy(() => import('./clash/ClashTab'))
const ReviewEntry = lazy(() => import('./review/Entry'))
const ReviewPage = lazy(() => import('./review/ReviewPage'))
const SendPage = lazy(() => import('./send/SendPage'))

type View = 'problems' | 'model' | 'amounts' | 'clashes'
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
  const tx = useTx(), r = useR(), h = useRef<HTMLHeadingElement>(null)
  // Arriving here by itself or by a link: a screen reader starts at the title.
  useEffect(() => { if (!document.activeElement || document.activeElement === document.body) h.current?.focus({ preventScroll: true }) }, [d?.id, project?.id])
  const before = project && d ? inStream(project, streamOf(d)) : [], prev = d && before[before.indexOf(d) - 1], many = project && project.deliveries.length > 1
  return (
    <div data-testid="round-page">
      <button type="button" onClick={() => openWorkspace(project ? `projects/${project.id}` : 'projects')} className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] mb-2 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronLeft aria-hidden size={15} />{project ? r('Back to the project') : tx('Projects')}</button>
      <div className="mb-5 flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1 min-w-0">
          <h1 ref={h} tabIndex={-1} className="text-[22px] font-semibold tracking-[-0.015em] outline-none [overflow-wrap:anywhere]">{title}</h1>
          {project && d && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{[chainText(r, project, d), !prev ? r('First version') : compared ? r('{{label}} compared with {{before}}', { label: d.label, before: prev.label }) : d.label, dayText(d.at)].filter(Boolean).join(' · ')}</p>}
        </div>
        {many && d && (
          <select aria-label={r('See another version')} className={`${inputClass} !h-[44px] sm:!h-[34px] sm:!w-auto sm:max-w-[260px]`} value={d.id} onChange={(e) => openWorkspace(roundPath(project.id, e.target.value))}>
            {[...project.deliveries].reverse().map((x) => <option key={x.id} value={x.id}>{[x.label, chainText(r, project, x), dayText(x.at)].filter(Boolean).join(' · ')}</option>)}
          </select>
        )}
      </div>
      {children}
    </div>
  )
}

/** Why there is no full answer, and the one thing to do about it. */
function Notice({ round, project, d, onSee }: { round: Round; project: Project; d: Delivery; onSee: () => void }) {
  const r = useR(), input = useRef<HTMLInputElement>(null), [wrong, setWrong] = useState('')
  const n = noticeOf(round), prev = project.deliveries.find((x) => x.id === round.fromId), before = prev?.label ?? ''
  if (!n) return null
  const again = (): void => session.make(project.id, d.id, d.fileName, `${project.name} · ${d.label}`)
  if (n.kind === 'unknown') return (
    <Banner tone="warn" title={n.n === 1 ? r('1 problem could not be compared') : r('{{n}} problems could not be compared', { n: fmtInt(n.n) })} action={<Quiet className="!h-[44px] sm:!h-[32px]" onClick={onSee}>{r('See which')}</Quiet>}>
      {n.why.slice(0, 2).map(([w]) => whyText(r, w)).join(' ')}
    </Banner>
  )
  if (n.kind === 'scale') return <Banner tone="warn" title={scaleText(r, n.times)}>{r('It looks like a mistake in the units of the file. Ask for it to be exported again.')}</Banner>
  if (n.kind === 'unread') return <Banner tone="warn" title={r('Part of a file could not be read')}>{r('Lines of the file that could not be read: {{n}}', { n: fmtInt(n.n) })}</Banner>

  /** The file of the version before, chosen again: only the very same one will do. */
  const found = async (file: File | undefined): Promise<void> => {
    if (!file || !prev) return
    setWrong('')
    const { hashFile } = await import('../../../../lib/workspace/projects/check')
    const got = await hashFile(file).catch(() => null)
    if (got?.sha256 !== prev.sha256) { setWrong(r('This is not the file of {{label}}.', { label: before })); return }
    const id = await keepFile(project, file, ME)
    if (!id || !changeProjects((l) => l.map((p) => (p.id === project.id ? { ...p, deliveries: p.deliveries.map((x) => (x.id === prev.id ? { ...x, fileId: id } : x)) } : p)))) { setWrong(r('Not saved: this browser has no space left.')); return }
    again()
  }
  const torn = round.model.detail === 'cut-short'
  const retry = <Quiet className="!h-[44px] sm:!h-[32px]" onClick={again}>{r('Try again')}</Quiet>
  switch (n.failure) {
    case 'no-file': return (
      <Banner tone="warn" title={r('The file of {{label}} is not in this browser', { label: before })}
        action={<><Primary className="!h-[44px] sm:!h-[34px]" onClick={() => input.current?.click()}>{r('Choose the file')}</Primary><input ref={input} type="file" accept=".ifc" hidden data-testid="round-old-file" onChange={(e) => { void found(e.target.files?.[0]); e.target.value = '' }} /></>}>
        {wrong ? <span role="alert" className="text-[var(--danger)]">{wrong} {prev?.fileName}</span> : <>{r('Without it, we cannot see what changed in the model.')} {prev?.fileName}</>}
      </Banner>
    )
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

function remove(project: Project, d: Delivery): boolean {
  if (!changeProjects((l) => removeDelivery(l, project.id, d.id))) return false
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
  const round = useMemo(() => upToDate(read, project), [read, project])
  // Until it is known, nothing else is the main button of the screen.
  const [toDecide, setToDecide] = useState(1)
  const r = useR(), { s } = useS(), wide = useWide(), first = isFirst(round), prev = project.deliveries.find((x) => x.id === round.fromId)
  const [view, setView] = useState<View>(() => { const v = param('view'); return v === 'clashes' ? v : first ? 'problems' : v === 'model' || (v === 'amounts' && round.quantities) ? v : 'problems' })
  const [state, setState] = useState<RoundState>(() => STATES.find((s) => s === param('show') && round.counts[s] > 0) ?? firstState(round))
  const [look, setLook] = useState<Look | null>(null), [side, setSide] = useState<'before' | 'after'>('after')
  const [mounted, setMounted] = useState(false), [full, setFull] = useState(false), [ready, setReady] = useState(false), [pictures, setPictures] = useState(false), [taking, setTaking] = useState<string | null>(null)
  const handle = useRef<RoundViewerHandle>(null), opener = useRef<HTMLElement | null>(null)
  const [slot, setSlot] = useState<HTMLDivElement | null>(null), searched = useClashRun(project, d.id).run, clashRun = useMemo(() => (searched ? scopeRun(searched, null, d.id).run : searched), [searched, d.id])
  const after = useKept(d), before = useKept(prev), can3d = !!after || !!before
  const tried = useRef(new Set<string>()), shooting = useRef(false), [turn, setTurn] = useState(0)
  const pickState = (s: RoundState): void => { setState(s); keep('show', s) }
  const pickView = (v: View): void => {
    setView(v); keep('view', v === 'problems' ? null : v)
    // The clashes bring their own 3D, and two at once is too much memory for a tab.
    if (v === 'clashes') { setMounted(false); setFull(false); setReady(false); setPictures(false); setTaking(null); setLook(null); tried.current.clear() }
  }

  const choose = useCallback((l: Look) => {
    setView((v) => { if (v === 'clashes') keep('view', null); return v === 'clashes' ? 'problems' : v })
    opener.current = document.activeElement as HTMLElement | null
    setLook(l); setSide(l.side); setMounted(true); setFull(true)
  }, [])
  const close = useCallback(() => { setFull(false); opener.current?.focus() }, [])

  // Pictures of the issues, one after another, when somebody asks to see them or the 3D is open anyway.
  useEffect(() => {
    if (!ready || shooting.current) return
    const missing = round.proposals.filter((p) => !p.shots && !tried.current.has(p.guid) && p.done?.what !== 'kept' && p.now.length + p.before.length > 0), p = missing[0]
    if (!p) { setTaking(null); return }
    shooting.current = true
    setTaking(r('Pictures: {{n}} of {{of}}', { n: tried.current.size + 1, of: tried.current.size + missing.length }))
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
  }, [ready, round, turn, r])

  // On a big screen the first of the list is there without asking, once the page is quiet. A big file waits to be asked, with its size said.
  const size = Math.max(after?.size ?? 0, before?.size ?? 0), known = after !== undefined && (before !== undefined || !prev)
  useEffect(() => {
    if (view === 'clashes' || !wide || !known || !can3d || mounted || size > SELF_3D || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    const t = setTimeout(() => {
      const l = view === 'model' ? round.model.changes.filter((c) => c.el.g).map(lookAtChange)[0] : groupsOf(round, first ? 'all' : state).flatMap((g) => g.items).map(lookAtItem).find((x) => x !== null)
      if (l) { setLook((was) => was ?? l); setSide(l.side); setMounted(true) }
    }, 700)
    return () => clearTimeout(t)
  }, [wide, known, can3d, mounted, size, view, round, first, state])

  const found = after !== undefined && (before !== undefined || !prev), empty = found && !can3d
  return (
    <>
      <MovedLine project={project} d={d} />
      <Notice round={kept} project={project} d={d} onSee={() => { pickView('problems'); pickState('unknown') }} />
      {!isOtherModel(kept) && <Suspense fallback={null}><ReviewEntry project={project} deliveryId={d.id} old={!!newerThan(project, d)} onLeft={setToDecide} /></Suspense>}
      {/* While there is something to decide, that is the one thing to do here; sending is next to it. */}
      {!isOtherModel(kept) && (toDecide === 0 || !!newerThan(project, d)) && <SendBar round={kept} project={project} d={d} quiet={view === 'clashes'} />}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6">
        <div className="min-w-0">
          <IssuesBlock round={round} label={d.label} newer={newerThan(project, d)} chosen={look?.key ?? null} onLook={choose} onClashes={() => { pickView('clashes'); clashes.start(project, d.id) }} can3d={can3d} taking={taking} pictures={pictures} onPictures={(on) => { setPictures(on); if (on) { if (view === 'clashes') pickView('problems'); const p = round.proposals.find((x) => !x.done && x.now.length + x.before.length > 0) ?? round.proposals[0], l = p && lookAtIssue(p); if (l && (!mounted || !look)) { setLook(l); setSide(l.side) } setMounted(true) } }} />
          <div className="[&>select]:h-[44px]"><Tabs label={r('What to look at')} value={view} onChange={pickView} tabs={[{ id: 'problems' as const, label: r('Problems') }, ...(first ? [] : [{ id: 'model' as const, label: r('Changes in the model'), count: changesIn(round) || undefined }, ...(round.quantities ? [{ id: 'amounts' as const, label: s('Quantities') }] : [])]), { id: 'clashes' as const, label: r('Clashes'), count: clashRun?.causes.length || undefined }]} /></div>
          {view === 'problems' && first && <h2 className="mb-3 text-[16px] font-semibold">{r('Problems found: {{n}}', { n: fmtInt(STATES.reduce((n, s) => n + round.counts[s], 0)) })}</h2>}
          {view === 'problems' && !first && <div className="mb-4"><Numbers round={round} value={state} onChange={pickState} /></div>}
          {view === 'problems' ? <Problems key={state} round={round} state={state} chosen={look?.key ?? null} onLook={choose} /> : view === 'model' ? <Changes round={round} chosen={look?.key ?? null} onLook={choose} /> : view === 'amounts' ? <Amounts round={round} project={project} /> : <Suspense fallback={<Skeleton rows={3} />}><ClashTab key={d.id} project={project} d={d} slot={slot} wide={wide} /></Suspense>}
          {kept.model.failure === 'other-model' && <OtherFoot round={kept} project={project} d={d} onRemove={() => remove(project, d)} />}
        </div>
        <div className="min-w-0">
          {view === 'clashes' ? <div ref={setSlot} className="contents" /> : (
            <Stage testId="round-3d" mounted={mounted} full={full} wide={wide} onClose={close}
              idle={empty ? <p className="px-8 text-center text-[13.5px] text-[var(--text-dim)]">{r('The file of this version is not in this browser, so it cannot be seen in 3D.')}</p>
                : <Quiet disabled={!found} onClick={() => { setMounted(true); setFull(true) }}>{r('See in 3D')}{size > SELF_3D && ` · ${fmtBytes(size, wsLocale())}`}</Quiet>}>
              {found && !empty && (
                <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
                  <RoundViewer ref={handle} className="flex-1" before={before && prev ? { file: before, label: prev.label } : null} after={after ? { file: after, label: d.label } : null}
                    target={look ? { now: look.now, before: look.before } : null} side={side} onSide={setSide} shift={round.model.originShift} onReady={() => setReady(true)} />
                </Suspense>
              )}
            </Stage>
          )}
        </div>
      </div>
    </>
  )
}

/** A delivery without a round: checked before there were rounds, or in another browser. */
function Missing({ project, d }: { project: Project; d: Delivery }) {
  const r = useR(), lines = useLines(), line = lines.find((l) => (l.state === 'waiting' || l.state === 'working') && l.make === d.id)
  return (
    <div className="rounded-[10px] border border-dashed border-[var(--border-strong)] px-5 py-10 text-center">
      <p className="text-[14px] font-medium">{line ? stepText(r, line) : r('This version has no round in this browser')}</p>
      {!line && <div className="mt-4"><Primary className="!h-[44px] sm:!h-[36px]" onClick={() => session.make(project.id, d.id, d.fileName, `${project.name} · ${d.label}`)}>{r('Prepare the round')}</Primary></div>}
    </div>
  )
}

export default function RoundPage(p: { project: Project | undefined; deliveryId: string }) {
  // Its own page, with its own way of saying that something is missing.
  return reviewFromPath(location.pathname) ? <Suspense fallback={<Skeleton rows={4} />}><ReviewPage key={p.deliveryId} {...p} /></Suspense> : <RoundOf {...p} />
}
function RoundOf({ project, deliveryId }: { project: Project | undefined; deliveryId: string }) {
  const r = useR(), round = useRound(deliveryId), d = project?.deliveries.find((x) => x.id === deliveryId), home = useProjects().find((p) => p.deliveries.some((x) => x.id === deliveryId))
  // It went to another project, or came back: an old link still finds it.
  const to = d || !home ? '' : roundPath(home.id, deliveryId)
  useEffect(() => { if (to) replaceWorkspace(to) }, [to])
  if (to) return <Skeleton rows={4} />
  if (!project) return <Frame title={r('This round is not in this browser')}><p className="max-w-[60ch] text-[14px] text-[var(--text-dim)]">{r('Rounds are kept in the browser where they were made. Open it there, or drop the version here.')}</p></Frame>
  if (!d) return <Frame project={project} title={r('This version is not here')}><p className="max-w-[60ch] text-[14px] text-[var(--text-dim)]">{r('It was deleted, or it was added in another browser.')}</p></Frame>
  // The numbers of another comparison are not shown, and not sent.
  if (round && round !== 'loading' && isStale(project, round)) return <Frame project={project} d={d} title={project.name} compared={false}><StaleRound project={project} d={d} /></Frame>
  // Its own page, so it can be reloaded and the way back is the browser's.
  if (round && round !== 'loading' && isSendPath(location.pathname)) return <Suspense fallback={<Skeleton rows={4} />}><SendPage round={round} project={project} d={d} /></Suspense>
  // Left without a round halfway: it is made by itself too.
  if (!round && d.recount) return <Frame project={project} d={d} title={project.name} compared={false}><StaleRound project={project} d={d} /></Frame>
  return (
    <Frame project={project} d={d} title={project.name} compared={!!round && (round === 'loading' || round.model.failure !== 'other-model')}>
      {round === 'loading' ? <Skeleton rows={4} /> : round ? <Ready key={`${project.id}|${round.fromId}`} round={round} project={project} d={d} /> : <Missing project={project} d={d} />}
    </Frame>
  )
}
