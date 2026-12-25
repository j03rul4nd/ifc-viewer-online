// What changed between any two versions of a discipline? Choosing them is what
// is done here; the answer is the one of a round, with its lists and its 3D, and
// nothing is decided on it. /workspace/round/<project>/compare?from=&to=

import { Suspense, useCallback, useEffect, useId, useRef, useState } from 'react'
import { page } from '../../../page'
import { ArrowRight, ChevronLeft } from 'lucide-react'
import { Banner, Quiet, Skeleton, Tabs, inputClass } from '../../../ui'
import { wsLocale } from '../../../i18n'
import { shortDay } from '../../../dates'
import { fmtBytes, type CdeFile } from '../../../../../lib/workspace/cde/model'
import { keptFile } from '../../../../../lib/workspace/projects/store'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { compareAny, neighbours, wayBetween, type FreeRound } from '../../../../../lib/workspace/round/free'
import type { Step } from '../../../../../lib/workspace/round/prepare'
import { chainOf } from '../../../../../lib/workspace/round/story'
import type { RoundState } from '../../../../../lib/workspace/round/types'
import { streamOf } from '../../../../../lib/workspace/projects/model'
import { openWorkspace, replaceWorkspace } from '../../MyChecklist'
import { firstChange, firstProblem } from '../alike'
import { Changes, Numbers, Problems } from '../Lists'
import Stage from '../Stage'
import { useR } from '../strings'
import { changesCount, firstState, kindCounts, roundPath, type Look } from '../view'
import { chainText, scaleText, stepText } from '../words'
import { askedVersions } from './place'
import StoryLink from './StoryLink'
import { useH } from './strings'
import { pathOf } from './Timeline'

const RoundViewer = page(() => import('../viewer/RoundViewer'), true)
/** Bigger than this, the 3D is not loaded without asking (as in the round). */
const SELF_3D = 40 * 1024 * 1024

function useAsked(): { from: string; to: string } {
  const [asked, set] = useState(() => askedVersions(location.search))
  useEffect(() => { const on = (): void => set(askedVersions(location.search)); addEventListener('popstate', on); return () => removeEventListener('popstate', on) }, [])
  return asked
}
function useWide(): boolean {
  const media = '(min-width: 1024px)', [wide, set] = useState(() => (typeof matchMedia === 'undefined' ? true : matchMedia(media).matches))
  useEffect(() => { const m = matchMedia(media), on = (): void => set(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on) }, [])
  return wide
}

type Got = { is: 'working'; step?: Step; pct: number } | { is: 'done'; round: FreeRound } | { is: 'stopped' } | { is: 'failed'; file?: string }

