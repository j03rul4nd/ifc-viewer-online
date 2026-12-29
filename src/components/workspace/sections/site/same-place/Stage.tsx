// The photo, large. Going to another one is a new one coming over the old one in
// its place; held, the other is seen; with the curtain, both. How one goes over
// the other is worked out before (lib/evidence/same-place/over.ts), and when
// nobody knows it each one is in its own frame.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { boxOf, cssOf, wayPlain, type Way } from '../../../../../lib/evidence/same-place/over'
import { calm, moves } from '../../../kit/hand'
import type { Pictures } from './pictures'
import { useP } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]', chip = 'absolute top-2 max-w-[46%] truncate rounded-[6px] px-2 py-1 bg-[var(--surface)] text-[12px] font-medium pointer-events-none'
/** How long a finger is still before it is a hold and not a press, and how far it goes before it is a turn. */
const HOLD_MS = 160, SWIPE = 48, GO_MS = 260, LATE_MS = 150
const ease = (t: number): number => 1 - (1 - t) ** 3

export interface StageProps {
  pics: Pictures
  /** Null: there is none to see, and `children` says why. */
  id: string | null; name: string
  other: string | null; otherName: string; /** It goes at the left of the curtain. */ otherFirst: boolean
  two: boolean; peek: boolean
  /** How the second goes over the first. Null: nobody knows. */
  way: (a: string, b: string, shapes: [number, number], stage: { w: number; h: number }) => Way | null
  onPeek: (on: boolean) => void; onTurn: (side: 1 | -1) => void
  children?: React.ReactNode
}

/** With the pixels of the screen, so that it is as sharp as it can be there. */
function paint(c: HTMLCanvasElement, bmp: ImageBitmap, w: number, h: number): void {
  const k = Math.min(devicePixelRatio || 1, 3), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k))
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
  c.style.width = `${w}px`; c.style.height = `${h}px`
  const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, W, H)
}
const shapeOf = (b: ImageBitmap): number => b.width / Math.max(1, b.height)

