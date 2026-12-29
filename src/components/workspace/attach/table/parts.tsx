// Small things that the pieces of a table share.

import { useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import type { Why } from '../../../../lib/workspace/tables/desk'
import type { Words } from './strings'

export const tap = '!h-[44px] sm:!h-[34px]'
export const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring,var(--accent))]'
export const dim = 'text-[13px] leading-relaxed text-[var(--text-dim)] max-w-[62ch] [overflow-wrap:anywhere]'

/** A line that opens what it says. What is inside is not made until then. */
export function Fold({ title, children, testid }: { title: ReactNode; children: ReactNode; testid?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <details data-testid={testid} className="group" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className={`min-h-[44px] sm:min-h-[32px] flex items-center gap-1.5 cursor-pointer list-none [&::-webkit-details-marker]:hidden rounded-[6px] text-[13.5px] ${ring}`}>
        <ChevronRight size={14} aria-hidden className="shrink-0 text-[var(--text-dim)] group-open:rotate-90 motion-safe:transition-transform" /><span className="min-w-0 [overflow-wrap:anywhere]">{title}</span>
      </summary>
      {open && <div className="pb-2 pl-5">{children}</div>}
    </details>
  )
}

export function whyText({ t }: Pick<Words, 't'>, why: Why): string {
  switch (why) {
    case 'gone': return t('The file is not in this browser. Bring it again to see it.')
    case 'old': return t('It is an Excel from before 2007. Save it as .xlsx and bring it again.')
    case 'locked': return t('It has a password. Save it without one and bring it again.')
    case 'big': return t('It is too large to open here.')
    case 'other': return t('What it has inside is not a table that can be read here. Save it as .xlsx and bring it again.')
    default: return t('The file is damaged or cut short, and it does not open.')
  }
}
