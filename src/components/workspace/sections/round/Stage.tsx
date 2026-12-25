// The place of the 3D: beside the list on a big screen, the whole screen on a
// phone, where the focus goes with it and Escape comes back.

import { useEffect, useRef, type ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import { useR } from './strings'

export default function Stage({ mounted, full, wide, onClose, idle, testId, children }: {
  /** Something is loaded in it, on show or not. */
  mounted: boolean; full: boolean; wide: boolean; onClose: () => void; /** What stands there before. */ idle: ReactNode; testId: string; children: ReactNode
}) {
  const r = useR(), back = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null), covers = full && mounted && !wide
  useEffect(() => {
    if (!covers) return
    back.current?.focus()
    const was = document.body.style.overflow; document.body.style.overflow = 'hidden'
    // A dialog on top of it has its own Escape.
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !document.querySelector('[role="dialog"][aria-labelledby]')) onClose() }
    // Nor does the keyboard go on in the page that is under it.
    const inside = (e: FocusEvent): void => { const t = e.target as Element | null; if (t && !box.current?.contains(t) && !t.closest('[role="dialog"]')) back.current?.focus() }
    addEventListener('keydown', key); document.addEventListener('focusin', inside)
    return () => { removeEventListener('keydown', key); document.removeEventListener('focusin', inside); document.body.style.overflow = was }
  }, [covers, onClose])
  // Always the same place in the page: moving a frame loads it again.
  return (
    <div ref={box} data-stage data-testid={testId} {...(covers ? { role: 'dialog', 'aria-modal': true, 'aria-label': r('3D view') } : {})}
      className={mounted ? `${full ? 'fixed inset-0 z-40 flex' : 'fixed left-[-200vw] top-0 w-[640px] h-[480px] flex'} flex-col bg-[var(--bg)] p-3 lg:sticky lg:inset-auto lg:left-auto lg:z-0 lg:top-[64px] lg:w-auto lg:h-[min(640px,calc(100dvh-88px))] lg:p-0` : 'hidden lg:grid lg:sticky lg:top-[64px] h-[min(640px,calc(100dvh-88px))] place-items-center rounded-[10px] border border-[var(--border)]'}
      {...(mounted && !full && !wide ? { 'aria-hidden': true } : {})}>
      {mounted ? <>
        <button ref={back} type="button" onClick={onClose} tabIndex={covers ? 0 : -1} className="lg:hidden self-start inline-flex items-center gap-1 min-h-[44px] pr-3 text-[14px] text-[var(--text-dim)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] rounded-[6px]"><ChevronLeft aria-hidden size={17} />{r('Back to the list')}</button>
        {children}
      </> : idle}
    </div>
  )
}
