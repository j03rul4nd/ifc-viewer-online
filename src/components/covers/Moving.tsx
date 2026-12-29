// A photo that comes alive: its clip starts in the same picture, so nothing
// jumps. It plays with the pointer or the keyboard on its card, and on a phone
// when it is in the middle of the screen.

import { useEffect, useRef, useState } from 'react'
import { Control } from './Control'
import { noHover, still, take } from './playing'

/** Not every pass of the pointer is interest. */
const INTENT = 140

export interface MovingProps { image: string; clip?: string; alt: string; /** Small ones do not play by themselves on a phone. */ calm?: boolean; className?: string; onAsk?: () => void }
export default function Moving({ image, clip, alt, calm, className = '', onAsk }: MovingProps) {
  const box = useRef<HTMLSpanElement>(null), film = useRef<HTMLVideoElement>(null), [on, setOn] = useState(false), [moves, setMoves] = useState(false), ask = useRef(onAsk); ask.current = onAsk
  /** It moves by itself, because it was opened to be seen: then it can be stopped, and started by who asked for less movement. */
  const [byItself, setByItself] = useState(false), press = (): void => { if (on) setOn(false); else { ask.current?.(); again.current = take(() => setOn(false)); setOn(true) } }, again = useRef<() => void>(() => undefined)
  useEffect(() => {
    const el = box.current; if (!el) return
    const card = el.closest<HTMLElement>('[data-cover-card]') ?? el
    let timer: ReturnType<typeof setTimeout> | undefined, free = (): void => undefined
    const stop = (): void => { clearTimeout(timer); setOn(false); free() }, play = (): void => { free = take(stop); setOn(true) }
    const start = (): void => { if (still()) return; ask.current?.(); clearTimeout(timer); timer = setTimeout(play, INTENT) }
    // Opened to be seen: it plays without being asked again.
    if (card.hasAttribute('data-plays')) {
      setByItself(!el.closest('button, a, [aria-hidden]'))
      start(); return () => { stop(); again.current() }
    }
    if (noHover()) {
      if (calm || typeof IntersectionObserver === 'undefined') return
      const io = new IntersectionObserver((l) => { if (l.some((x) => x.isIntersecting)) start(); else stop() }, { rootMargin: '-40% 0px -40% 0px' }); io.observe(el)
      return () => { io.disconnect(); stop() }
    }
    const left = (e: FocusEvent): void => { if (!card.contains(e.relatedTarget as Node | null)) stop() }, focus = (e: FocusEvent): void => { if ((e.target as HTMLElement).matches(':focus-visible')) start() }
    card.addEventListener('pointerenter', start); card.addEventListener('pointerleave', stop); card.addEventListener('focusin', focus); card.addEventListener('focusout', left)
    return () => { card.removeEventListener('pointerenter', start); card.removeEventListener('pointerleave', stop); card.removeEventListener('focusin', focus); card.removeEventListener('focusout', left); stop() }
  }, [calm])
  // Asked for less movement with the page open: it stops there too.
  useEffect(() => { if (!on || typeof matchMedia !== 'function') return; const m = matchMedia('(prefers-reduced-motion: reduce)'), f = (): void => { if (m.matches) setOn(false) }; m.addEventListener?.('change', f); return () => m.removeEventListener?.('change', f) }, [on])
  useEffect(() => { if (!on || !clip) setMoves(false) }, [on, clip])
  return (
    <span ref={box} className={`relative block w-full h-full ${className}`} data-testid="cover-picture" data-moves={moves || undefined}>
      {/* Not decoding="async": in Chrome, with the graphics card busy with the covers, some stayed white for good. */}
      <img src={image} alt={alt} draggable={false} decoding="sync" className="absolute inset-0 w-full h-full object-cover" />
      {on && clip && <video ref={film} src={clip} autoPlay muted loop playsInline aria-hidden tabIndex={-1} onPlaying={() => setMoves(true)} onError={() => setMoves(false)} className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-150 ${moves ? 'opacity-100' : 'opacity-0'}`} />}
      {byItself && clip && <Control on={on} onPress={press} />}
    </span>
  )
}
