// ─── One heap, one card ──────────────────────────────────────────────────────
// While it goes in, one line with its bar. Then what came and where each thing
// is, once, with the two ways back: undo all of it, or put right what is not in
// its place.

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { usedOf } from '../../../../lib/workspace/heap/used'
import { MOST_THINGS } from '../../../../lib/workspace/heap/gather'
import type { Project } from '../../../../lib/workspace/projects/model'
import { page } from '../../page'
import { Dialog, fmtInt, Primary, Quiet } from '../../ui'
import { openWorkspace } from '../../sections/MyChecklist'
import { idsWrongText } from '../../sections/projects/ids-words'
import { useJ } from '../../sections/projects/strings'
import type { Line } from '../../sections/round/session'
import { useR } from '../../sections/round/strings'
import { troubleText } from '../../sections/round/words'
import { sitePath } from '../../sections/site/path'
import { shortDay } from '../../dates'
import { nameOf } from './kept'
import { closeHeap, stopHeap, tallyOf, undoHeap, type Heap } from './run'
import { useH } from './strings'
import { amiss, namesOf, restOf, wentTo, type Way } from './text'
import Use from './Use'

const Same = page(() => import('./Same')), PutRight = page(() => import('./PutRight')), Plans = page(() => import('./Plans'))
const TAP = '!h-[44px] sm:!h-[32px]'
const LINK = 'inline-flex items-center min-h-[44px] sm:min-h-[24px] text-left text-[13px] text-[var(--accent-text)] underline-offset-2 hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

/** By the press of here, or because the project, or a version of it, is checked with those rules. */
const inUse = (p: Project, h: Heap, r: Heap['rows'][number]): boolean => !!h.used?.includes(r.id) || (r.kind === 'rules' && ((p.check.kind === 'ids' && p.check.name === r.name) || p.deliveries.some((d) => d.rules === r.name)))

