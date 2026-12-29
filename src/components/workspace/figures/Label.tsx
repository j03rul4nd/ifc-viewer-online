// The label beside the pointer. It has its place before it is seen, in the same
// frame, and it does not come and go between one point and the next.

import { useLayoutEffect, useRef, type RefObject } from 'react'
import { placeLabel, type Box } from './draw'
import type { LabelText } from './words'
import { Key } from './Marks'

/** `at`: what is pointed at, in pixels of the drawing. `over`: with a finger, over it. */
export default function Label({ box, at, over, says, lit }: { box: RefObject<HTMLElement>; at: Box; over: boolean; says: LabelText; /** The series that the arrows are on. */ lit: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const put = (): void => {
      const el = ref.current, r = box.current?.getBoundingClientRect(); if (!el || !r) return
      // Where there is something else at its side, it does not go over it.
      const beside = box.current!.closest('[data-fig-room]')?.getBoundingClientRect().right ?? Infinity, room = Math.min(document.documentElement.clientWidth, Math.max(beside + 8, r.left + el.offsetWidth + 16))
      const bar = Math.max(0, document.querySelector('[data-top-bar]')?.getBoundingClientRect().bottom ?? 0), to = placeLabel({ left: r.left + at.left, right: r.left + at.right, top: r.top + at.top, bottom: r.top + at.bottom }, { w: el.offsetWidth, h: el.offsetHeight }, { left: 0, top: innerHeight - bar > 200 ? bar : 0, right: room, bottom: innerHeight }, over)
      el.style.transform = `translate(${Math.round(to.left)}px, ${Math.round(to.top)}px)`
    }
    put()
    addEventListener('scroll', put, true); addEventListener('resize', put)
    return () => { removeEventListener('scroll', put, true); removeEventListener('resize', put) }
  })
  const several = says.rows.length > 1
  return (
    <div ref={ref} aria-hidden data-testid="fig-label" className="fig-label">
      {several ? <span className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 gap-y-0.5">{says.rows.map((r) => <span key={r.k} className="contents">
        <Key k={r.k} className="self-center" /><span className={`min-w-0 [overflow-wrap:anywhere] ${r.k === lit ? 'font-medium' : 'text-[var(--text-dim)]'}`}>{r.name}</span>
        <span className={`text-right tabular-nums ${r.known ? 'font-medium' : 'text-[var(--text-dim)]'}`}>{r.value}</span>
      </span>)}</span>
        : says.rows.map((r) => <span key={r.k} className={`block [overflow-wrap:anywhere] ${r.known ? 'font-medium' : ''}`}>{r.value}</span>)}
      <span className="block text-[var(--text-dim)]">{says.when}</span>
      {(several ? says.rows.filter((r) => r.k === lit) : says.rows).map((r) => r.since && <span key={r.k} className="block tabular-nums text-[var(--text-dim)]">{several ? `${r.name}: ` : ''}{r.since}</span>)}
      {says.note && <span className="block text-[var(--text-dim)]">{says.note}</span>}
    </div>
  )
}
