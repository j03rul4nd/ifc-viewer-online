// A paper open to be read, on the whole height and without leaving the list:
// the arrows go to the next one and to the one before.

import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Info, Minus, MoveHorizontal, Plus, RotateCw, Search } from 'lucide-react'
import { looksHere } from '../attach/look-here'
import type { Proof } from '../../../lib/evidence/types'
import { shapeOf } from '../../../lib/workspace/papers/face'
import type { Found } from '../../../lib/workspace/papers/note'
import type { Tint } from '../../../lib/workspace/papers/order'
import type { Project } from '../../../lib/workspace/projects/model'
import { grows } from '../kit/grow'
import { page } from '../page'
import { usePicture } from '../sections/site/Thumb'
import { fmtInt, Quiet, Skeleton } from '../ui'
import type { Acts } from './acts'
import Face, { whyText } from './Face'
import type { Hits } from './find'
import type { Model, Paper } from './model'
import Name from './Name'
import type { PdfMark, PdfTools } from './PdfView'
import Side from './Side'
import { useY } from './strings'

const PdfView = page(() => import('./PdfView')), SheetView = page(() => import('./SheetView')), WordsView = page(() => import('./WordsView')), LookAt = page(() => import('../attach/Look'))
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', tool = `grid h-[44px] w-[44px] sm:h-[34px] sm:w-[34px] shrink-0 place-items-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--point)] disabled:opacity-40 ${ring}`

function Seen({ p, name, turn, zoom }: { p: Proof; name: string; turn: number; zoom: number }) { const url = usePicture(p.id, 'original'); return url ? <div className="grid h-full place-items-center overflow-auto p-2 sm:p-6" data-testid="picture-view"><img {...grows(`paper|${p.id}`)} src={url} alt={name} className="pp-sheet max-h-[calc(100dvh-104px)] max-w-full object-contain" style={{ transform: `rotate(${turn}deg) scale(${zoom || 1})` }} /></div> : <div className="p-6"><Skeleton rows={6} /></div> }

