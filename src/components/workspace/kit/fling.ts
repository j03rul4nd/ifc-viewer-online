// A sheet of a phone goes down with the finger and is closed by throwing it. A
// short pull and it goes back. What scrolls inside scrolls first, and a window that
// cannot be closed now does not follow.

import { calm } from './hand'
import { settle } from './settle'

const FAR = 0.35, FAST = 0.5
/** Whether it goes, by how far it is and how fast it was going (pixels, and pixels in a millisecond). */
export const thrown = (y: number, high: number, speed: number): boolean => y > 12 && (speed > FAST || (y > high * FAR && speed > -0.1))

/** `close` is asked each time: null when it cannot be closed. */
export function fling(el: HTMLElement, close: () => (() => void) | null): () => void {
  let from: { x: number; y: number; at: number } | null = null, mine = false, y = 0, past: Array<[number, number]> = [], back: Animation | null = null
  const inside = (t: Element | null): boolean => { for (let p = t; p && p !== el.parentElement; p = p.parentElement) if (p.scrollTop > 0 || (p.scrollWidth > p.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(p).overflowX))) return true; return false }
  const start = (e: TouchEvent): void => {
    from = null; mine = false
    if (e.touches.length !== 1 || calm() || !close() || (e.target as Element).closest('input[type=range], canvas, iframe, [role="slider"], [contenteditable], .touch-none') || inside(e.target as Element)) return
    const now = back ? new DOMMatrix(getComputedStyle(el).transform).m42 : 0; back?.cancel(); back = null
    from = { x: e.touches[0].clientX, y: e.touches[0].clientY - now, at: now }; past = [[from.y + now, e.timeStamp]]; if (now) { mine = true; el.style.transform = `translateY(${now}px)` }
  }
  const move = (e: TouchEvent): void => {
    if (!from) return
    const dy = e.touches[0].clientY - from.y, dx = Math.abs(e.touches[0].clientX - from.x)
    if (!mine) { if (dy < -4 || dx > 10) { from = null; return } if (dy < 6) return; mine = true }
    if (e.cancelable) e.preventDefault()
    y = Math.max(0, dy); el.style.transform = `translateY(${y}px)`; past = [...past.filter((p) => e.timeStamp - p[1] < 80), [e.touches[0].clientY, e.timeStamp]]
  }
  const end = (e: TouchEvent): void => {
    if (!from || !mine) { from = null; return }
    from = null; mine = false
    const [a, b] = [past[0], past[past.length - 1]], t = b[1] - a[1], v = t > 8 && e.timeStamp - b[1] < 60 ? (b[0] - a[0]) / t : 0, go = e.type === 'touchend' && thrown(y, el.offsetHeight, v) ? close() : null
    // It goes from where the finger left it (./float).
    if (go) { el.dataset.flung = ''; go(); requestAnimationFrame(() => requestAnimationFrame(() => { if (el.isConnected) { delete el.dataset.flung; home(0) } })); return }
    home(v)
  }
  const home = (v: number): void => { const was = y; y = 0; el.style.transform = ''; back = el.animate(Array.from({ length: 16 }, (_, i) => ({ transform: `translateY(${i === 15 ? 0 : Math.max(0, settle(was, v * 1000, (i / 15) * 0.26))}px)` })), { duration: 260 }); back.onfinish = () => { back = null } }
  el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end)
  return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end) }
}
