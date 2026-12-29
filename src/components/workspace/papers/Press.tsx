// The quiet button, when it opens something: that one needs its place in the page.

import { forwardRef } from 'react'

export default forwardRef<HTMLButtonElement, { open: boolean; onClick: () => void; children: React.ReactNode }>(function Press({ open, onClick, children }, ref) {
  return <button ref={ref} type="button" aria-expanded={open} onClick={onClick} className="k-press inline-flex h-[44px] sm:h-[34px] max-w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] bg-[var(--soft)] px-3.5 text-[13px] font-medium hover:bg-[var(--soft-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]">{children}</button>
})