export default function ComparePage({ project: p }: { project: Project | undefined }) {
  const h = useH(), r = useR(), asked = useAsked(), way = p ? wayBetween(p, asked.from, asked.to) : null, title = useRef<HTMLHeadingElement>(null), names = useId()
  const a = way?.[0], b = way?.[way.length - 1], next = p && a && b ? neighbours(p, a.id, b.id) : null, [turn, setTurn] = useState(0), [got, setGot] = useState<Got>({ is: 'working', pct: 0 }), stop = useRef<AbortController | null>(null)
  const pid = p?.id, from = a?.id, to = b?.id, nextTo = !!next
  // One after the other: that is a round, and the one there is (or the way to make it) is opened.
  useEffect(() => { if (pid && next) replaceWorkspace(roundPath(pid, next.id)) }, [pid, next])
  useEffect(() => {
    if (!pid || !from || !to || nextTo) return
    const c = new AbortController(); stop.current = c; let live = true
    setGot({ is: 'working', pct: 0 })
    void compareAny(pid, from, to, { signal: c.signal, onStep: (step, pct) => { if (live) setGot({ is: 'working', step, pct }) } })
      .then((round) => { if (live) setGot(round ? { is: 'done', round } : { is: 'stopped' }) }, (e: Error & { message: string }) => { if (live) setGot({ is: 'failed', ...(/\.ifc$/i.test(e.message) ? { file: e.message } : {}) }) })
    return () => { live = false; c.abort() }
  }, [pid, from, to, nextTo, turn])
  useEffect(() => { if (!document.activeElement || document.activeElement === document.body) title.current?.focus({ preventScroll: true }) }, [])

  const back = <button type="button" onClick={() => openWorkspace(p ? `projects/${p.id}` : 'projects')} className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] mb-2 max-w-full text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronLeft aria-hidden size={15} className="shrink-0" /><span className="truncate">{p?.name ?? r('Go to Projects')}</span></button>
  if (!p || !a || !b) {
    const known = p?.deliveries.find((d) => d.id === asked.from || d.id === asked.to)
    return <div data-testid="compare-page">{back}<h1 ref={title} tabIndex={-1} className="text-[22px] font-semibold tracking-[-0.015em] outline-none">{p ? h('Compare two versions') : h('The project is not in this browser')}</h1>{p && <p className="mt-2 text-[14px] text-[var(--text-dim)]">{h('One of the two versions is not in this project any more.')}{known ? ` (${known.label})` : ''}</p>}</div>
  }
  if (next) return <Skeleton rows={4} />
  const chain = chainOf(p, streamOf(b)), change = (x: string, y: string): void => { if (x !== y) replaceWorkspace(pathOf(p, x, y)) }
  const select = (label: string, value: string, other: string, on: (id: string) => void) => (
    <label className="flex items-center gap-2 text-[13px] text-[var(--text-dim)] min-w-0"><span id={`${names}${label}`}>{h(label)}</span>
      <select className={`${inputClass} !w-auto min-w-0 max-w-full !h-[44px] sm:!h-[34px]`} value={value} onChange={(e) => on(e.target.value)}>{chain.filter((d) => d.id !== other).map((d) => <option key={d.id} value={d.id}>{d.label} · {shortDay(d.at)}</option>)}</select></label>
  )
  return (
    <div data-testid="compare-page">
      {back}
      <h1 ref={title} tabIndex={-1} className="text-[22px] font-semibold tracking-[-0.015em] outline-none [overflow-wrap:anywhere]">{[chainText(r, p, b), h('From {{a}} to {{b}}', { a: a.label, b: b.label })].filter(Boolean).join(' · ')}</h1>
      <p className="mt-1 text-[13px] text-[var(--text-dim)]">{h('Only to look: nothing is decided here.')}{' '}<button type="button" onClick={() => openWorkspace(roundPath(p.id, b.id))} className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{h('Go to {{label}}', { label: b.label })}<ArrowRight aria-hidden size={13} /></button></p>
      <div className="mt-3 mb-5 flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="compare-choose">{select('From', a.id, b.id, (id) => change(id, b.id))}{select('To', b.id, a.id, (id) => change(a.id, id))}</div>
      {got.is === 'working' ? <div role="status" className="py-8 text-[14px]"><p>{h('Comparing {{a}} with {{b}}…', { a: a.label, b: b.label })}</p>{got.step && <p className="mt-1 text-[13px] text-[var(--text-dim)] tabular-nums">{stepText(r, { id: 0, name: '', state: 'working', at: 0, pct: got.pct, step: got.step })}{got.pct > 0 && got.pct < 100 ? ` ${Math.round(got.pct)} %` : ''}</p>}<div className="mt-3"><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => stop.current?.abort()}>{h('Stop')}</Quiet></div></div>
        : got.is === 'stopped' ? <Banner tone="info" title={h('It was stopped.')} action={<Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => setTurn((n) => n + 1)}>{r('Try again')}</Quiet>} />
          : got.is === 'failed' ? <Banner tone="warn" title={r('The two models could not be compared')} action={<Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => setTurn((n) => n + 1)}>{r('Try again')}</Quiet>}>{got.file ? r('The file of {{label}} is not in this browser', { label: got.file }) : null}</Banner>
            : <Answer key={`${got.round.fromId}|${got.round.toId}|${got.round.at}`} round={got.round} project={p} from={a} to={b} />}
    </div>
  )
}

function useKept(d: Delivery): CdeFile | null | undefined {
  const [f, set] = useState<CdeFile | null>()
  useEffect(() => { let live = true; void keptFile(d.fileId).then((x) => { if (live) set(x) }); return () => { live = false } }, [d.fileId])
  return f
}

