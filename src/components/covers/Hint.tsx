// The card of a function next to its button, while the pointer rests on it or
// the keyboard is there. It is read but not touched, so it never gets in the
// way of who already knows. Escape closes it. Phones have no "over": there the
// lists show the picture and the sentence themselves.

import { useEffect, useId, useRef, useState, type FocusEvent, type ReactElement } from 'react'
import { createPortal } from 'react-dom'
import type { Project } from '../../lib/workspace/projects/model'
import { FUNCTIONS, type FunctionId } from './functions'
import { noHover } from './playing'
import { useK } from './strings'
import { FunctionPicture } from './WhatItDoes'

const W = 288, REST = 420
/** One open lately: the next one of the list opens at once. */
let warm = 0
/** Where the pointer was last moved to. A page that changes under a pointer that is still is not somebody pointing at something. */
let moved = ''
const spot = (e: { clientX: number; clientY: number }): string => `${e.clientX},${e.clientY}`
if (typeof window !== 'undefined') window.addEventListener('pointermove', (e) => { moved = spot(e) }, { passive: true })

export default function Hint({ id, project, side = 'right', children }: { id: FunctionId; project?: Project; side?: 'right' | 'left' | 'below'; /** One button or link. */ children: ReactElement }) {
  const k = useK(), says = useId(), host = useRef<HTMLSpanElement>(null), [at, setAt] = useState<{ left: number; top: number } | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(), still = useRef(''), fn = FUNCTIONS[id]
  const shut = (): void => { clearTimeout(timer.current); setAt((x) => { if (x) warm = Date.now(); return null }) }
  const show = (): void => {
    const r = host.current?.firstElementChild?.getBoundingClientRect(); if (!r) return
    const h = 290, right = r.right + 12 + W < innerWidth, left = side === 'below' ? r.left : side === 'right' && right ? r.right + 12 : r.left - W - 12
    const under = r.bottom + 10 + h < innerHeight, top = side === 'below' ? (under ? r.bottom + 10 : r.top - h - 10) : r.top + r.height / 2 - h / 2
    // With no room on either side (a narrow window, or everything at 200 %) it would cover what is being chosen.
    if (side !== 'below' && left < 8) return
    setAt({ left: Math.max(8, Math.min(left, innerWidth - W - 8)), top: Math.max(8, Math.min(top, innerHeight - h - 8)) })
  }
  const soon = (): void => { if (noHover()) return; clearTimeout(timer.current); timer.current = setTimeout(show, Date.now() - warm < 500 ? 60 : REST) }
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => { const el = host.current?.firstElementChild; if (el && !el.hasAttribute('aria-describedby')) el.setAttribute('aria-describedby', says) })
  useEffect(() => {
    if (!at) return
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); shut() } }
    addEventListener('keydown', key, true); addEventListener('scroll', shut, true); return () => { removeEventListener('keydown', key, true); removeEventListener('scroll', shut, true) }
  }, [at])
  return (
    <span ref={host} className="contents" onPointerEnter={(e) => { if (e.pointerType !== 'mouse') return; if (spot(e) === moved || !moved) still.current = spot(e); else { still.current = ''; soon() } }}
      onPointerMove={(e) => { if (still.current && spot(e) !== still.current) { still.current = ''; soon() } }} onPointerLeave={() => { still.current = ''; shut() }} onPointerDown={() => { still.current = ''; shut() }}
      onFocus={(e: FocusEvent<HTMLElement>) => { if (e.target.matches(':focus-visible')) soon() }} onBlur={shut}>
      {children}
      <span id={says} hidden>{k(fn.says)}</span>
      {at && createPortal(
        <div aria-hidden data-testid="function-hint" data-cover-card data-plays style={{ left: at.left, top: at.top, width: W }} className="fixed z-[70] pointer-events-none rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-xl overflow-hidden motion-safe:animate-[viewer-opening_120ms_ease-out]">
          <FunctionPicture id={id} project={project} under="px-3.5" />
          <p className="px-3.5 pt-0.5 pb-3 text-[13px] leading-[1.45]">{k(fn.says)}</p>
        </div>, document.body)}
    </span>
  )
}
