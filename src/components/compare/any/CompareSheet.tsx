// "What do you compare it with?" The same everywhere, with three doors: a file,
// a version that is already here, or asking somebody for it.

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileUp, X } from 'lucide-react'
import { takeKeys } from '../../../lib/compare/any/gate'
import { closeCompare, closeQuestion, showCompared, type Asked } from '../../../lib/compare/any/open'
import { isHeavy, lookOf, modelOf, stopReading } from '../../../lib/compare/any/read'
import { ofFile, type Version } from '../../../lib/compare/any/version'
import { hasProjects } from '../../../lib/workspace/together-url'
import { page } from '../../workspace/page'
import { themeOf } from './look'
import { useA } from './strings'
import VersionPicture from './VersionPicture'

const HaveDoor = page(() => import('./HaveDoor')), AskDoor = page(() => import('./AskDoor'))
export const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]'
const MAX = 5

export default function CompareSheet({ asked }: { asked: Asked }) {
  const a = useA(), projects = hasProjects(), keep = asked.keep
  const [baseKey, setBaseKey] = useState(asked.bases[0]?.key), found = asked.bases.find((v) => v.key === baseKey) ?? asked.bases[0], [known, setKnown] = useState<Record<string, Version>>({})
  // What the projects know of it: which version it is. It is learnt while the question is open.
  const base = known[found.key] ?? found, others = asked.bases.filter((v) => v.key !== found.key)
  const [ticked, setTicked] = useState<readonly Version[]>([]), touched = useRef(false), chose = useRef(false), [over, setOver] = useState(false), [bad, setBad] = useState(''), box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null)
  const [within] = useState(() => (keep ? document.activeElement as HTMLElement | null : null)), theme = useMemo(themeOf, []), room = MAX - Math.max(0, (keep?.length ?? 1) - 1)

  const close = useCallback((): void => { if (!keep) stopReading(); closeQuestion() }, [keep])
  const go = useCallback((list: readonly Version[]): void => { if (!list.length) return; try { performance.mark('compare:open') } catch { /* no marks */ } showCompared({ ...asked, keep: undefined }, [...(keep ?? [base]), ...list], 'sheet') }, [asked, keep, base])
  const toggle = useCallback((v: Version): void => { touched.current = true; setTicked((l) => (l.some((x) => x.key === v.key) ? l.filter((x) => x.key !== v.key) : l.length < room ? [...l, v] : l)) }, [room])
  const propose = useCallback((v: Version | null): void => { if (!touched.current && !asked.files?.length && !keep) setTicked(v ? [v] : []) }, [asked.files, keep])
  /** A file is an answer by itself: it does not wait for another button. */
  const take = useCallback((files: readonly File[]): void => {
    const l = files.filter((f) => /\.ifc$/i.test(f.name))
    if (!l.length) { setBad(files[0]?.name ?? ''); return }
    go([...(touched.current ? ticked : []), ...l.map(ofFile)].slice(0, room))
  }, [go, ticked, room])

  // While the person thinks, what is on screen is read.
  useEffect(() => { void lookOf(found).catch(() => undefined); if (!isHeavy(found.size)) void modelOf(found).catch(() => undefined) }, [found])
  useEffect(() => { const v = ticked[0]; if (v && !isHeavy(v.size)) void modelOf(v).catch(() => undefined) }, [ticked])

  useEffect(() => {
    box.current?.querySelector<HTMLElement>('[data-first]')?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev; if (within) setTimeout(() => within.isConnected && within.focus({ preventScroll: true }), 0) }
  }, [within])
  // The page below has keys of its own, and must not hear these.
  const onKey = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => takeKeys((e) => onKey.current(e)), [])
  onKey.current = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return }
    if (e.key !== 'Tab') return
    const f = [...(box.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input,select,textarea,summary,[href]') ?? [])].filter((x) => x.offsetParent !== null), at = document.activeElement
    if (e.shiftKey && at === f[0]) { e.preventDefault(); f[f.length - 1]?.focus() } else if (!e.shiftKey && at === f[f.length - 1]) { e.preventDefault(); f[0]?.focus() }
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="compare-sheet-title" data-testid="compare-sheet" data-theme={theme.data} onClick={close}
      onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setOver(true) }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false) }} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); take([...e.dataTransfer.files]) }}
      className={`${theme.cls} fixed inset-0 z-[130] flex items-end sm:items-center justify-center bg-[var(--overlay)] sm:p-4 text-[var(--text)]`}>
      <div ref={box} onClick={(e) => e.stopPropagation()} className="w-full sm:max-w-[620px] max-h-[94dvh] flex flex-col rounded-t-[16px] sm:rounded-[14px] border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
        <div className="flex items-start gap-3 px-5 sm:px-6 pt-4 sm:pt-5">
          <div className="flex-1 min-w-0">
            <h2 id="compare-sheet-title" className="text-[19px] font-semibold tracking-[-0.01em]">{a('What do you compare it with?')}</h2>
            {asked.bases.length > 1 && !keep
              ? <label className="mt-1.5 flex items-center gap-2 text-[13px] text-[var(--text-dim)]">{a('This one')}<select value={found.key} onChange={(e) => { chose.current = true; touched.current = false; setTicked([]); setBaseKey(e.target.value) }} className={`min-w-0 flex-1 h-[44px] sm:h-[34px] px-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] ${ring}`}>{asked.bases.map((v) => <option key={v.key} value={v.key}>{v.fileName}</option>)}</select></label>
              : <p className="mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{keep ? keep.map((v) => v.name).join(' → ') : base.of ? [base.name, base.project].filter(Boolean).join(' · ') : base.fileName}</p>}
          </div>
          <button type="button" onClick={close} aria-label={a('Close')} className={`shrink-0 w-11 h-11 sm:w-8 sm:h-8 -mr-2 grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] ${ring}`}><X size={17} aria-hidden /></button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-6 py-4 space-y-5">
          <section>
            <button type="button" data-first data-testid="compare-file" onClick={() => input.current?.click()}
              className={`w-full flex items-center gap-3.5 min-h-[84px] px-4 py-3 rounded-[12px] border-2 border-dashed text-left ${over ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border-strong,var(--border))] hover:border-[var(--accent)] hover:bg-[var(--surface-2)]'} ${ring}`}>
              <FileUp size={22} strokeWidth={1.6} aria-hidden className="shrink-0 text-[var(--accent-text,var(--accent))]" />
              <span className="min-w-0"><span className="block text-[14.5px] font-medium">{a('Drop another IFC here, or choose it')}</span><span className="block text-[13px] text-[var(--text-dim)]">{a('It is read in this browser and is not uploaded.')}</span></span>
            </button>
            <input ref={input} type="file" accept=".ifc" multiple className="hidden" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ''; if (l.length) take(l) }} />
            {bad && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)] [overflow-wrap:anywhere]">{a('{{name}} is not an IFC file.', { name: bad })}</p>}
            {others.length > 0 && !keep && (
              <div className="mt-3"><p className="text-[13px] text-[var(--text-dim)] mb-1.5">{a('Also open here')}</p>
                <div className="flex flex-wrap gap-2">{others.slice(0, 6).map((v) => { const is = ticked.some((x) => x.key === v.key); return <button key={v.key} type="button" aria-pressed={is} onClick={() => toggle(v)} className={`flex items-center gap-2 max-w-full min-h-[44px] p-1 pr-3 rounded-[9px] border text-[13px] ${is ? 'border-[var(--accent)] bg-[var(--surface-2)]' : 'border-[var(--border)] hover:bg-[var(--surface-2)]'} ${ring}`}><VersionPicture v={v} className="w-[44px] h-[34px] shrink-0" /><span className="truncate">{v.name}</span></button> })}</div>
              </div>
            )}
          </section>
          {projects && <Suspense fallback={<div className="h-[96px] rounded-[10px] bg-[var(--surface-2)]" aria-busy="true" />}>
            <HaveDoor base={found} out={keep} ticked={ticked} full={ticked.length >= room} onToggle={toggle} onBest={propose} bases={keep || asked.files?.length ? undefined : asked.bases} onBase={(k) => { if (!touched.current && !chose.current) setBaseKey(k) }} onKnown={(v) => setKnown((k) => ({ ...k, [found.key]: v }))} />
            <AskDoor base={base} projectId={base.of?.projectId ?? asked.projectId} />
          </Suspense>}
        </div>

        {(ticked.length > 0 || (asked.classic && !keep && !projects)) && (
          <div className="px-5 sm:px-6 py-3.5 border-t border-[var(--border)] flex flex-wrap items-center gap-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {asked.classic && !keep && !projects && <button type="button" data-testid="compare-classic" onClick={() => { stopReading(); closeCompare(); asked.classic!() }} className={`min-h-[44px] sm:min-h-[34px] text-left text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] underline rounded ${ring}`}>{a('Report, tolerances, IDS and BCF')}</button>}
            {ticked.length > 0 && <button type="button" data-do="compare" data-testid="compare-go" onClick={() => go(ticked)} className={`ml-auto min-h-[44px] sm:min-h-[38px] px-5 rounded-[9px] bg-[var(--accent)] text-[var(--accent-contrast)] text-[14px] font-medium hover:brightness-90 ${ring}`}>{ticked.length > 1 || keep ? a('Compare {{n}} versions', { n: ticked.length + (keep?.length ?? 1) }) : a('Compare')}</button>}
          </div>
        )}
      </div>
    </div>, document.body)
}
