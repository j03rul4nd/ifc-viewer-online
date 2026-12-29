// One of two to five, all of them seen: one track and a piece that slides under
// the chosen one. What each part is (a button that is pressed, a tab, a radio)
// is of who uses it; the one that is on carries `data-on`.

import { useEffect, useLayoutEffect, useRef, type HTMLAttributes, type ReactNode } from 'react'
import { moves } from './hand'

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect
export const part = (on: boolean): string => `k-still relative z-[1] flex-[1_1_0] min-w-max inline-flex items-center justify-center gap-1.5 min-h-[calc(44px-6px)] sm:min-h-[28px] px-2 sm:px-3 rounded-[6px] text-[13px] font-medium whitespace-nowrap cursor-default select-none max-sm:before:absolute max-sm:before:content-[''] max-sm:before:inset-x-0 max-sm:before:-inset-y-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus-ring)] ${on ? 'text-[var(--text)]' : 'text-[var(--text-dim)] hover:text-[var(--text)]'}`

/** Puts `thumb` under what is on, and slides it there from where it was. */
export function useThumb(line = false): { box: React.RefObject<HTMLDivElement>; thumb: React.RefObject<HTMLSpanElement> } {
  const box = useRef<HTMLDivElement>(null), thumb = useRef<HTMLSpanElement>(null), was = useRef<[number, number, number] | null>(null)
  const put = (slide: boolean): void => {
    const b = box.current, t = thumb.current, on = b?.querySelector<HTMLElement>('[data-on="true"]')
    if (!b || !t) return
    if (!on || !on.offsetWidth) { t.style.opacity = '0'; was.current = null; return }
    const x = on.offsetLeft, y = line ? on.offsetTop + on.offsetHeight - 2 : on.offsetTop, w = on.offsetWidth, old = was.current
    t.style.cssText = `opacity:1;transform-origin:0 0;width:${w}px;height:${line ? 2 : on.offsetHeight}px;transform:translate(${x}px,${y}px)`
    // Only what changes place moves: a page that gets wider is not a choice.
    if (slide && old && (old[0] !== x || old[1] !== y) && moves() && typeof t.animate === 'function') t.animate([{ transform: `translate(${old[0]}px,${old[1]}px) scaleX(${old[2] / w})` }, { transform: `translate(${x}px,${y}px)` }], { duration: 200, easing: 'cubic-bezier(.22, 1, .36, 1)' })
    was.current = [x, y, w]
  }
  useIso(() => put(true))
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined' || !box.current) return
    const o = new ResizeObserver(() => put(false)); o.observe(box.current)
    return () => o.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return { box, thumb }
}

/** `wide`: as wide as its place, and a second line when the names do not fit in one. */
export default function Track({ children, className = '', wide, ...rest }: { children: ReactNode; wide?: boolean } & HTMLAttributes<HTMLDivElement>) {
  const { box, thumb } = useThumb()
  return (
    <div ref={box} className={`relative ${wide ? 'flex flex-wrap' : 'inline-grid grid-flow-col auto-cols-fr max-w-full'} p-[3px] rounded-[8px] bg-[var(--soft)] ${className}`} {...rest}>
      <span ref={thumb} aria-hidden className="absolute top-0 left-0 rounded-[6px] bg-[var(--thumb)] shadow-[0_0_0_.5px_var(--thumb-line),0_1px_2px_var(--thumb-line)]" style={{ opacity: 0 }} />
      {children}
    </div>
  )
}
