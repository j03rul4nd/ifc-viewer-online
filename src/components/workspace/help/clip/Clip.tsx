// ─── A small clip of a screen ─────────────────────────────────────────────────
// Drawn by the page itself, with its own letters and colours, and not a video:
// it weighs nothing, it speaks the language of the person and it is never of an
// old screen. Less than ten seconds, without sound, and it can be stopped. For
// who asked for less movement it is still, until they press it.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { noHover, still, take } from '../../../covers/playing'
import { Control } from '../../../covers/Control'

/** What it is drawn for. It is made bigger or smaller as a whole. */
export const W = 340, H = 212
const STEP = 80

export interface Scene { /** Milliseconds. */ long: number; /** The moment that says most: what is seen while it does not move. */ best: number; /** The same in words. */ says: string; draw: (t: number) => ReactNode }
/** From 0 to 1 between two moments. */
export const during = (t: number, from: number, to: number): number => Math.max(0, Math.min(1, (t - from) / (to - from)))

export default function Clip({ scene, calm = false }: { scene: Scene; /** A small one among others: it moves with the pointer over its card. */ calm?: boolean }) {
  const box = useRef<HTMLSpanElement>(null), [k, setK] = useState(0), [t, setT] = useState(scene.best), [on, setOn] = useState(false), [alone, setAlone] = useState(false), free = useRef<() => void>(() => undefined)
  const stop = useRef(() => { free.current(); setOn(false) }).current
  const play = (from?: number): void => { free.current = take(stop); if (from !== undefined) setT(from); setOn(true) }

  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const see = (): void => setK(el.clientWidth / W); see()
    if (typeof ResizeObserver === 'undefined') return
    const o = new ResizeObserver(see); o.observe(el); return () => o.disconnect()
  }, [])
  useEffect(() => { if (!on) return; const x = setInterval(() => setT((v) => (v + STEP) % scene.long), STEP); return () => clearInterval(x) }, [on, scene.long])
  useEffect(() => {
    const el = box.current; if (!el) return
    const card = el.closest<HTMLElement>('[data-cover-card]') ?? el, inside = !!el.closest('button, a, [aria-hidden]')
    setAlone(!inside && !calm)
    if (still()) return
    const start = (): void => play(0), end = (): void => { stop(); setT(scene.best) }
    if (card.hasAttribute('data-plays') || (!calm && !inside)) {
      // It was opened, or the page is about it: it starts when it is seen.
      if (typeof IntersectionObserver === 'undefined') { start(); return stop }
      const io = new IntersectionObserver((l) => { if (l[l.length - 1].isIntersecting) start(); else stop() }, { threshold: 0.6 }); io.observe(el)
      return () => { io.disconnect(); stop() }
    }
    if (noHover()) return stop
    card.addEventListener('pointerenter', start); card.addEventListener('pointerleave', end)
    return () => { card.removeEventListener('pointerenter', start); card.removeEventListener('pointerleave', end); stop() }
  }, [calm, scene.best]) // eslint-disable-line react-hooks/exhaustive-deps -- a scene is of its clip

  return (
    <span ref={box} data-testid="clip" data-moves={on || undefined} className="relative block w-full h-full overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <span role="img" aria-label={scene.says} className="absolute inset-0">
        <span aria-hidden className="absolute left-0 top-0 block text-left font-normal select-none pointer-events-none" style={{ width: W, height: H, transform: `scale(${k})`, transformOrigin: '0 0' }}>{scene.draw(t)}</span>
      </span>
      {alone && <Control on={on} onPress={() => (on ? stop() : play())} />}
    </span>
  )
}