export default function Stage({ pics, id, name, other, otherName, otherFirst, two, peek, way, onPeek, onTurn, children }: StageProps) {
  const { t } = useP(), box = useRef<HTMLDivElement>(null), pair = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)] as const, also = useRef<HTMLCanvasElement>(null), up = useRef(0), shown = useRef<{ id: string; shape: number } | null>(null), stop = useRef<() => void>(() => undefined)
  const [size, setSize] = useState({ w: 0, h: 0 }), [turn, setTurn] = useState(0), [late, setLate] = useState(false), [cut, setCut] = useState(50), now = pics.get(id ?? ''), them = pics.get(other ?? '')
  useEffect(() => { const el = box.current!, o = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight })); o.observe(el); return () => o.disconnect() }, [])
  useEffect(() => pics.onChange((x) => { if (x === id || x === other) setTurn((n) => n + 1) }), [pics, id, other])
  useEffect(() => { if (id && size.w) pics.sharp([id, ...(other ? [other] : [])], Math.max(size.w, size.h) * Math.min(devicePixelRatio || 1, 3)) }, [pics, id, other, size, now.bmp !== null, them.bmp !== null]) // eslint-disable-line react-hooks/exhaustive-deps
  const waiting = !!id && !now.bmp && !now.none
  useEffect(() => { setLate(false); if (!waiting) return; const h = setTimeout(() => setLate(true), LATE_MS); return () => clearTimeout(h) }, [waiting, id])

  const blank = !id || now.none
  useLayoutEffect(() => {
    const [a, b] = pair.map((r) => r.current!), hide = (): void => { for (const c of [a, b]) c.style.opacity = '0' }
    if (blank) { stop.current(); hide(); shown.current = null; box.current!.dataset.shown = ''; return }
    if (!now.bmp || !size.w) return
    stop.current(); stop.current = () => undefined
    const shape = shapeOf(now.bmp), was = shown.current, q = boxOf(shape, size.w, size.h), fresh = !!was && was.id !== id
    const inn = pair[fresh ? 1 - up.current : up.current].current!, out = pair[fresh ? up.current : 1 - up.current].current!
    paint(inn, now.bmp, q.w, q.h); if (fresh) up.current = 1 - up.current; shown.current = { id, shape }; box.current!.dataset.shown = id
    inn.style.zIndex = '1'; out.style.zIndex = '0'
    const plain = wayPlain(was?.shape ?? shape, shape, size), end = (): void => { inn.style.transform = cssOf(plain(1).b, q.w, q.h); inn.style.opacity = '1'; out.style.opacity = '0' }
    if (!fresh || late || two || peek || !(moves() || calm())) { end(); return }
    // With reduced motion the colour goes from one to the other and nothing moves.
    const at = calm() ? plain : way(was.id, id, [was.shape, shape], size) ?? plain, p = boxOf(was.shape, size.w, size.h), began = performance.now(); let h = 0
    const step = (): void => { const f = Math.min(1, (performance.now() - began) / GO_MS), g = ease(f), m = at(g); inn.style.transform = cssOf(m.b, q.w, q.h); out.style.transform = cssOf(m.a, p.w, p.h); inn.style.opacity = String(g); out.style.opacity = '1'; if (f < 1) h = requestAnimationFrame(step); else end() }
    step(); stop.current = () => { cancelAnimationFrame(h); end() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, now.bmp, blank, size, turn])
  useEffect(() => () => stop.current(), [])

  const [seen, setSeen] = useState(false)
  useLayoutEffect(() => {
    const c = also.current!; if (!id || !other || !them.bmp || !now.bmp || !size.w) { setSeen(false); return }
    const a = shapeOf(now.bmp), b = shapeOf(them.bmp), q = boxOf(b, size.w, size.h); paint(c, them.bmp, q.w, q.h)
    c.style.transform = cssOf((way(id, other, [a, b], size) ?? wayPlain(a, b, size))(0).b, q.w, q.h); setSeen(true)
  }, [id, other, them.bmp, now.bmp, size, way, turn])

  const hand = useRef<{ x: number; y: number; hold: ReturnType<typeof setTimeout> | 0; held: boolean } | null>(null), curtain = two && seen && !blank, both = peek && seen && !blank && !curtain
  const cutAt = (x: number): void => { const r = box.current!.getBoundingClientRect(); setCut(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100))) }
  const leave = (): void => { const h = hand.current; hand.current = null; if (!h) return; clearTimeout(h.hold || undefined); if (h.held) onPeek(false) }
  const mine = curtain ? (otherFirst ? `inset(0 0 0 ${cut}%)` : `inset(0 ${100 - cut}% 0 0)`) : undefined, its = curtain ? (otherFirst ? `inset(0 ${100 - cut}% 0 0)` : `inset(0 0 0 ${cut}%)`) : undefined
  const layer = 'absolute left-0 top-0 origin-top-left max-w-none'
  return (
    <div ref={box} data-testid="place-stage" data-held={both ? 1 : 0} data-ready={now.bmp ? 1 : 0} tabIndex={0} role="group" aria-label={`${name}. ${t('Arrows: another day. Shift and arrows: another direction. Space, held: the other photo.')}`} onContextMenu={(e) => e.preventDefault()}
      className={`relative h-full w-full overflow-hidden rounded-[12px] bg-[var(--surface-2)] select-none touch-pan-y [-webkit-touch-callout:none] ${ring} ${curtain ? 'cursor-ew-resize' : ''}`}
      onPointerDown={(e) => { if (e.button || blank || (e.target as Element).closest('button')) return; if (curtain) { e.currentTarget.setPointerCapture(e.pointerId); hand.current = { x: e.clientX, y: e.clientY, hold: 0, held: false }; cutAt(e.clientX); return } const h = { x: e.clientX, y: e.clientY, held: false, hold: setTimeout(() => { h.held = true; onPeek(true) }, HOLD_MS) }; hand.current = h }}
      onPointerMove={(e) => { const h = hand.current; if (!h) return; if (curtain) cutAt(e.clientX); else if (!h.held && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10) clearTimeout(h.hold || undefined) }}
      onPointerUp={(e) => { const h = hand.current, dx = h ? e.clientX - h.x : 0; if (h && !curtain && !h.held && Math.abs(dx) > SWIPE && Math.abs(dx) > 2 * Math.abs(e.clientY - h.y)) onTurn(dx < 0 ? 1 : -1); leave() }} onPointerCancel={leave} onPointerLeave={() => { if (!curtain) leave() }}>
      <div className="absolute inset-0 isolate" style={{ clipPath: mine, opacity: both || (late && waiting) ? 0 : 1 }}>
        {pair.map((r, i) => <canvas key={i} ref={r} aria-hidden className={layer} style={{ opacity: 0 }} />)}
      </div>
      <div aria-hidden className="absolute inset-0" style={{ clipPath: its, visibility: curtain || both ? 'visible' : 'hidden' }}><canvas ref={also} className={layer} /></div>
      {both && <span className={`${chip} left-2`}>{otherName}</span>}
      {curtain && <><span className={`${chip} left-2`}>{otherFirst ? otherName : name}</span><span className={`${chip} right-2`}>{otherFirst ? name : otherName}</span>
        <div role="slider" tabIndex={0} aria-label={t('Edge between the two photos')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cut)} aria-valuetext={`${otherFirst ? otherName : name} ${Math.round(cut)} %`} onKeyDown={(e) => { const by = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2 }[e.key]; if (!by && e.key !== 'Home' && e.key !== 'End') return; e.preventDefault(); e.stopPropagation(); setCut((c) => (e.key === 'Home' ? 0 : e.key === 'End' ? 100 : Math.max(0, Math.min(100, c + by! * (e.shiftKey ? 5 : 1))))) }}
          className="group absolute inset-y-0 w-11 -translate-x-1/2 outline-none" style={{ left: `${cut}%` }}><span aria-hidden className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-[var(--surface)] shadow-[0_0_4px_rgba(0,0,0,.4)]" /><span aria-hidden className="absolute left-1/2 top-1/2 w-[28px] h-[28px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--surface)] shadow-[0_1px_4px_rgba(0,0,0,.35)] group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-[var(--focus-ring)]"><svg viewBox="0 0 28 28" className="w-full h-full"><path d="M11 9l-5 5 5 5M17 9l5 5-5 5" fill="none" stroke="var(--text)" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" /></svg></span></div></>}
      {late && waiting && <p role="status" className="absolute inset-0 grid place-items-center text-[13px] text-[var(--text-dim)]">{t('Preparing the picture…')}</p>}
      {id && now.none && <p role="alert" className="absolute inset-0 grid place-items-center px-8 text-center text-[13px]">{t('This picture could not be opened here.')}</p>}
      {children}
    </div>
  )
}
