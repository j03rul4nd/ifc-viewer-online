// Where the models of a project clash, gathered by what has to be decided: the
// list on one side, each crossing in 3D on the other, and one issue per cause.

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { page } from '../../../page'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Banner, Primary, Quiet, Skeleton, fmtInt } from '../../../ui'
import HelpButton from '../../../help/HelpButton'
import { wsLocale } from '../../../i18n'
import { fmtBytes, type CdeFile } from '../../../../../lib/workspace/cde/model'
import { scopeRun } from '../../../../../lib/workspace/decide/scope'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import { isOpen, type Issue } from '../../../../../lib/workspace/issues/model'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { keptFile } from '../../../../../lib/workspace/projects/store'
import { sidesOf } from '../../../../../lib/workspace/round-clash/run'
import type { ClashCause, ClashRun, ClashSide } from '../../../../../lib/workspace/round-clash/types'
import { copiesIn, placesOf } from '../../../../../lib/workspace/round-clash/where'
import { goToIssue, statusText } from '../../issues/shared'
import { useTeamTx } from '../../team/i18n'
import Stage from '../Stage'
import { form, useR } from '../strings'
import { causeText, classText, sideText, useClashT, type ClashT } from '../viewer/clash-strings'
import type { ClashViewerHandle } from '../viewer/ClashViewer'
import CreateIssues from './CreateIssues'
import { createdText, heldText } from './issue-words'
import { clashes, useClashRun, type Job } from './session'
import { asSide, inTurn, issuesOf, leftOut, someOf, staleOf, verdictOf, type Held, type Stale } from './view'
import { listText, useC } from './strings'

const ClashSeats = page(() => import('../../site/ClashSeats'))
const ClashViewer = page(() => import('../viewer/ClashViewer'), true)
/** Bigger than this, a 3D is not loaded without asking. */
export const SELF_3D = 40 * 1024 * 1024
const PAGE = 40
const NONE: Issue[] = []
const big = '!h-[44px] sm:!h-[34px]'
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

/** "Arquitectura v2". */
const named = (sides: readonly ClashSide[], tr: ClashT) => (s: ClashSide): string => `${sideText({ sides: [...sides] }, sides.indexOf(s), tr)} ${s.label}`

export function useFiles(run: ClashRun | null | undefined, project: Project): Record<string, CdeFile | undefined> | undefined {
  const [got, set] = useState<{ key: string; files: Record<string, CdeFile | undefined> }>()
  const key = (run?.sides ?? []).map((s) => `${s.deliveryId}=${project.deliveries.find((d) => d.id === s.deliveryId)?.fileId ?? ''}`).join()
  useEffect(() => {
    let live = true
    void Promise.all(key.split(',').filter(Boolean).map(async (x) => { const [id, file] = x.split('='); return [id, (await keptFile(file || undefined)) ?? undefined] as const }))
      .then((l) => { if (live) set({ key, files: Object.fromEntries(l) }) })
    return () => { live = false }
  }, [key])
  return got?.key === key ? got.files : undefined
}

export function Progress({ job, onStop }: { job: Job; onStop: () => void }) {
  const c = useC(), r = useR(), pct = job.step === 'group' ? 100 : job.pct
  const says = job.state === 'waiting' ? c('Waiting for the other work to finish') : job.step === 'read' ? c('Reading {{name}}', { name: job.name ?? '' }) : job.step === 'cross' ? c('Crossing the models') : job.step === 'holes' ? c('Looking for the holes of what goes through') : job.step === 'affected' ? c('Seeing who is affected') : c('Grouping the clashes')
  return (
    <div data-testid="clash-progress">
      <div className="flex items-center gap-3">
        <p role="status" className="flex-1 min-w-0 text-[15px] [overflow-wrap:anywhere]">{says}</p>
        <Quiet className={big} onClick={onStop}>{r('Stop')}</Quiet>
      </div>
      <div className="mt-2 h-1 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-label={c('Look for clashes')} aria-valuetext={says} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-[var(--accent)] motion-safe:transition-[width]" style={{ width: `${Math.max(2, pct)}%` }} />
      </div>
    </div>
  )
}

