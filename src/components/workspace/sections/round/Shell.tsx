// What La Ronda adds around every screen of the workspace: the place to drop a
// version (anywhere), the question about it, and the bar that says how it goes
// while the person does something else. Loaded only when the round is on.

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { bringAhead, page } from '../../page'
import { X } from 'lucide-react'
import { Quiet } from '../../ui'
import { useTx, wsLocale } from '../../i18n'
import { openWorkspace } from '../MyChecklist'
import BackDialog from './BackDialog'
import OtherDialog from './OtherDialog'
import IntakeDialog from './IntakeDialog'
import PlanDialog from './PlanDialog'
import { resumeSearch, searchArrived } from './clash/alone'
import { onLineDone, session, useLines, type Line } from './session'
import { watchCuts } from './cut'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { filesFrom, filesOf, hasFiles } from './drop'
import { grab } from './grab'
import { bring } from '../../attach/heap/bring'
import { bringLoose, useLoose } from '../../attach/heap/loose'
import { isOfHeap } from '../../attach/heap/state'
import { readSharedFiles } from '../../../../lib/addmedia/share-target'
import { takeHeld } from './early'
import { atWork, roundPath } from './view'
import { reviewFromPath } from './review/place'
import { streamOf } from '../../../../lib/workspace/projects/model'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import { startSharing } from '../../../../lib/workspace/share/live'
import { startTogether } from '../../../../lib/workspace/live/together'
import { startTelling } from '../../../../lib/workspace/live/tell'
import Faces from '../../together/Faces'
import { mayText } from '../../together/may'
import { useG } from '../../together/strings'
import PassDock from '../../together/PassDock'
import TakenAway from '../../together/TakenAway'
import { useViewerSet, type ViewerSet } from './viewer-set'
import { stepText, troubleText } from './words'
import AnswerHost from './send/AnswerHost'
import Lacks from '../projects/full-copy/Lacks'
import { useHost } from '../projects/full-copy/what-lacks'
import { onStrays, siteFiles } from '../site/intake'
import { arrivedFor } from '../../../../lib/workspace/ask/watch'
import { CompareHost } from '../../../compare/any/CompareHost'
import Working from '../../signs/Working'
import DropSign, { goesIn, overOf, type Over } from './DropSign'
import { many, useR } from './strings'

/** No dragover for this long: the files left the window, or were dropped. */
const SetDialog = page(() => import('../site/SetDialog')), Stray = page(() => import('../site/Stray')), Loose = page(() => import('../../attach/heap/LooseCard'), !isSiteOn())
const GONE_MS = 700

/** The project whose page, or whose photos, are on screen: what is dropped there is for it, also on the margin of the page. */
const projectOpen = (pathname = location.pathname): string | undefined => { const id = /\/workspace\/projects\/([^/]+)(?:\/site)?\/?$/.exec(pathname)?.[1]; return loadProjects().find((p) => p.id === id && !p.example && !p.archived)?.id }

/**
 * Files over the page. A zone that takes them itself (Files, a project, a scene)
 * says so with preventDefault and keeps them; the rest of the page is ours, so
 * the browser never opens a raw IFC in another tab.
 */
function useDropAnywhere(give: ViewerSet['drop'], onStray: (files: File[]) => void): Over | null {
  const [over, setOver] = useState<Over | null>(null)
  const take = useCallback<ViewerSet['drop']>((files, into) => {
    const its = into ? [] : siteFiles(files), rest = files.filter((f) => !its.includes(f))
    if (its.length) onStray(its)
    if (rest.length || !its.length) give(rest, into)
  }, [give, onStray])
  useEffect(() => {
    let last: ReturnType<typeof setTimeout> | undefined
    const end = (): void => { clearTimeout(last); setOver(null) }
    const left = (e: DragEvent): void => { if (hasFiles(e.dataTransfer)) goesIn(e.clientX, e.clientY); end() }
    const drag = (e: DragEvent): void => {
      if (!hasFiles(e.dataTransfer)) return
      clearTimeout(last); last = setTimeout(end, GONE_MS)
      if (e.defaultPrevented) { setOver(null); return }
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
      const now = overOf(e.dataTransfer); setOver((o) => (o?.kind === now.kind && o.n === now.n ? o : now))
    }
    const drop = (e: DragEvent): void => {
      end()
      if (!hasFiles(e.dataTransfer) || e.defaultPrevented) return
      e.preventDefault()
      const into = projectOpen()
      // Of a project, also what is mixed.
      if (into && isSiteOn()) { bring(grab(e.dataTransfer!), into, (files) => take(files, into)); return }
      if (into) void filesFrom(e.dataTransfer!, false).then((files) => take(files, into)); else bringLoose(grab(e.dataTransfer!), (files) => take(files))
    }
    // Leaving the window; between two elements of the page there is always another one.
    const leave = (e: DragEvent): void => { if (!e.relatedTarget) end() }
    // A zone may keep its drop to itself: the sign goes away in any case.
    takeHeld((files, at) => take(files, projectOpen(at)), filesOf, (got, at) => { const into = isSiteOn() ? projectOpen(at) : undefined; if (into) bring(got, into, (files) => take(files, into)); else bringLoose(got, (files) => take(files, projectOpen(at))); return true })
    // Shared from another app of the phone.
    void readSharedFiles().then((files) => { if (files.length) take(files) })
    addEventListener('drop', left, true)
    addEventListener('dragenter', drag); addEventListener('dragover', drag); addEventListener('drop', drop); addEventListener('dragleave', leave)
    return () => {
      clearTimeout(last); removeEventListener('drop', left, true)
      removeEventListener('dragenter', drag); removeEventListener('dragover', drag); removeEventListener('drop', drop); removeEventListener('dragleave', leave)
    }
  }, [take])
  return over
}

