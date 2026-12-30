import { useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

/** A number, and what it counts when it is pressed. */
export default function Fold({ title, side, children }: { title: string; side?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="w-full min-h-[44px] sm:min-h-[36px] flex items-center gap-2 text-left rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">
        <ChevronRight aria-hidden size={15} className={`shrink-0 text-[var(--text-faint)] transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} />
        <span className="flex-1 min-w-0 text-[14.5px] [overflow-wrap:anywhere]">{title}</span>
        {side && <span className="text-right text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{side}</span>}
      </button>
      {open && <div className="pl-6 pb-2">{children}</div>}
    </div>
  )
}
