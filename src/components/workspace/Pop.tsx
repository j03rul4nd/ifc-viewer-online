// A small menu or form anchored to its button; a bottom sheet on a phone.
// Fixed coordinates, so a scrolling panel never clips it, and inside the
// workspace tree, so it keeps the workspace's theme.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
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

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect

export function Pop({ label, button, children, width = 280, side = 'below', align = 'start' }: PopProps) {
  const [open, setOpen] = useState(false), round = useRoundOn()
  const anchor = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<React.CSSProperties>({ visibility: 'hidden' })
  const close = useCallback(() => { setOpen(false); anchor.current?.focus() }, [])

  useIso(() => {
    if (!open) return
    const place = () => {
      const a = anchor.current?.getBoundingClientRect(), b = box.current?.getBoundingClientRect()
      if (!a || !b) return
      if (innerWidth < 640) { setPos({}); return }
      const w = Math.min(width, innerWidth - 16)
      const x = align === 'end' ? a.right - w : align === 'center' ? a.left + a.width / 2 - w / 2 : a.left
      const room = innerHeight - a.bottom
      const up = side === 'above' ? a.top > b.height + 12 || a.top > room : room < b.height + 12 && a.top > room
      setPos({
        left: Math.max(8, Math.min(x, innerWidth - w - 8)), width: w,
        ...(up ? { bottom: innerHeight - a.top + 6, maxHeight: a.top - 14 } : { top: a.bottom + 6, maxHeight: room - 14 }),
      })
    }
    place()
    addEventListener('resize', place)
    addEventListener('scroll', place, true)
    return () => { removeEventListener('resize', place); removeEventListener('scroll', place, true) }
  }, [open, width, side, align])

  useEffect(() => {
    if (!open) return
    box.current?.querySelector<HTMLElement>('[autofocus], [data-autofocus], input, button, select')?.focus({ preventScroll: true })
    const out = (e: Event) => { const t = e.target as Node; if (!box.current?.contains(t) && !anchor.current?.contains(t)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close() } }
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
          <div aria-hidden className="sm:hidden fixed inset-0 z-[60] bg-[var(--overlay)]" />
          <div ref={box} role="dialog" aria-label={label} style={pos}
            className="fixed z-[61] overflow-y-auto overscroll-contain border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] text-left shadow-xl max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[80dvh] max-sm:rounded-t-[16px] max-sm:pb-[max(12px,env(safe-area-inset-bottom))] sm:rounded-[12px]">
            {children(close)}
          </div>
        </>
      )}
    </>
  )
}

/** One line of a menu. */
export function MenuItem({ children, onClick, icon, danger, disabled, checked }: { children: React.ReactNode; onClick: () => void; icon?: React.ReactNode; danger?: boolean; disabled?: boolean; checked?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={checked}
      className={`w-full min-h-[44px] sm:min-h-[34px] px-3 py-1.5 flex items-center gap-2.5 text-left text-[13px] hover:bg-[var(--surface-2)] focus-visible:bg-[var(--surface-2)] focus-visible:[box-shadow:inset_0_0_0_2px_var(--menu-ring,transparent)] outline-none disabled:opacity-50 ${danger ? 'text-[var(--danger)]' : checked ? 'font-medium' : ''}`}>
      {icon && <span className="shrink-0 text-[var(--text-dim)]">{icon}</span>}
      <span className="flex-1 min-w-0">{children}</span>
    </button>
  )
}
