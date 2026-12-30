// A small menu or form anchored to its button; a bottom sheet on a phone.
// Fixed coordinates, so a scrolling panel never clips it, and inside the
// workspace tree, so it keeps the workspace's theme.

import { Check } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useFloat } from './kit/float'
import { useRoundOn } from './sections/round/on'

export interface PopProps {
  label: string
  /** The button. `open` lets it show its pressed state. */
  button: (p: { open: boolean; toggle: () => void; ref: React.RefObject<HTMLButtonElement> }) => React.ReactNode
  children: (close: () => void) => React.ReactNode
  width?: number
  side?: 'below' | 'above'
  align?: 'start' | 'end' | 'center'
}

/** Not seen until it has its place. Not `visibility`: what is hidden cannot take the focus, and the first letters went nowhere. */
const UNPLACED: React.CSSProperties = { opacity: 0 }
const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect

export function Pop({ label, button, children, width = 280, side = 'below', align = 'start' }: PopProps) {
  const [open, setOpen] = useState(false), round = useRoundOn()
  const anchor = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  /** The dark part on a phone. It goes when the finger is lifted and not before: gone earlier, the same touch pressed what was under it. */
  const veil = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<React.CSSProperties>(UNPLACED)
  const close = useCallback(() => { setOpen(false); anchor.current?.focus() }, [])

  useIso(() => {
    if (!open) return
    const place = () => {
      const a = anchor.current?.getBoundingClientRect(), b = box.current?.getBoundingClientRect()
      if (!a || !b) return
      if (innerWidth < 640) { setPos({}); return }
      const w = Math.min(width, innerWidth - 16)
      const x = align === 'end' ? a.right - w : align === 'center' ? a.left + a.width / 2 - w / 2 : a.left
      // The bar on top is over it: opened upwards, its search box was behind the bar.
      const bar = Math.max(0, document.querySelector('[data-top-bar]')?.getBoundingClientRect().bottom ?? 0), over = anchor.current?.closest('[data-top-bar]') ? a.top : a.top - bar
      const room = innerHeight - a.bottom
      const up = side === 'above' ? over > b.height + 12 || over > room : room < b.height + 12 && over > room
      setPos({
        left: Math.max(8, Math.min(x, innerWidth - w - 8)), width: w,
        ...(up ? { bottom: innerHeight - a.top + 6, maxHeight: over - 14 } : { top: a.bottom + 6, maxHeight: room - 14 }),
      })
    }
    place()
    addEventListener('resize', place)
    addEventListener('scroll', place, true)
    return () => { removeEventListener('resize', place); removeEventListener('scroll', place, true) }
  }, [open, width, side, align])

  // It grows from its button, whichever side it opened to.
  useFloat(box, open, round, { close: () => close, from: () => { const a = anchor.current?.getBoundingClientRect(), b = box.current?.getBoundingClientRect(); return a && b ? `${Math.round(a.left + a.width / 2 - b.left)}px ${a.top < b.top ? '0' : '100%'}` : '' } })

  useEffect(() => {
    if (!open) return
    box.current?.querySelector<HTMLElement>('[autofocus], [data-autofocus], input, button, select')?.focus({ preventScroll: true })
    // In a window, pressing the words beside a tick takes the focus to the window itself: that is not going out.
    const out = (e: Event) => { const t = e.target as Node; if (t === veil.current || (e.type === 'focusin' && t.contains(box.current))) return; if (!box.current?.contains(t) && !anchor.current?.contains(t)) setOpen(false) }
    const esc = (e: KeyboardEvent) => {
      // A window opened from inside it is on top: the keys are of that one.
      if (box.current?.querySelector('[role="dialog"][aria-modal="true"]')) return
      if (e.key === 'Escape') { e.stopPropagation(); close(); return }
      // The arrows go through the lines. In a field they are of the field.
      if (!round || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      const on = document.activeElement
      if (!(on instanceof HTMLButtonElement) || !box.current?.contains(on)) return
      const lines = [...box.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')], at = lines.indexOf(on)
      e.preventDefault()
      lines[e.key === 'Home' ? 0 : e.key === 'End' ? lines.length - 1 : (at + (e.key === 'ArrowDown' ? 1 : lines.length - 1)) % lines.length]?.focus()
    }
    // The viewer is an iframe: a click in it reaches this page as a loss of focus.
    const blur = () => { if (document.activeElement?.tagName === 'IFRAME') setOpen(false) }
    document.addEventListener('pointerdown', out)
    // Past its last button the keyboard goes on in the page, and this would be over it.
    if (round) document.addEventListener('focusin', out)
    document.addEventListener('keydown', esc, true)
    addEventListener('blur', blur)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('focusin', out); document.removeEventListener('keydown', esc, true); removeEventListener('blur', blur) }
  }, [open, close, round])

  return (
    <>
      {button({ open, toggle: () => setOpen((o) => !o), ref: anchor })}
      {open && (
        <>
          <div ref={veil} aria-hidden data-veil onClick={() => setOpen(false)} className="sm:hidden fixed inset-0 !m-0 z-[60] bg-[var(--overlay)]" />
          <div ref={box} role="dialog" aria-label={label} style={pos}
            className={`fixed z-[61] overflow-y-auto overscroll-contain bg-[var(--surface)] text-[var(--text)] text-left max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[80dvh] max-sm:pb-[max(12px,env(safe-area-inset-bottom))] sm:rounded-[12px] ${round ? 'shadow-[var(--float)] max-sm:rounded-t-[12px]' : 'border border-[var(--border)] shadow-xl max-sm:rounded-t-[16px]'}`}>
            {children(close)}
          </div>
        </>
      )}
    </>
  )
}

/** One line of a menu. */
export function MenuItem({ children, onClick, icon, danger, disabled, checked }: { children: React.ReactNode; onClick: () => void; icon?: React.ReactNode; danger?: boolean; disabled?: boolean; checked?: boolean }) {
  const round = useRoundOn()
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={checked}
      className={`${round ? 'k-row mx-1 w-[calc(100%-8px)] px-2 rounded-[8px] sm:min-h-[28px] py-[5px]' : 'w-full px-3 sm:min-h-[34px] py-1.5'} min-h-[44px] flex items-center gap-2.5 text-left text-[13px] hover:bg-[var(--surface-2)] focus-visible:bg-[var(--surface-2)] focus-visible:[box-shadow:inset_0_0_0_2px_var(--menu-ring,transparent)] outline-none disabled:opacity-50 ${danger ? 'text-[var(--danger)]' : checked ? 'font-medium' : ''}`}>
      {icon && <span className="shrink-0 text-[var(--text-dim)]">{icon}</span>}
      <span className="flex-1 min-w-0">{children}</span>
      {round && checked && <Check aria-hidden size={14} strokeWidth={2.4} className="shrink-0" />}
    </button>
  )
}
