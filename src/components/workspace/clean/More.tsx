// "More": what is not the main thing of a page, in one button that is the same everywhere.

import { ChevronDown } from 'lucide-react'
import type { MutableRefObject, ReactNode } from 'react'
import { useTx } from '../i18n'
import { Pop } from '../Pop'

export default function More({ children, width = 250, at }: { children: (close: () => void) => ReactNode; width?: number; /** Its button, for who gives the focus back. */ at?: MutableRefObject<HTMLButtonElement | null> }) {
  const tx = useTx()
  return (
    <Pop label={tx('More')} align="end" width={width} button={({ open, toggle, ref }) => <button ref={(el) => { (ref as MutableRefObject<HTMLButtonElement | null>).current = el; if (at) at.current = el }} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={toggle}
      className="inline-flex items-center gap-1.5 h-[44px] sm:h-[34px] px-3 rounded-[8px] border border-[var(--border)] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{tx('More')}<ChevronDown aria-hidden size={14} /></button>}>
      {(close) => <div className="py-1.5" data-testid="page-more">{children(close)}</div>}
    </Pop>
  )
}
