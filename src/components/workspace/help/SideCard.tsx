// A card beside what it speaks of: its field, or a name in a text. On a phone it
// comes from below. It is not a modal: what is under it can still be used, and it
// goes away with Escape, with its ✕, or by going on with something else.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, X } from 'lucide-react'
import { useTx } from '../i18n'
import { useHelp } from './text'

const LEAST = 290, GAP = 12, round = 'w-11 h-11 sm:w-8 sm:h-8 shrink-0 grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export interface SideCardProps {
  title: string
  /** Under the title, small. */
  sub?: ReactNode
  anchor: React.RefObject<HTMLElement>
  /** What is shown now: another one starts from its beginning. */
  now: string
  wide?: number
  /** Under the name and not at its side: over the words that come after it, it could not be read on. */
  under?: boolean
  /** It is drawn out of its place (a portal). */
  apart?: boolean
  onBack?: () => void
  /** Next to its ✕. */
  tools?: ReactNode
  /** `back`: the focus goes back to what opened it. */
  onClose: (back: boolean) => void
  testid: string
  children: ReactNode
}

export default function SideCard({ title, sub, anchor, now, wide = 336, under = false, apart = false, onBack, tools, onClose, testid, children }: SideCardProps) {
  const { h } = useHelp(), tx = useTx(), box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null), [pos, setPos] = useState<React.CSSProperties>({ visibility: 'hidden' })
  /** What it is of: its field, or only the button. */
  const host = useCallback((): HTMLElement | null => anchor.current?.closest<HTMLElement>('[data-help-host]') ?? anchor.current, [anchor])

  useLayoutEffect(() => {
    const place = (): void => {
      const a = anchor.current?.getBoundingClientRect(), f = host()?.getBoundingClientRect(), b = box.current
      if (!a || !f || !b) return
      if (innerWidth < 640) { setPos({}); return }
      const tall = b.scrollHeight + 2, top = (y: number): React.CSSProperties => ({ top: Math.max(8, Math.min(y, innerHeight - Math.min(tall, innerHeight - 16) - 8)), maxHeight: innerHeight - 16 })
      // Out of the window that holds the field, if it fits there: nothing of it is covered.
      const outer = box.current?.parentElement?.closest('[role="dialog"]')?.firstElementChild?.getBoundingClientRect(), side = [...(outer ? [outer] : []), ...(under ? [] : [f])]
      for (const r of side) {
        // A little narrower is better than over what is being filled in.
        const after = Math.min(wide, innerWidth - 8 - r.right - GAP), before = Math.min(wide, r.left - GAP - 8)
        if (after >= LEAST) { setPos({ left: r.right + GAP, width: after, ...top(a.top - 12) }); return }
        if (before >= LEAST && (r !== f || a.left - r.left < wide)) { setPos({ left: r.left - GAP - before, width: before, ...top(a.top - 12) }); return }
      }
      const r = under ? a : f, below = innerHeight - r.bottom - 16, over = r.top - 16, up = below < tall && over > below, w = Math.min(wide, innerWidth - 16)
      setPos({ left: Math.max(8, Math.min(a.left, innerWidth - w - 8)), width: w, ...(up ? { bottom: innerHeight - r.top + 8, maxHeight: over } : { top: r.bottom + 8, maxHeight: below }) })
    }
    place()
    addEventListener('resize', place); addEventListener('scroll', place, true)
    // What is read arrives later, and it is taller then.
    const grown = typeof ResizeObserver === 'undefined' || !inner.current ? null : new ResizeObserver(place); if (grown) grown.observe(inner.current!)
    return () => { removeEventListener('resize', place); removeEventListener('scroll', place, true); grown?.disconnect() }
  }, [now, under, anchor, host, wide])

  // Until it has its place it is hidden, and what is hidden takes no focus: Tab would go on under it, and close it.
  const placed = pos.visibility !== 'hidden'
  useEffect(() => { if (!placed) return; box.current?.focus({ preventScroll: true }); if (box.current) box.current.scrollTop = 0 }, [now, placed])
  useEffect(() => {
    const out = (e: Event): void => { const t = e.target as Node; if (t !== document && !box.current?.contains(t) && !host()?.contains(t) && !anchor.current?.contains(t)) onClose(false) }
    const keys = (e: KeyboardEvent): void => {
      // A window opened from inside it is on top: the keys are of that one.
      if (box.current?.querySelector('[role="dialog"][aria-modal="true"]')) return
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); onClose(true); return }
      if (!apart || e.key !== 'Tab' || !box.current?.contains(document.activeElement)) return
      // Drawn at the end of the page, what comes after its last button is not what comes after the name: Tab goes back to it.
      const l = [...box.current.querySelectorAll<HTMLElement>('button, a[href], input, summary')].filter((x) => !x.hasAttribute('disabled')), on = document.activeElement
      e.stopPropagation()
      if (!l.length || on === (e.shiftKey ? l[0] : l[l.length - 1]) || (e.shiftKey && on === box.current)) { e.preventDefault(); onClose(true) }
    }
    const blur = (): void => { if (document.activeElement?.tagName === 'IFRAME') onClose(false) }
    document.addEventListener('pointerdown', out); document.addEventListener('focusin', out); document.addEventListener('keydown', keys, true); addEventListener('blur', blur)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('focusin', out); document.removeEventListener('keydown', keys, true); removeEventListener('blur', blur) }
  }, [onClose, host, anchor, apart])

  return (
    <>
      <div aria-hidden className="sm:hidden fixed inset-0 z-[60] bg-[var(--overlay)]" onClick={(e) => { e.stopPropagation(); onClose(true) }} />
      <div ref={box} role="dialog" aria-label={title} tabIndex={-1} data-testid={testid} style={pos} onClick={(e) => e.stopPropagation()}
        className="fixed z-[61] overflow-y-auto overscroll-contain border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-left font-normal shadow-xl outline-none max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[80dvh] max-sm:rounded-t-[16px] max-sm:pb-[max(12px,env(safe-area-inset-bottom))] sm:rounded-[12px]">
        <div ref={inner}><div className="flex items-start gap-1 pl-4 pr-2 pt-3">
          {onBack && <button type="button" onClick={onBack} aria-label={h('Back')} title={h('Back')} className={`-ml-2 ${round}`}><ArrowLeft size={16} aria-hidden /></button>}
          <div className="flex-1 min-w-0 py-2.5 sm:py-1.5 [overflow-wrap:anywhere]"><p className="text-[15px] leading-[1.35] font-semibold">{title}</p>{sub && <p className="mt-0.5 text-[13px] leading-[1.4] text-[var(--text-dim)]">{sub}</p>}</div>
          {tools}
          <button type="button" onClick={() => onClose(true)} aria-label={tx('Close')} className={round}><X size={16} aria-hidden /></button>
        </div>
        <div className="px-4 pb-3">{children}</div></div>
      </div>
    </>
  )
}