/** Dropped far down the page, what happens with it is seen. One that was here before moves nothing. */
function useSeen(heap: Heap): (el: HTMLElement | null) => void {
  const done = useRef(heap.state !== 'working' && !(heap.since && Date.now() - Date.parse(heap.since) < 10_000))
  if (heap.state === 'working' && heap.at === null && heap.rows.length === 0) done.current = false
  return (el) => { if (!el || done.current) return; done.current = true; if (el.getBoundingClientRect().top < 60) el.scrollIntoView?.({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }
}

export default function HeapCard({ project, heap }: { project: Project; heap: Heap }) {
  const seen = useSeen(heap)
  const w = useH(), { t, many } = w, j = useJ(), r = useR(), id = project.id
  const [open, setOpen] = useState<'undo' | 'right' | 'plans' | null>(null)
  const x = useMemo(() => tallyOf(heap), [heap]), { at } = heap
  const box = 'mb-5 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3'

  if (heap.state === 'working') return (
    <section ref={seen} data-testid="heap" className={`${box} scroll-mt-[72px]`}>
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[13.5px] font-medium">{!at ? t('Opening what came…') : at.step === 'look' ? t('Looking at what each thing is: {{n}} of {{of}}', { n: fmtInt(at.done), of: fmtInt(at.of) }) : t('Putting each thing in its place: {{n}} of {{of}}', { n: fmtInt(at.done), of: fmtInt(at.of) })}</p>
          <div role="progressbar" aria-label={t('Opening what came…')} aria-valuemin={0} aria-valuemax={at?.of || 1} aria-valuenow={at?.done ?? 0} className="mt-2 h-[4px] rounded-full bg-[var(--surface-2)] overflow-hidden"><div className="h-full bg-[var(--accent)]" style={{ width: `${at?.of ? (100 * at.done) / at.of : 0}%` }} /></div>
          <p className="mt-1.5 text-[12px] text-[var(--text-dim)]">{t('You can go on working. Do not close this page until it ends.')}</p>
        </div>
        <Quiet className={TAP} onClick={() => stopHeap(id)}>{t('Stop')}</Quiet>
      </div>
    </section>
  )
  if (heap.state === 'undoing') return <section data-testid="heap" role="status" className={`${box} text-[13.5px]`}>{t('Undoing it…')}{x.going > 0 && <span className="block text-[12.5px] text-[var(--text-dim)]">{t('A model that is being read now ends first, and it can take a while.')}</span>}</section>

  const shut = <Quiet className={TAP} onClick={() => closeHeap(id)}>{t('Close')}</Quiet>
  if (heap.state === 'undone') return <section data-testid="heap" role="status" className={`${box} flex flex-col sm:flex-row sm:items-center gap-3 text-[13.5px]`}><p className="flex-1 min-w-0 [overflow-wrap:anywhere]">{heap.stay?.length ? t('Undone. These stay, because somebody has used them since: {{names}}', { names: namesOf(w, heap.stay) }) : t('Undone: nothing of what came is here any more.')}</p>{shut}</section>

  const went = wentTo(w, x, heap.rows.filter((y) => (y.kind === 'rules' || y.kind === 'issues') && y.place === 'document' && inUse(project, heap, y)).length, heap.rows.filter((y) => y.kind === 'unknown' && y.place === 'document' && y.put?.fresh && !y.out).map((y) => y.name)), bad = amiss(w, x, (trouble) => troubleText(r, { trouble } as Line), (why) => idsWrongText(j, why)), rest = restOf(w, x, heap.rows.filter((y) => y.of).map((y) => y.name)), fresh = x.models + x.going + heap.rows.filter((y) => y.put?.fresh).length
  const go: Record<Exclude<Way, 'use'>, () => void> = { photos: () => openWorkspace(sitePath(id)), plans: () => setOpen('plans'), documents: () => openWorkspace(`projects/${id}?tab=documents`) }
  const from = [nameOf(heap.rows), heap.since && shortDay(heap.since)].filter(Boolean).join(' · ')
  return (
    <section data-testid="heap" aria-label={many('{{n}} thing came/{{n}} things came', x.came)} className={`${box} scroll-mt-[72px]`} ref={seen}>
      <div role="status">
        <p className="text-[15px] font-medium">{x.came || heap.more || heap.stuck ? x.came > 0 && many('{{n}} thing came/{{n}} things came', x.came) : t('There was nothing inside.')}</p>
        {from && <p data-testid="heap-from" className="text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{from}</p>}
        {heap.more && <p className="text-[13.5px]">{t('There are more than {{n}} files. Nothing was taken: bring them in smaller parts.', { n: fmtInt(MOST_THINGS) })}</p>}
        {heap.stuck && <p className="text-[13.5px] text-[var(--danger)]">{heap.undid ? t('Not all of it could be undone. Try again.') : t('It stopped half way: this browser did not let us go on. What came in stays, and it can be undone.')}</p>}
        <ul className="mt-1 text-[13.5px]">
          {went.map((l) => (
            <li key={l.id} data-testid={`heap-${l.id}`} className="flex flex-wrap items-center gap-x-3 sm:min-h-[26px]">
              <span className="min-w-0">{l.text}</span>
              {l.way === 'use' ? <Use project={project} heap={heap} link={LINK} /> : l.way && <button type="button" className={LINK} onClick={go[l.way]}>{l.way === 'plans' ? (x.pdf + x.drawings === 1 ? t('It is a plan: lay it') : t('Lay the ones that are plans')) : t('See')}</button>}
            </li>
          ))}
        </ul>
        <Suspense fallback={null}><Same projectId={id} ids={heap.rows.flatMap((r) => (r.put?.fresh && r.place === 'document' ? [r.put.id] : []))} /></Suspense>
        {bad.map((s) => <p key={s} data-testid="heap-amiss" className="mt-1 text-[13px] [overflow-wrap:anywhere]">{s}</p>)}
        {rest && <p data-testid="heap-rest" className="mt-1.5 text-[12.5px] text-[var(--text-dim)]">{rest}</p>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {fresh > 0 && <Quiet className={TAP} onClick={() => setOpen('undo')}>{t('Undo')}</Quiet>}
        {heap.rows.length > 0 && <Quiet className={TAP} onClick={() => setOpen('right')}>{t('Put right')}</Quiet>}
        {/* Closed, there would be nobody to tell how the models ended. */}
        {!x.going && shut}
      </div>
      {open === 'undo' && <Undo projectId={id} heap={heap} onClose={() => setOpen(null)} onUndo={() => { setOpen(null); void undoHeap(id) }} />}
      <Suspense fallback={null}>
        {open === 'right' && <PutRight projectId={id} heap={heap} onClose={() => setOpen(null)} />}
        {open === 'plans' && <Plans projectId={id} heap={heap} onClose={() => setOpen(null)} />}
      </Suspense>
    </section>
  )
}

/** What goes and what stays, said before it is done. */
function Undo({ projectId, heap, onClose, onUndo }: { projectId: string; heap: Heap; onClose: () => void; onUndo: () => void }) {
  const w = useH(), { t, many } = w, x = tallyOf(heap), versions = x.models + x.going, all = heap.rows.filter((r) => r.put?.fresh && r.line === undefined)
  // Asked before the numbers are said: what somebody has used stays. Null: it is not known, and then no number of it is given.
  const [used, setUsed] = useState<ReadonlySet<string> | null | undefined>(undefined)
  useEffect(() => { let on = true; void usedOf(projectId, heap.rows.flatMap((r) => (r.put?.fresh ? [r.put.id] : []))).catch(() => null).then((l) => { if (on) setUsed(l) }); return () => { on = false } }, [projectId, heap.rows])
  const stays = all.filter((r) => used?.has(r.put!.id) || heap.used?.includes(r.id)), fresh = all.filter((r) => !stays.includes(r)), photos = fresh.filter((r) => r.place === 'photo').length, papers = fresh.length - photos
  const what = [versions > 0 && many('{{n}} version, with its file and its review/{{n}} versions, with their files and their reviews', versions), photos > 0 && many('{{n}} photo/{{n}} photos', photos), papers > 0 && many('{{n}} document/{{n}} documents', papers)].filter(Boolean).join(' · ')
  return (
    <Dialog title={t('Undo all of it?')} onClose={onClose} footer={<><Quiet onClick={onClose}>{t('Cancel')}</Quiet><Primary onClick={onUndo}>{t('Take it away')}</Primary></>}>
      <div className="flex flex-col gap-2 text-[13.5px]">
        {used !== undefined && what && <p>{t('This goes away from this browser: {{what}}.', { what })}</p>}
        {stays.length > 0 && <p data-testid="heap-stays">{t('These stay, because somebody has used them: {{names}}', { names: namesOf(w, stays.map((r) => r.name)) })}</p>}
        <p>{t('What was here before stays, and also what somebody has used since. The files on your computer are not touched.')}</p>
        {versions > 0 && <p>{t('The elements that a version added to an issue that was already open stay in it.')}</p>}
        {x.going > 0 && <p>{t('A model that is being read now ends first, and it can take a while.')}</p>}
      </div>
    </Dialog>
  )
}