interface Props { project: Project; m: Model; list: readonly Paper[]; x: Paper; acts: Acts; onOpen: (id: string) => void; onClose: () => void; onName: (id: string, typed: string, was: string) => void; onAttach: (p: Proof) => void; onNewLabel: (ids: string[], name: string, tint: Tint) => void; /** What it was found by. */ find?: string; /** Star, pin, passing on and the rest. */ tools: (x: Paper) => React.ReactNode; children?: React.ReactNode }
export default function Reader({ project, m, list, x, acts, onOpen, onClose, onName, onAttach, onNewLabel, find: wanted = '', tools: more, children }: Props) {
  const y = useY(), { p, i, k } = x, shape = shapeOf(p.name), at = list.findIndex((q) => q.p.id === p.id), box = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null), rail = useRef<HTMLUListElement>(null)
  const [typed, setTyped] = useState(wanted), [find, setFind] = useState(wanted), [hit, setHit] = useState(0), [hits, setHits] = useState<Hits>({ n: 0 }), [tools, setTools] = useState<PdfTools>({ zoom: 0, turn: 0 }), [scale, setScale] = useState(1), [where, setWhere] = useState<[number, number]>([1, 1]), [mark, setMark] = useState<PdfMark | null>(null), [side, setSide] = useState(() => innerWidth >= 1024), [finding, setFinding] = useState(false)
  useEffect(() => { setTools((t) => ({ zoom: t.zoom && shape === 'pdf' ? t.zoom : 0, turn: 0 })); setMark(null); setHits({ n: 0 }); setHit(0); setWhere([1, 1]) }, [p.id, shape])
  // Found by what it says, it opens there; the next one of the list, where that one says it.
  useEffect(() => { if (wanted) setTyped(wanted) }, [p.id, wanted])
  // While one types nothing is looked for: with three hundred pages it would be a search for each letter.
  useEffect(() => { const t = setTimeout(() => { setFind(typed); setHit(0) }, 220); return () => clearTimeout(t) }, [typed])
  const step = useCallback((by: number): void => { const n = list[at + by]; if (n) onOpen(n.p.id) }, [list, at, onOpen]), next = (by: number): void => { if (hits.n) setHit((h) => (h + by + hits.n) % hits.n) }
  const zoom = (by: number): void => setTools((t) => ({ ...t, zoom: Math.max(0.25, Math.min(6, (t.zoom || (shape === 'picture' ? 1 : scale)) * by)) }))
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined)
  keys.current = (e) => {
    const t = e.target as HTMLElement, over = [...document.querySelectorAll('[role="dialog"]')].some((d) => d !== box.current && !d.contains(box.current)); if (over) return
    const writing = !!t.closest('input, textarea, select, [contenteditable="true"]')
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && canFind) { e.preventDefault(); setFinding(true); requestAnimationFrame(() => { field.current?.focus(); field.current?.select() }); return }
    if (e.key === 'Escape' && !e.defaultPrevented) { if (writing && t === field.current && typed) { setTyped(''); return } e.preventDefault(); onClose(); return }
    if (e.key === 'Tab') { const f = [...box.current!.querySelectorAll<HTMLElement>('button, input, select, textarea, summary, [href], [tabindex="0"]')].filter((q) => !q.hasAttribute('disabled') && q.offsetParent); if (!f.length) return; const on = document.activeElement; if (!box.current!.contains(on)) { e.preventDefault(); f[0].focus() } else if (e.shiftKey && on === f[0]) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && on === f[f.length - 1]) { e.preventDefault(); f[0].focus() } return }
    if (writing || e.altKey || e.ctrlKey || e.metaKey) return
    // What is wider than its place is moved with the arrows, and then they are not for the next one.
    const own = t.closest<HTMLElement>('[data-own-keys]'), broad = !!own && own.scrollWidth > own.clientWidth + 4
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !broad) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1) }
    else if (shape === 'pdf' && (e.key === '+' || e.key === '=')) zoom(1.25); else if (shape === 'pdf' && e.key === '-') zoom(0.8); else if (e.key === '0') setTools((q) => ({ ...q, zoom: 0 }))
  }
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null, was = document.body.style.overflow, on = (e: KeyboardEvent): void => keys.current(e); document.body.style.overflow = 'hidden'; box.current?.focus({ preventScroll: true }); addEventListener('keydown', on)
    return () => { removeEventListener('keydown', on); document.body.style.overflow = was; if (back?.isConnected) back.focus({ preventScroll: true }) }
  }, [])
  useLayoutEffect(() => { rail.current?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' }) }, [p.id])
  const from = useCallback((f: Found<unknown>): void => { setMark((o) => ({ page: f.page, box: f.box, n: (o?.n ?? 0) + 1 })); setTools((t) => ({ ...t, turn: 0 })); if (innerWidth < 1024) setSide(false) }, [])
  const onPage = useCallback((n: number, of: number): void => setWhere((w) => (w[0] === n && w[1] === of ? w : [n, of])), []), canFind = ['pdf', 'table', 'text', 'word'].includes(shape) && !(k?.face.why && k.face.why !== 'slow'), film = looksHere(p) && shape === 'other'
  const view = { id: p.id, name: p.name, find, at: hit, onHits: setHits }
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={i.name} tabIndex={-1} data-testid="reader" className="fixed inset-0 !m-0 z-40 flex flex-col bg-[var(--bg)] text-[var(--text)] focus-visible:outline-none">
      <header className="flex shrink-0 items-center gap-1 border-b border-[var(--hair)] px-1 sm:px-3 min-h-[56px]">
        <button type="button" onClick={onClose} aria-label={y('Back to the papers')} title={y('Back to the papers')} className={tool}><ArrowLeft aria-hidden size={18} /></button>
        <span className="hidden sm:flex">{([[-1, ChevronLeft, y('The paper before'), at <= 0], [1, ChevronRight, y('The next paper'), at < 0 || at >= list.length - 1]] as const).map(([by, I, name, off]) => <button key={by} type="button" aria-label={name} title={name} disabled={off} onClick={() => step(by)} className={`${tool} sm:!w-[28px]`}><I aria-hidden size={17} /></button>)}</span>
        <div className="min-w-0 flex-1 text-[13px]"><Name name={i.name} onName={(t, was) => onName(p.id, t, was)} className="!text-[15px] font-semibold" />
          <p className="truncate text-[12px] text-[var(--text-dim)]">{[y('{{n}} of {{of}}', { n: fmtInt(at + 1), of: fmtInt(list.length) }), where[1] > 1 && y('Page {{n}} of {{of}}', { n: fmtInt(where[0]), of: fmtInt(where[1]) })].filter(Boolean).join(' · ')}</p></div>
        {canFind && <div className={`flex items-center gap-0.5 max-sm:absolute max-sm:inset-x-1 max-sm:top-1 max-sm:z-[3] max-sm:rounded-[8px] max-sm:bg-[var(--surface)] ${finding ? '' : 'max-sm:hidden'}`}>
          <input ref={field} value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); next(e.shiftKey ? -1 : 1) } }} aria-label={y('Look for a word in it')} placeholder={y('Look for a word in it')} className="h-[44px] sm:h-[34px] min-w-0 flex-1 sm:w-[200px] rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[13px] placeholder:text-[var(--hint)] focus:outline focus:outline-2 focus:-outline-offset-1 focus:outline-[var(--focus-ring)]" />
          <span role="status" data-testid="find-said" className="min-w-[64px] px-1 text-center text-[12px] text-[var(--text-dim)] tabular-nums">{!find.trim() ? '' : hits.n ? y('{{n}} of {{of}}', { n: fmtInt(hit + 1), of: `${fmtInt(hits.n)}${hits.busy ? '…' : ''}` }) : hits.busy ? y('Looking…') : y('It is not there')}</span>
          <button type="button" disabled={!hits.n} aria-label={y('The one before')} onClick={() => next(-1)} className={tool}><ChevronUp aria-hidden size={16} /></button><button type="button" disabled={!hits.n} aria-label={y('The next one')} onClick={() => next(1)} className={tool}><ChevronDown aria-hidden size={16} /></button>
          <button type="button" onClick={() => { setFinding(false); setTyped('') }} className={`sm:hidden h-[44px] px-2 text-[13px] ${ring}`}>{y('Close')}</button></div>}
        {canFind && <button type="button" aria-label={y('Look for a word in it')} onClick={() => { setFinding(true); requestAnimationFrame(() => field.current?.focus()) }} className={`${tool} sm:hidden`}><Search aria-hidden size={17} /></button>}
        <div className="hidden sm:flex items-center">{(shape === 'pdf' || shape === 'picture') && <><button type="button" aria-label={y('Smaller')} title={y('Smaller')} onClick={() => zoom(0.8)} className={tool}><Minus aria-hidden size={16} /></button><span className="w-[44px] text-center text-[12px] tabular-nums text-[var(--text-dim)]">{Math.round((tools.zoom || (shape === 'pdf' ? scale : 1)) * 100)} %</span><button type="button" aria-label={y('Larger')} title={y('Larger')} onClick={() => zoom(1.25)} className={tool}><Plus aria-hidden size={16} /></button>
          <button type="button" aria-label={y('As wide as the page')} title={y('As wide as the page')} aria-pressed={!tools.zoom} onClick={() => setTools((t) => ({ ...t, zoom: 0 }))} className={tool}><MoveHorizontal aria-hidden size={16} /></button><button type="button" aria-label={y('Turn it')} title={y('Turn it')} onClick={() => setTools((t) => ({ ...t, turn: (t.turn + 90) % 360 }))} className={tool}><RotateCw aria-hidden size={15} /></button></>}</div>
        {more(x)}
        <button type="button" aria-label={y('What is known of it')} title={y('What is known of it')} aria-pressed={side} onClick={() => setSide(!side)} className={`${tool} ${side ? 'bg-[var(--chosen)]' : ''}`}><Info aria-hidden size={17} /></button>
      </header>
      <div className="relative flex min-h-0 flex-1">
        <ul ref={rail} aria-label={y('The other papers')} data-testid="reader-list" className="m-0 hidden w-[232px] shrink-0 list-none space-y-0.5 overflow-y-auto border-r border-[var(--hair)] p-2 lg:block">{list.map((q) => (
          <li key={q.p.id} className="[content-visibility:auto] [contain-intrinsic-size:auto_52px]"><button type="button" aria-current={q.p.id === p.id ? 'true' : undefined} onClick={() => onOpen(q.p.id)} className={`flex w-full items-center gap-2 rounded-[8px] p-1.5 text-left text-[13px] ${q.p.id === p.id ? 'bg-[var(--chosen)]' : 'hover:bg-[var(--point)]'} ${ring}`}><span aria-hidden className="h-[44px] w-[34px] shrink-0 overflow-hidden rounded-[6px] shadow-[0_0_0_1px_var(--hair)]"><Face small p={{ id: q.p.id, name: q.p.name }} k={q.k} /></span><span className="min-w-0"><span className="line-clamp-2 leading-[16px] [overflow-wrap:anywhere]">{q.i.name}</span></span></button></li>))}</ul>
        <main className="relative min-w-0 flex-1">
          <Suspense fallback={<div className="p-6"><Skeleton rows={8} /></div>}>
            {shape === 'pdf' ? <PdfView key={p.id} {...view} p={p} tools={tools} mark={mark} onPage={onPage} onScale={setScale} /> : shape === 'table' ? <SheetView key={p.id} {...view} /> : shape === 'text' || shape === 'word' ? <WordsView key={p.id} {...view} p={p} /> : (shape === 'picture' && !k?.face.why) || shape === 'svg' ? <Seen key={p.id} p={p} name={i.name} turn={tools.turn} zoom={tools.zoom} />
              : film ? <LookAt key={p.id} projectId={project.id} p={p} all={[...m.papers, ...m.proofs]} onClose={onClose} /> : <div className="grid h-full place-items-center p-6"><div className="grid max-w-[360px] justify-items-center gap-3 text-center text-[13px]"><span className="block h-[190px] w-[158px] overflow-hidden rounded-[8px] shadow-[0_0_0_1px_var(--hair)]"><Face p={p} k={k} /></span><p>{k?.face.why ? whyText(y, k.face.why) : y('A file of this kind is not seen here. Download it to open it with its program.')}</p></div></div>}
          </Suspense>
          {/* For the hand: with more room they are above, beside the name. */}
          <button type="button" aria-label={y('The paper before')} disabled={at <= 0} onClick={() => step(-1)} className={`absolute bottom-3 left-3 z-[2] !bg-[var(--surface)] shadow-[var(--float)] disabled:hidden sm:hidden ${tool}`}><ChevronLeft aria-hidden size={18} /></button>
          <button type="button" aria-label={y('The next paper')} disabled={at < 0 || at >= list.length - 1} onClick={() => step(1)} className={`absolute bottom-3 right-3 z-[2] !bg-[var(--surface)] shadow-[var(--float)] disabled:hidden sm:hidden ${tool}`}><ChevronRight aria-hidden size={18} /></button>
        </main>
        {side && <aside aria-label={y('What is known of it')} className="w-[300px] shrink-0 overflow-y-auto border-l border-[var(--hair)] bg-[var(--bg)] max-lg:absolute max-lg:inset-0 max-lg:z-[3] max-lg:w-full"><div className="px-4 pt-3 lg:hidden"><Quiet onClick={() => setSide(false)}>{y('Back to the paper')}</Quiet></div><Side project={project} m={m} x={x} acts={acts} onFrom={from} onOpen={onOpen} onAttach={() => onAttach(p)} onNewLabel={onNewLabel} /></aside>}
      </div>
      {children}
    </div>
  )
}
