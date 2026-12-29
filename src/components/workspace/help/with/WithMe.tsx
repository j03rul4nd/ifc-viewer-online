// "Do it with me": a ring around what comes now, one sentence beside it, and it
// waits. The press is the person's own and does what it always does; the page
// under it is not covered. To leave is Escape or its ✕, and nothing has to be undone.

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { firstStep, nextStep, WITH } from '../../../../lib/workspace/help/with'
import { openWorkspace } from '../../sections/MyChecklist'
import { Quiet } from '../../ui'
import { markOf, sameSpot, seenAt, spotOf, type Spot } from './find'
import Ring, { small } from './Ring'
import { doWith, useDoing } from './run'
import { useWith } from './strings'

const PAD = 5, WIDE = 300
/** So long without its button on the screen, and it is said. */
const LOST = 8000
/** What was just made may take a moment to be there; then any other will do. */
const BORN = 1500

export default function WithMe() { const id = useDoing(); return id && WITH[id] ? <Guide key={id} id={id} /> : null }

function Guide({ id }: { id: string }) {
  const g = useWith(), w = WITH[id], [i, setI] = useState(() => firstStep(w, (at) => !!seenAt(at))), [spot, setSpot] = useState<Spot | null>(null), [lost, setLost] = useState(false), step = w.steps[i], done = i >= w.steps.length, leave = useCallback(() => doWith(null), [])
  const box = useRef<HTMLDivElement>(null), shown = useRef(-1), said = useRef<string | null>(null), before = useRef<ReadonlySet<Element>>(new Set()), last = useRef<Spot | null>(null)

  // Followed while it is there: lists arrive, windows open, the page is scrolled.
  useEffect(() => {
    if (done) { setSpot(null); return }
    let since = performance.now(), frame = 0; const from = since; said.current = null
    const look = (): void => {
      const k = nextStep(w, i, (at) => !!seenAt(at)); if (k !== i) { setI(k); return }
      const now = performance.now(), born = step.fresh ? seenAt(step.at, before.current) : null, el = born ?? (step.fresh && now - from < BORN ? null : seenAt(step.at)), s = spotOf(el); if (s) last.current = s
      if (el && shown.current !== i) { shown.current = i; const r = el.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 40) el.scrollIntoView({ block: 'center' }) }
      if (s) since = now
      // What it says is written again: it was chosen.
      if (el && step.choose) { const text = (el.querySelector('button') ?? el).textContent; if (said.current === null) said.current = text; else if (text !== said.current) { setI(i + 1); return } }
      setSpot((a) => (sameSpot(a, s) ? a : s)); setLost(now - since > LOST); frame = requestAnimationFrame(look)
    }
    look(); return () => cancelAnimationFrame(frame)
  }, [i, done, step, w])

  // It is the press that counts, wherever it is made from: a finger, a mouse or the keyboard.
  useEffect(() => {
    if (done) return
    const inside = (e: Event): boolean => e.target instanceof Element && !!e.target.closest(markOf(step.at)), on = (): void => { const next = w.steps[i + 1]; if (next?.fresh) before.current = new Set(document.querySelectorAll(markOf(next.at))); setI((k) => (k === i ? i + 1 : k)) }
    const press = (e: Event): void => { if (!step.write && !step.choose && inside(e)) on() }, sent = (e: Event): void => { if (step.write && inside(e) && [...(e.target as HTMLElement).querySelectorAll('input')].some((x) => x.value.trim())) on() }
    document.addEventListener('click', press, true); document.addEventListener('submit', sent, true)
    return () => { document.removeEventListener('click', press, true); document.removeEventListener('submit', sent, true) }
  }, [i, done, step, w])

  useEffect(() => {
    // A window that is open closes first with its own Escape.
    const keys = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"][aria-modal="true"]')) leave() }
    document.addEventListener('keydown', keys); return () => document.removeEventListener('keydown', keys)
  }, [leave])
  useEffect(() => { if (!done) return; const t = setTimeout(leave, 6000); return () => clearTimeout(t) }, [done, leave])

  // The last word stays where the last thing was done, if that is still there.
  const near = spot ?? (done && seenAt(w.steps[w.steps.length - 1].at) ? last.current : null), phone = small(), low = near ? near.top + near.height / 2 > innerHeight / 2 : false, tall = box.current?.offsetHeight ?? 110, under = near ? near.top + near.height + PAD + 10 : 0
  const place: CSSProperties = phone ? { left: 12, right: 12, ...(low ? { top: 12 } : { bottom: 'max(12px, env(safe-area-inset-bottom))' }) } : !near ? { bottom: 24, left: 24, width: WIDE }
    : { width: WIDE, left: Math.max(12, Math.min(near.left, innerWidth - WIDE - 12)), top: under + tall < innerHeight ? under : Math.max(12, near.top - tall - PAD - 10) }
  return createPortal(
    <div data-testid="with-me">
      {spot && <Ring spot={spot} />}
      <div ref={box} role="status" className="fixed z-[134] flex items-start gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] py-3 pl-4 pr-2 text-[var(--text)] shadow-xl" style={place}>
        <div className="min-w-0 flex-1 py-1 [overflow-wrap:anywhere]">
          {done ? <p className="text-[15px]">{g('Done. That is all there is to it.')}</p> : <>
            {w.steps.length > 1 && !w.steps.some((s) => s.maybe) && <p className="text-[12px] text-[var(--text-dim)] tabular-nums">{g('{{n}} of {{of}}', { n: i + 1, of: w.steps.length })}</p>}
            <p className="text-[15px] leading-[1.4]">{g(step.say)}</p>
            {lost && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{g('It is not on this page.')} <button type="button" onClick={() => { setLost(false); setI(0); openWorkspace(w.place) }} className="min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline underline-offset-4 rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{g('Go there')}</button></p>}
          </>}
        </div>
        <Quiet aria-label={g('Leave it')} className="!h-[44px] !w-[44px] sm:!h-[34px] sm:!w-[34px] !px-0 shrink-0" onClick={leave}><X size={16} aria-hidden /></Quiet>
      </div>
    </div>, document.querySelector('[data-workspace]') ?? document.body)
}
