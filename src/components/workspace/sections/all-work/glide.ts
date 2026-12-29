// What moves, moves from where it was to where it goes, and what comes, comes
// softly. With the keys nothing travels, and for who asked for less motion nothing
// moves at all.

import { moves } from '../../kit/hand'
import { play } from '../../signs/alive'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

export const MS = 200, EASE = 'cubic-bezier(.2,.7,.2,1)', MOST = 150
export const calm = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** `box` has to be `relative`, and what glides, `data-glide` with its name. */
export function useGlide(box: RefObject<HTMLElement>, turn: unknown): void {
  const was = useRef<Map<string, [number, number]> | null>(null)
  useLayoutEffect(() => {
    if (!box.current) return
    const all = [...box.current.querySelectorAll<HTMLElement>('[data-glide]')].slice(0, MOST), now = new Map<string, [number, number]>(), old = was.current, still = calm() || box.current.dataset.carrying !== undefined, hand = moves()
    const come = old ? all.filter((x) => !old.has(x.dataset.glide!)).length : Infinity
    for (const x of all) {
      const key = x.dataset.glide!, at: [number, number] = [x.offsetLeft, x.offsetTop], from = old?.get(key); now.set(key, at)
      if (still || !old || typeof x.animate !== 'function') continue
      if (hand && from && (from[0] !== at[0] || from[1] !== at[1])) x.animate([{ transform: `translate(${from[0] - at[0]}px, ${from[1] - at[1]}px)` }, { transform: 'none' }], { duration: MS, easing: EASE })
      // One or two that are new; a whole list that changes only appears.
      else if (!from && come <= 3) x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MS, easing: 'ease-out' })
    }
    was.current = now
  }, [box, turn])
}

/** What goes away folds as the next one comes up over its place. It is a picture of it: it is already gone. */
export function fold(rows: readonly HTMLElement[], box: HTMLElement | null): void {
  if (!box || !moves()) return
  const at = box.getBoundingClientRect()
  for (const x of rows) {
    if (typeof x.animate !== 'function') return
    const r = x.getBoundingClientRect(), c = x.cloneNode(true) as HTMLElement
    for (const y of [c, ...c.querySelectorAll<HTMLElement>('*')]) for (const n of ['id', 'data-row', 'data-glide', 'data-finish', 'data-testid']) y.removeAttribute(n)
    c.inert = true; c.setAttribute('aria-hidden', 'true')
    c.style.cssText = `position:absolute;margin:0;pointer-events:none;top:${r.top - at.top + box.scrollTop}px;left:${r.left - at.left + box.scrollLeft}px;width:${r.width}px;height:${r.height}px`
    box.append(c)
    const a = c.animate([{ opacity: 1, clipPath: 'inset(0 0 0 0)' }, { opacity: 0, clipPath: 'inset(0 0 100% 0)' }], { duration: MS, easing: EASE, fill: 'forwards' }), end = (): void => c.remove()
    a.onfinish = end; a.oncancel = end; setTimeout(end, MS + 400)
  }
}

const NOW = 2500, said = new Set<string>()
/** What has just been made, or has just come from somebody, says what it is: the sign of its kind, once and only there. */
export function useArrived(row: RefObject<HTMLElement>, made: string | undefined, came = false): void {
  const born = useRef(!!made && Math.abs(Date.now() - Date.parse(made)) < NOW)
  // Seen in another view a moment ago, it is no longer new.
  useEffect(() => { if (came || (born.current && !said.has(made!))) { born.current = false; if (made) said.add(made); play(row.current?.querySelector('[data-row] [data-sign]')) } }, [came, row])
}