/** Why part of the answer is not there. */
function Missing({ round, from, to }: { round: FreeRound; from: Delivery; to: Delivery }) {
  const r = useR(), h = useH(), f = round.model.failure
  if (round.unknownWay) return <Banner tone="warn" title={h('Nobody compared {{labels}} with the version before, and the identifiers changed on the way: elements were recognised by their shape alone.', { labels: round.unknownWay.join(', ') })} />
  if (!f) return round.model.scale ? <Banner tone="warn" title={scaleText(r, round.model.scale)} /> : null
  return <Banner tone="warn" title={f === 'no-file' ? r('The file of {{label}} is not in this browser', { label: round.model.detail === 'this' ? to.label : from.label }) : f === 'other-model' ? r('Almost none of the elements of {{label}} are in {{before}}, so there is nothing to compare.', { label: to.label, before: from.label }) : r('The two models could not be compared')}>
    {f === 'no-file' ? r('Without it, we cannot see what changed in the model.') : null}
  </Banner>
}

function Answer({ round, project, from, to }: { round: FreeRound; project: Project; from: Delivery; to: Delivery }) {
  const r = useR(), wide = useWide(), before = useKept(from), after = useKept(to), known = before !== undefined && after !== undefined, can3d = !!before || !!after, size = Math.max(before?.size ?? 0, after?.size ?? 0)
  const changed = changesCount(round), [view, setView] = useState<'model' | 'problems'>(round.model.failure ? 'problems' : 'model'), [state, setState] = useState<RoundState>(() => firstState(round))
  const [look, setLook] = useState<Look | null>(null), [side, setSide] = useState<'before' | 'after'>('after'), [mounted, setMounted] = useState(false), [full, setFull] = useState(false), opener = useRef<HTMLElement | null>(null)
  const firstOf = (v: typeof view, s: RoundState): Look | null => (v === 'model' ? firstChange(round, kindCounts(round).map((k) => k.kind)) : firstProblem(round, s))
  const show = (l: Look | null): void => { if (!mounted) return; const x = wide ? l : null; setLook(x); if (x) setSide(x.side) }
  const choose = useCallback((l: Look) => { opener.current = document.activeElement as HTMLElement | null; setLook(l); setSide(l.side); setMounted(true); setFull(true) }, [])
  const close = useCallback(() => { setFull(false); opener.current?.focus() }, [])
  useEffect(() => {
    if (!wide || !known || !can3d || mounted || size > SELF_3D) return
    const t = setTimeout(() => { const l = firstOf(view, state); if (l) { setLook((was) => was ?? l); setSide(l.side); setMounted(true) } }, 700)
    return () => clearTimeout(t)
    // `firstOf` is of this same comparison, list and state.
  }, [wide, known, can3d, mounted, size, view, state]) // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <Missing round={round} from={from} to={to} />
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6">
      <div className="min-w-0">
        <div className="[&>select]:h-[44px]"><Tabs label={r('What to look at')} value={view} onChange={(v) => { setView(v); show(firstOf(v, state)) }} tabs={[{ id: 'model' as const, label: r('Changes'), count: changed || undefined }, { id: 'problems' as const, label: r('Problems') }]} /></div>
        {view === 'model' ? <Changes round={round} chosen={look?.key ?? null} onLook={choose} /> : <>
          <div className="mb-4"><Numbers round={round} value={state} onChange={(s) => { setState(s); show(firstOf('problems', s)) }} /></div>
          <Problems key={state} round={round} state={state} chosen={look?.key ?? null} onLook={choose} />
        </>}
      </div>
      <div className="min-w-0">
        <Stage testId="compare-3d" mounted={mounted} full={full} wide={wide} onClose={close}
          idle={known && !can3d ? <p className="px-8 text-center text-[13.5px] text-[var(--text-dim)]">{r('The file of this version is not in this browser, so it cannot be seen in 3D.')}</p>
            : <Quiet disabled={!known} onClick={() => { setMounted(true); setFull(true) }}>{r('See in 3D')}{size > SELF_3D && ` · ${fmtBytes(size, wsLocale())}`}</Quiet>}>
          {known && can3d && <Suspense fallback={<div className="flex-1" aria-busy="true" />}>
            <RoundViewer className="flex-1" before={before ? { file: before, label: from.label } : null} after={after ? { file: after, label: to.label } : null} target={look ? { now: look.now, before: look.before } : null} side={side} onSide={setSide} shift={round.model.originShift} />
          </Suspense>}
          <StoryLink project={project} look={look} now={to} before={from} />
        </Stage>
      </div>
    </div>
  </>
}