function Row({ l }: { l: Line }) {
  // The first file of all leads to the building: the list of what its data lacks is not what it was dropped for.
  const first = !!l.result && loadProjects().find((p) => p.id === l.result!.projectId)?.deliveries.length === 1
  const tx = useTx(), r = useR()
  const ended = l.state === 'done' || l.state === 'failed', says = l.state === 'done' ? (l.result?.kept === false ? r('Ready, but there was no space to keep its file. Make some space and drop the same file again.') : l.result?.filled ? r('The version is whole again.') : r('The version is ready.')) : l.state === 'failed' ? troubleText(r, l) : stepText(r, l)
  const pct = l.state === 'working' ? Math.round(l.pct) : 0
  return (
    <li className="py-2.5" data-state={l.state}>
      <div className={`flex items-center gap-x-3 ${l.result ? 'flex-wrap sm:flex-nowrap' : ''}`}>
        <div className={`flex-1 min-w-0 ${l.result ? 'basis-full sm:basis-0' : ''}`}>
          <p className="flex items-start gap-2 text-[13px] font-medium [overflow-wrap:anywhere]" title={l.name}>{l.state === 'working' && <Working of="delivery" part={pct ? pct / 100 : null} />}<span className="min-w-0">{l.where || l.name}</span></p>
          <p className={`text-[13px] ${l.state === 'failed' && l.trouble !== 'twin' ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{says}</p>
        </div>
        {l.result && <Quiet className="shrink-0 !h-[44px] sm:!h-[32px]" onClick={() => { const { projectId, deliveryId } = l.result!; session.close(l.id); openWorkspace(first ? `projects/${projectId}` : roundPath(projectId, deliveryId)) }}>{first ? r('See the project') : r('See the version')}</Quiet>}
        {ended
          ? <button type="button" onClick={() => session.close(l.id)} aria-label={`${tx('Close')}: ${l.name}`} className="shrink-0 w-11 h-11 sm:w-8 sm:h-8 -mr-2 grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><X aria-hidden size={15} /></button>
          : <Quiet className="shrink-0 !h-[44px] sm:!h-[32px]" aria-label={`${r('Stop')}: ${l.name}`} onClick={() => session.close(l.id)}>{r('Stop')}</Quiet>}
      </div>
      {l.state === 'working' && (
        <div className="mt-2 h-1 rounded-full bg-[var(--surface-2)] overflow-hidden" role="progressbar" aria-label={l.where || l.name} aria-valuetext={says} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-[var(--accent)] motion-safe:transition-[width]" style={{ width: `${Math.max(2, pct)}%` }} />
        </div>
      )}
    </li>
  )
}

/**
 * While somebody decides, or writes what is sent, it is one line: three of them with their
 * buttons cover the decision on a small screen or with big letters. What went wrong is not made small.
 */
export const inOneLine = (l: readonly Line[], path = location.pathname): boolean => l.length > 0 && atWork(path, null) && l.every((x) => x.state !== 'failed' && x.state !== 'asking' && x.result?.kept !== false)
function OneLine({ list, onOpen }: { list: readonly Line[]; onOpen: () => void }) {
  const tx = useTx(), r = useR(), left = list.filter((l) => l.state !== 'done'), doing = left.find((l) => l.state === 'working') ?? left[0]
  return (
    <div data-testid="round-dock-line" className="flex items-center gap-2 min-h-[44px] sm:min-h-[40px]">
      {doing?.state === 'working' && <Working of="delivery" part={doing.pct ? doing.pct / 100 : null} />}
      <p className="flex-1 min-w-0 truncate text-[13px]">{doing ? `${doing.where || doing.name}: ${stepText(r, doing)}` : many(r('{{n}} version is ready/{{n}} versions are ready'), list.length, wsLocale())}</p>
      <Quiet className="shrink-0 !h-[44px] sm:!h-[30px] !border-0" onClick={onOpen}>{r('Show')}</Quiet>
      {!doing && <button type="button" onClick={() => list.forEach((l) => session.close(l.id))} aria-label={tx('Close')} className="shrink-0 w-11 h-11 sm:w-8 sm:h-8 -mr-2 grid place-items-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><X aria-hidden size={15} /></button>}
    </div>
  )
}

/** How much room it takes: names can be long, and it covers the end of the page. */
function useTall(on: boolean): [(e: HTMLElement | null) => void, number] {
  const [tall, setTall] = useState(66), seen = useRef<ResizeObserver | null>(null)
  const ref = useCallback((e: HTMLElement | null): void => {
    seen.current?.disconnect(); seen.current = null
    if (!e || typeof ResizeObserver === 'undefined') return
    seen.current = new ResizeObserver(() => setTall(e.offsetHeight)); seen.current.observe(e)
  }, [])
  // For the keyboard: what it reaches stays over the bar (the shell adds it to the margins of the focus). And for what sticks to the end of the screen, that stands over it.
  useEffect(() => { document.documentElement.style.setProperty('--dock', `${on ? tall + 12 : 0}px`); return () => { document.documentElement.style.removeProperty('--dock') } }, [on, tall])
  return [ref, tall]
}

const projectHere = (): string | undefined => /\/workspace\/projects\/([^/]+)/.exec(location.pathname)?.[1]

/** On screen there is the review of another version of the same discipline. */
function saidInReview(x: NonNullable<Line['result']>): boolean {
  const at = reviewFromPath(location.pathname), list = at?.projectId === x.projectId ? loadProjects().find((p) => p.id === x.projectId)?.deliveries : undefined
  const a = list?.find((d) => d.id === at!.deliveryId), b = list?.find((d) => d.id === x.deliveryId)
  return !!a && !!b && a !== b && streamOf(a) === streamOf(b)
}

export default function RoundShell() {
  useHost()
  const account = usePaidLive()
  useEffect(() => { if (!account) return; const a = startTogether(), b = startSharing(), c = startTelling(); return () => { a(); b(); c() } }, [account])
  const g = useG(), r = useR(), lines = useLines(), set = useViewerSet(lines), [stray, setStray] = useState<File[]>([]), over = useDropAnywhere(set.drop, setStray), loose = useLoose(), asks = stray.length + (loose ? 1 : 0), ended = useRef(set)
  useEffect(() => onStrays(setStray), [])
  ended.current = set
  const asking = lines.find((l) => l.state === 'asking')
  const plan = asking?.batch !== undefined && !asking.opened ? session.plan() : null
  // What is being asked is in its dialog, with the files of the same drop that could not be read.
  const bar = lines.filter((l) => (plan ? l.batch !== plan.batch || (l.state !== 'asking' && l.state !== 'failed') : l !== asking))
  const [dock, tall] = useTall(bar.length + asks > 0), [opened, setOpened] = useState(''), small = !asks && inOneLine(bar) && opened !== location.pathname
  // A file that was here already leaves nothing half done.
  const busy = lines.some((l) => l.state === 'working' || l.state === 'waiting' || l.state === 'opening' || (l.state === 'asking' && l.opened?.proposal?.kind !== 'twin'))
  // Where the person was when they said yes: the round opens by itself only if they are still there.
  const stayed = useRef(new Map<number, string>()), now = useRef(lines), arrived = useRef<Array<NonNullable<Line['result']>>>([])
  now.current = lines
  const note = (id: number): void => { stayed.current.set(id, location.pathname) }

  useEffect(() => { for (const l of lines) if (l.state === 'working' && !stayed.current.has(l.id)) note(l.id) }, [lines])
  // The pages of the round and of the site, while there is network.
  useEffect(() => bringAhead(), [])
  useEffect(() => { void resumeSearch(); void watchCuts(session, (x) => { session.lost(x.lost); if (x.saved.length) searchArrived(x.saved) }) }, [])
  useEffect(() => onLineDone((l, idle) => {
    const from = stayed.current.get(l.id)
    stayed.current.delete(l.id)
    if (l.result && !l.make) arrived.current.push(l.result)
    if (l.result) arrivedFor(l.name, l.result.projectId, l.result.deliveryId)
    if (l.result) ended.current.came(l.name, l.result)
    // The clashes are looked for once it is written where each model goes.
    const whole = idle ? ended.current.settle() : null, all = idle ? arrived.current.splice(0) : []
    if (whole) void whole.then(() => searchArrived(all)); else if (idle) searchArrived(all)
    // The review of the version before says it by itself, and there it covers nothing.
    if (l.result && l.result.kept !== false && saidInReview(l.result)) session.close(l.id)
    // Never over something open, and not while another file still needs an answer.
    if (!idle || !l.result || from !== location.pathname || document.querySelector('[role="dialog"]') || atWork() || isOfHeap(l.id)) return
    // Three disciplines dropped together: the round that opens lists the others.
    for (const x of now.current) if (x.state === 'done' && x.result?.projectId === l.result.projectId && x.result.kept !== false) session.close(x.id)
    // What could not be kept stays said, over the round too.
    if (l.result.kept !== false) session.close(l.id)
    // A set of the viewer is seen as a set: the page of its project, with all of them together.
    openWorkspace(whole ? `projects/${l.result.projectId}` : roundPath(l.result.projectId, l.result.deliveryId))
  }), [])

  useEffect(() => {
    if (!busy) return
    const ask = (e: BeforeUnloadEvent): void => { e.preventDefault(); e.returnValue = '' }
    addEventListener('beforeunload', ask)
    return () => removeEventListener('beforeunload', ask)
  }, [busy])

  const doing = lines.find((l) => l.state === 'working')
  const said = asking || !doing ? lines.filter((l) => l.state === 'done' || l.state === 'failed').map((l) => `${l.name}: ${l.state === 'done' ? r('The version is ready.') : troubleText(r, l)}`).pop() ?? '' : `${doing.where ?? doing.name}: ${stepText(r, doing)}`
  return (
    <>
      <Lacks />
      {over && <DropSign over={over} no={mayText(g, projectOpen() ?? '')} />}
      {set.asked && !asking && <Suspense fallback={null}><SetDialog asked={set.asked} onFiles={set.more} onGo={set.go} onClose={set.close} /></Suspense>}
      {/* The name comes with the question: one at a time. */}
      {plan && <PlanDialog key={`plan${plan.batch}`} plan={plan} lines={lines.filter((l) => l.batch === plan.batch)} onAnswer={(g) => { for (const id of g?.keys() ?? []) note(id); session.agree(g) }} />}
      {asking?.back && !plan && <BackDialog key={`${asking.id} back`} line={{ ...asking, back: asking.back }} onAnswer={(a) => { if (a) note(asking.id); session.answerBack(asking.id, a) }} />}
      {asking?.other && !plan && <OtherDialog key={`${asking.id} other`} line={{ ...asking, other: asking.other }} onAnswer={(a) => { if (a) note(asking.id); session.answerBack(asking.id, a) }} />}
      {asking && !asking.back && !asking.other && !plan && <IntakeDialog key={asking.id} line={asking} here={projectHere()} onAnswer={(a) => { if (a) note(asking.id); session.answer(asking.id, a) }} />}
      <p className="sr-only" role="status" aria-live="polite">{said}</p>
      {bar.length + asks > 0 && (
        <>
          {/* Room at the end of the page for the bar. On a phone it stands over the buttons of the review (--bar), and never on them. */}
          <div aria-hidden style={{ height: tall + 28 }} />
          <section aria-label={r('Versions being prepared')} data-testid="round-dock" ref={dock}
            className="fixed z-20 inset-x-3 bottom-[calc(68px+var(--bar,0px)+env(safe-area-inset-bottom))] md:bottom-4 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[560px] rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-4 shadow-xl">
            {loose && <Suspense fallback={null}><Loose key={loose.is} waits={loose} /></Suspense>}
            {stray.length > 0 && <Suspense fallback={null}><Stray files={stray} onEnd={() => setStray([])} /></Suspense>}
            {small ? <OneLine list={bar} onOpen={() => setOpened(location.pathname)} /> : <ul className="max-h-[40dvh] [@media(max-height:520px)]:max-h-[22dvh] -mr-2 pr-2 overflow-y-auto overscroll-contain divide-y divide-[var(--border)]">{bar.map((l) => <Row key={l.id} l={l} />)}</ul>}
          </section>
        </>
      )}
      <AnswerHost />
      <PassDock />
      <TakenAway />
      <Faces projectOpen={projectOpen} filesOf={filesOf} />
      <CompareHost />
    </>
  )
}