/** What the number does not cover: without it, the number says more than was measured. */
function Limits({ run }: { run: ClashRun }) {
  const c = useC(), tr = useClashT(), sides = [...run.sides, ...run.notChecked.map((x) => x.side)], name = named(sides, tr), n = leftOut(run), all = verdictOf(run) === 'apart'
  const loud = [
    ...run.notChecked.map(({ side, why }) => c(why === 'no-file' ? 'The file of {{name}} is not in this browser.' : why === 'too-big' ? '{{name}} is too big for this computer.' : why === 'units' ? '{{name}} is not of its real size, so it was not measured: its unit of length is wrong.' : '{{name}} could not be read.', { name: name(side) })),
    ...(run.steel ?? []).map(({ d, n }) => c('The reinforcement of {{name}} was not measured ({{n}}): with it, the model does not fit in this computer. The concrete around it was.', { name: name(run.sides[d]), n: fmtInt(n) })),
    ...(all ? [] : run.apart ?? []).map(([a, b]) => c('{{list}} do not meet anywhere. That there are no clashes between them says nothing.', { list: listText(tr.lang, [name(run.sides[a]), name(run.sides[b])]) })),
  ]
  const why = { twice: 'The same element drawn in two models: {{n}}', covering: 'A finish on what it covers: {{n}}', mounted: 'Something mounted in a wall, slab or beam: {{n}}', embedded: 'Steel inside concrete: {{n}}' } as const
  /** Which ones, when they are of few kinds: a hundred panels are not a hundred bolts. */
  const kinds = Object.entries(run.noShapeOf ?? {}).sort((a, b) => b[1] - a[1]).map(([k]) => classText(tr.lang, k, 2)).filter((x) => x !== classText(tr.lang, 'IfcBuildingElementProxy', 2))
  const small = [run.cut && c('There are too many to list them all: the first {{n}} are grouped.', { n: fmtInt(run.clashes.length) }), run.noShape > 0 && `${c('Without a shape, not measured: {{n}}', { n: fmtInt(run.noShape) })}${kinds.length && kinds.length <= 3 && !kinds.some((k) => k.startsWith('Ifc')) ? ` (${listText(tr.lang, kinds)})` : ''}`].filter(Boolean)
  const least = c('Less than {{d}} is not counted.', { d: `${(run.tolerance * 100).toLocaleString(wsLocale(), { maximumFractionDigits: 1 })} cm` })
  return (
    <div data-testid="clash-limits" className="mb-4">
      {run.seats && <Suspense fallback={null}><ClashSeats run={run} name={name} lang={wsLocale()} /></Suspense>}
      {all && <p className="mt-1 mb-2 text-[15px]">{c('{{list}} do not meet anywhere. That there are no clashes between them says nothing.', { list: listText(tr.lang, run.sides.map(name)) })}</p>}
      {loud.length > 0 && <div className="mt-2 [&>div]:mb-3"><Banner tone="warn" title={c('Not everything was measured')}>{loud.map((x) => <span key={x} className="block">{x}</span>)}</Banner></div>}
      {n === 0 && small.map((x) => <p key={String(x)} className="text-[13px] text-[var(--text-dim)]">{x}</p>)}
      {n > 0 ? (
        <details className="group">
          <summary className={`list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] rounded-[6px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><ChevronRight aria-hidden size={14} className="shrink-0 motion-safe:transition-transform group-open:rotate-90" />{form(c('{{n}} normal crossing was left out/{{n}} normal crossings were left out', { n: fmtInt(n) }), n, tr.lang)}</summary>
          <ul className="pl-[20px] pb-1 text-[13px] text-[var(--text-dim)]">
            {(Object.keys(why) as Array<keyof typeof why>).map((k) => (run.byDesign?.[k] ? <li key={k} className="py-0.5">{c(why[k], { n: fmtInt(run.byDesign[k]!) })}</li> : null))}
            {small.map((x) => <li key={String(x)} className="py-0.5">{x}</li>)}
            <li className="py-0.5">{least}</li>
          </ul>
        </details>
      ) : <p className="text-[13px] text-[var(--text-dim)]">{least}</p>}
    </div>
  )
}

/** The discipline by what the run knew, also of a version that came later. */
export const naming = (run: ClashRun, now: readonly ClashSide[], tr: ClashT) => (s: ClashSide): string => { const all = [...run.sides, ...run.notChecked.map((x) => x.side), ...now], like = all.find((x) => x.stream === s.stream) ?? s, set = all.filter((x, i, l) => l.findIndex((y) => y.stream === x.stream) === i); return `${sideText({ sides: set }, set.indexOf(like), tr)} ${s.label}` }

export function StaleNotice({ list, name, onAgain }: { list: readonly Stale[]; name: (s: ClashSide) => string; onAgain: () => void }) {
  const c = useC(), say = (s: Stale): string => (s.why === 'newer' ? c('Done with {{a}}; now there is {{b}}', { a: name(s.was), b: s.now.label }) : s.why === 'added' ? c('Done before {{b}} arrived', { b: name(s.now) }) : s.why === 'placed' ? c('Done with {{b}} in another place', { b: name(s.now) }) : c('Done with {{a}}, which is no longer in the project', { a: name(s.was) }))
  return <Banner tone="info" title={say(list[0])} action={<Primary className={big} onClick={onAgain}>{c('Look again')}</Primary>}>{list.length > 1 && list.slice(1).map((s) => <span key={say(s)} className="block">{say(s)}</span>)}</Banner>
}

export default function ClashTab({ project, d, slot, wide }: { project: Project; d: Delivery; /** Where the 3D goes: the other column of the page. */ slot: HTMLElement | null; wide: boolean }) {
  const c = useC(), tr = useClashT(), r = useR(), tt = useTeamTx(), { run: whole, job, jobId, signs, placed } = useClashRun(project, d.id), issues = useIssues() ?? NONE
  // Its own crossings, as in its review: one between two other disciplines is theirs, and it is said how many there are.
  const mine = useMemo(() => (whole ? scopeRun(whole, null, d.id) : null), [whole, d.id]), run = mine ? mine.run : whole, elsewhere = mine?.others ?? 0, twins = mine?.twins ?? 0, unseen = !!mine?.unseen
  const now = useMemo(() => sidesOf(project, d.id).map(asSide(project)), [project, d.id])
  const files = useFiles(run, project), about = useMemo(() => (run ? issuesOf(run, issues) : new Map<string, Held>()), [run, issues])
  const [chosen, setChosen] = useState<string | null>(null), [at, setAt] = useState(0), [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [open3d, setOpen3d] = useState(false), [full, setFull] = useState(false), [making, setMaking] = useState<ClashCause[] | null>(null), [said, setSaid] = useState('')
  const [shown, setShown] = useState(PAGE), viewer = useRef<ClashViewerHandle>(null), opener = useRef<HTMLElement | null>(null), box = useRef<HTMLUListElement>(null), panel = useRef<HTMLDivElement>(null), next = useRef<string | null>(null)
  const texts = useMemo(() => new Map((run?.causes ?? []).map((x) => [x.id, causeText(x, run!, tr)])), [run, tr])

  const rows = useMemo(() => (run ? inTurn(run) : []), [run])
  const cause = run?.causes.find((x) => x.id === chosen)
  /** The deepest first: it is the one that explains the rest. */
  const order = useMemo(() => (cause ? [cause.show, ...cause.clashes.filter((i) => i !== cause.show)] : []), [cause])
  const clash = order[at] ?? null
  const size = files ? Math.max(0, ...Object.values(files).map((f) => f?.size ?? 0)) : 0, can3d = !!files && Object.values(files).some(Boolean)
  const auto = wide && can3d && size <= SELF_3D && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData

  // A new search is another list. On a big screen its first cause is there without asking.
  useEffect(() => { setPicked(new Set()); setShown(PAGE); setChosen(null); setAt(0) }, [run])
  useEffect(() => {
    if (!wide || chosen || !run?.causes.length || !files) return
    const t = setTimeout(() => { setChosen((x) => x ?? rows[0].id); if (auto) setOpen3d(true) }, 300)
    return () => clearTimeout(t)
  }, [wide, chosen, run, rows, files, auto])
  useEffect(() => { if (!next.current) return; const el = box.current?.querySelector<HTMLElement>(`[data-cause="${CSS.escape(next.current)}"]`); if (el) { next.current = null; el.focus(); el.click() } })

  const start = (): void => { setSaid(''); clashes.start(project, d.id) }
  const choose = (id: string): void => {
    opener.current = document.activeElement as HTMLElement | null
    if (id !== chosen) { setChosen(id); setAt(0) }
    if (!wide || auto) setOpen3d(true)
    setFull(true)
  }
  const close = useCallback(() => { setFull(false); opener.current?.focus() }, [])
  const step = (by: number): void => setAt((n) => Math.max(0, Math.min(order.length - 1, n + by)))
  /** Left and right go through the crossings of the cause, from the list or from the panel. */
  const sideways = (e: KeyboardEvent): void => {
    if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('input:not([type=checkbox]), select, textarea, [role="dialog"][aria-labelledby]')) return
    e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1)
  }
  const upDown = (e: KeyboardEvent): void => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const all = [...(box.current?.querySelectorAll<HTMLButtonElement>('button[data-cause]') ?? [])], i = all.indexOf(document.activeElement as HTMLButtonElement)
    if (i < 0) return
    e.preventDefault()
    const to = all[i + (e.key === 'ArrowDown' ? 1 : -1)]
    if (to) { to.focus(); to.scrollIntoView({ block: 'nearest' }); if (wide) to.click() } else if (e.key === 'ArrowDown' && rows[shown]) { next.current = rows[shown].id; setShown((n) => n + PAGE) }
  }

  // ── Before there is anything ────────────────────────────────────────────────
  if (job && job.state !== 'failed') return <Progress job={job} onStop={() => clashes.stop(jobId)} />
  const failed = job?.state === 'failed' && <Banner tone="warn" title={c('The clashes could not be looked for')} action={<Quiet className={big} onClick={start}>{r('Try again')}</Quiet>}>{c('Close other tabs and try again.')}</Banner>
  if (run === undefined) return <Skeleton rows={3} />
  const own = now.find((s) => s.deliveryId === d.id)!, rest = now.filter((s) => s !== own), nameNow = named(now, tr)
  if (!run) return (
    <div data-testid="clash-start">
      {failed}
      {rest.length ? <>
        <p className="text-[15px] [overflow-wrap:anywhere]">{c('{{a}} with {{list}}', { a: nameNow(own), list: listText(tr.lang, rest.map(nameNow)) })}</p>
        {!failed && <Primary className={`mt-3 ${big}`} onClick={start}>{c('Look for clashes')}</Primary>}
      </> : <>
        <p className="text-[15px] font-medium [overflow-wrap:anywhere]">{c('This project only has {{a}}', { a: nameNow(own) })}</p>
        <p className="mt-1 text-[13px] text-[var(--text-dim)]">{c('Drop the model of another discipline here to see where they clash.')}</p>
        {!failed && <Quiet className={`mt-3 ${big}`} onClick={start}>{c('Look for duplicates')}</Quiet>}
      </>}
    </div>
  )

  // ── What was found ──────────────────────────────────────────────────────────
  const verdict = unseen ? 'nothing-read' : verdictOf(run), one = run.sides.length === 1, measured = named(run.sides, tr), stale = staleOf(run, now, signs)
  // An element drawn twice in its own model is not a clash with anybody: it is said apart, here as on the page of the project.
  const copies = one ? 0 : copiesIn(run), between = run.total - copies, same = run.causes.filter((x) => x.kind === 'duplicates'), groups = run.causes.length - (copies ? same.length : 0)
  const title = verdict === 'found' ? !between && same[0] ? texts.get(same[0].id)!.title : [form(c('{{n}} clash/{{n}} clashes', { n: fmtInt(between) }), between, tr.lang), groups < between && form(c('{{n}} group/{{n}} groups', { n: fmtInt(groups) }), groups, tr.lang)].filter(Boolean).join(' · ')
    : unseen ? c('This model could not be measured: its clashes are not known') : verdict === 'nothing-read' ? c('Nothing could be measured') : verdict === 'apart' ? c('The models are not in the same place') : verdict === 'loose' ? c('No clashes found, but it is not known if the models are in their place') : one ? c('No duplicates found') : c('No clashes found')
  const lead = run.sides.find((s) => s.deliveryId === d.id) ?? run.sides[0], others = run.sides.filter((s) => s !== lead)
  const storeys = (x: ClashCause): string => { const at = placesOf(x, run); return at.length > 3 ? c('{{n}} storeys', { n: fmtInt(at.length) }) : at.join(', ') }
  /** What nobody has yet: a group can be half in an issue. Measured with a model in another place, it is not given to anybody. */
  const left = (x: ClashCause): ClashCause[] => { const { rest } = about.get(x.id)!; return rest.length && !placed ? [someOf(run, x, rest)] : [] }
  const chosenOnes = run.causes.filter((x) => picked.has(x.id)).flatMap(left)
  const link = (i: Issue, n: number, of: number): ReactNode => <button key={i.guid} type="button" data-issue-link={i.n} onClick={() => goToIssue(i.guid)} className={`inline-flex items-center min-h-[44px] sm:min-h-[28px] rounded-[6px] text-[13px] text-[var(--accent-text)] hover:underline ${ring}`}>{heldText(c, i, n, of)}{!isOpen(i) && ` · ${statusText(tt, i.status)}`}</button>
  // The main button of the page is to review them, one by one: this one is for who prefers the list.
  const held = cause && about.get(cause.id)
  const arrow = `w-11 h-11 sm:w-8 sm:h-8 shrink-0 grid place-items-center rounded-[6px] hover:bg-[var(--surface-2)] disabled:opacity-40 ${ring}`

  const beside = (
    <Stage testId="clash-3d" mounted={!!cause} full={full} wide={wide} onClose={close} idle={<span />}>
      {cause && (
        <div ref={panel} onKeyDown={sideways} className="flex-1 min-h-0 flex flex-col">
          <p className="lg:hidden pb-1 text-[15px] font-medium [overflow-wrap:anywhere]">{texts.get(cause.id)!.title}</p>
          <div className="flex items-center gap-1 pb-2">
            {order.length > 1 && <>
              <button type="button" className={`${arrow} -ml-2`} disabled={at === 0} onClick={() => step(-1)} aria-label={c('Previous crossing')}><ChevronLeft aria-hidden size={17} /></button>
              <span role="status" className="text-[13px] tabular-nums text-[var(--text-dim)] whitespace-nowrap">{c('{{n}} of {{of}}', { n: fmtInt(at + 1), of: fmtInt(order.length) })}</span>
              <button type="button" className={arrow} disabled={at === order.length - 1} onClick={() => step(1)} aria-label={c('Next crossing')}><ChevronRight aria-hidden size={17} /></button>
            </>}
            <span className="flex-1" />
            {held?.by.map((x) => link(x.issue, x.n, held.of))}
            {left(cause).map((x) => <Quiet key={x.id} className={big} onClick={() => setMaking([x])}>{x.clashes.length < cause.clashes.length ? c('Create issue with the rest ({{n}})', { n: fmtInt(x.clashes.length) }) : c('Create issue')}</Quiet>)}
          </div>
          {open3d && files ? <Suspense fallback={<div className="flex-1" aria-busy="true" />}><ClashViewer ref={viewer} run={run} files={files} clash={clash} className="flex-1" /></Suspense>
            : <div className="flex-1 grid place-items-center rounded-[8px] border border-[var(--border)] p-6 text-center">{can3d ? <Quiet className={big} onClick={() => setOpen3d(true)}>{r('See in 3D')}{size > SELF_3D && ` · ${fmtBytes(size, wsLocale())}`}</Quiet> : files ? <p className="text-[13px] text-[var(--text-dim)]">{r('The file of this version is not in this browser, so it cannot be seen in 3D.')}</p> : null}</div>}
        </div>
      )}
    </Stage>
  )

  return (
    <div data-testid="clash-tab" onKeyDown={sideways}>
      {failed}
      {stale.length > 0 && <StaleNotice list={stale} name={naming(run, now, tr)} onAgain={start} />}
      <div className="mb-1 flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5"><h2 className="text-[15px] font-semibold tracking-[-0.01em]">{title}</h2><HelpButton id="clashes" name={title} /></div>
          {run.sides.length > 0 && <p className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{unseen ? c('Measured: {{list}}', { list: listText(tr.lang, run.sides.map(measured)) }) : others.length ? c('{{a}} with {{list}}', { a: measured(lead), list: listText(tr.lang, others.map(measured)) }) : measured(lead)}</p>}
          {between > 0 && copies > 0 && same.map((x) => <p key={x.id} className="mt-0.5 text-[13px] text-[var(--text-dim)]">{texts.get(x.id)!.title}</p>)}
          {elsewhere > 0 && <p className="mt-0.5 text-[13px] text-[var(--text-dim)]">{form(c('{{n}} more clash between other disciplines/{{n}} more clashes between other disciplines', { n: fmtInt(elsewhere) }), elsewhere, tr.lang)}</p>}
          {twins > 0 && <p className="mt-0.5 text-[13px] text-[var(--text-dim)]">{form(c('{{n}} element drawn twice inside another model/{{n}} elements drawn twice inside another model', { n: fmtInt(twins) }), twins, tr.lang)}</p>}
        </div>
        {!stale.length && <Quiet className={`shrink-0 ${big}`} onClick={start}>{c('Look again')}</Quiet>}
      </div>
      <Limits run={run} />
      <p role="status" className="mb-2 text-[13px] text-[var(--text-dim)] empty:hidden">{said}</p>
      {run.causes.length > 0 && (
        <ul ref={box} aria-label={c('What to decide')} onKeyDown={upDown} className="border-t border-[var(--border)]">
          {rows.slice(0, shown).map((x) => {
            const t = texts.get(x.id)!, h = about.get(x.id)!, sel = chosen === x.id
            return (
              <li key={x.id} className={`flex items-start border-b border-[var(--border)] ${sel ? 'bg-[var(--chosen,var(--surface-2))]' : ''}`}>
                <span className="shrink-0 w-11 sm:w-9">
                  {left(x).length > 0 && <label className="w-11 h-11 sm:w-9 sm:h-10 grid place-items-center cursor-pointer"><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" aria-label={c('Choose: {{title}}', { title: t.title })} checked={picked.has(x.id)} onChange={(e) => { const on = e.target.checked; setPicked((s) => { const n = new Set(s); if (on) n.add(x.id); else n.delete(x.id); return n }) }} /></label>}
                </span>
                <div className="flex-1 min-w-0">
                  <button type="button" data-do="cause" data-cause={x.id} aria-pressed={sel} onClick={() => choose(x.id)} className={`block w-full min-h-[44px] py-2.5 pr-2 text-left rounded-[6px] ${ring} focus-visible:-outline-offset-2`}>
                    <span className="block text-[15px] font-medium [overflow-wrap:anywhere]">{t.title}</span>
                    {sel && t.why && <span className="block mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{t.why}</span>}
                    <span className="block mt-0.5 text-[13px] tabular-nums text-[var(--text-dim)] [overflow-wrap:anywhere] empty:hidden">{[x.clashes.length > 1 && form(c('{{n}} crossing/{{n}} crossings', { n: fmtInt(x.clashes.length) }), x.clashes.length, tr.lang), storeys(x)].filter(Boolean).join(' · ')}</span>
                  </button>
                  {h.by.length > 0 && <div className="-mt-1.5 pb-1 flex flex-wrap gap-x-4">{h.by.map((y) => link(y.issue, y.n, h.of))}</div>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {run.causes.length > shown && <button type="button" onClick={() => setShown((n) => n + PAGE * 5)} className={`min-h-[44px] sm:min-h-[34px] pr-3 text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{r('Show more ({{n}})', { n: fmtInt(run.causes.length - shown) })}</button>}
      {chosenOnes.length > 1 && (
        <div className="sticky bottom-[calc(72px+var(--dock,0px)+env(safe-area-inset-bottom))] md:bottom-[calc(12px+var(--dock,0px))] z-[5] mt-3 flex flex-wrap items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 shadow-lg">
          <span className="flex-1 text-[13px] tabular-nums">{c('{{n}} chosen', { n: fmtInt(chosenOnes.length) })}</span>
          <Quiet className={big} onClick={() => setPicked(new Set())}>{c('Choose none')}</Quiet>
          <Primary className={`${big} w-full md:w-auto`} onClick={() => setMaking(chosenOnes)}>{c('Create {{n}} issues', { n: fmtInt(chosenOnes.length) })}</Primary>
        </div>
      )}
      {slot && run.causes.length > 0 && createPortal(beside, slot)}
      {making && <CreateIssues run={run} causes={making} texts={new Map(making.map((x) => [x.id, causeText(x, run, tr)]))} sides={listText(tr.lang, run.sides.map(measured))} issues={issues} onScreen={making.length === 1 && clash !== null && making[0].clashes.includes(clash) ? clash : null}
        shoot={(n) => viewer.current?.shoot(n) ?? Promise.resolve(undefined)} onClose={() => setMaking(null)}
        onDone={(done) => {
          const ns = done.made.map((i) => i.n)
          setMaking(null); setPicked(new Set())
          setSaid(createdText(c, tr.lang, done))
          // The button that opened the dialog is gone: the focus goes to the issue it made.
          setTimeout(() => { if (document.activeElement === document.body && ns.length) (panel.current?.querySelector<HTMLElement>(`[data-issue-link="${ns[0]}"]`) ?? box.current?.querySelector<HTMLElement>(`[data-issue-link="${ns[0]}"]`))?.focus() }, 60)
        }} />}
    </div>
  )
}
