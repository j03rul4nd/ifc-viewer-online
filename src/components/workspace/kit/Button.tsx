// The buttons. One filled for each view, for the most likely thing; the others,
// words on a soft ground without a line. What destroys is never the filled one.

import type { ReactNode } from 'react'

export interface BtnProps {
  children: ReactNode; onClick?: () => void; disabled?: boolean; type?: 'button' | 'submit'; className?: string; 'aria-label'?: string
  /** What it says while it works ("Saving…"): in the same width when it fits, and it cannot be pressed twice. */
  busy?: string | false
}
const LOOK = {
  main: 'bg-[var(--accent)] text-[var(--accent-contrast)] hover:brightness-90 disabled:bg-[var(--soft-2)] disabled:text-[var(--text-faint)] disabled:hover:brightness-100',
  quiet: 'bg-[var(--soft)] text-[var(--text)] hover:bg-[var(--soft-2)] disabled:text-[var(--text-faint)] disabled:hover:bg-[var(--soft)]',
  danger: 'text-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] hover:bg-[color-mix(in_srgb,var(--danger)_15%,transparent)] disabled:opacity-50',
}

export default function Button({ look, children, onClick, disabled, type = 'button', className = '', busy, ...rest }: BtnProps & { look: keyof typeof LOOK }) {
  return (
    <button type={type} disabled={disabled} aria-disabled={busy ? true : undefined} aria-busy={busy ? true : undefined} data-main={look === 'main' ? '' : undefined} data-danger={look === 'danger' ? '' : undefined}
      onClick={busy ? (e) => e.preventDefault() : onClick} {...rest}
      className={`k-press inline-flex items-center justify-center gap-1.5 h-[44px] sm:h-[34px] px-3.5 rounded-[8px] text-[13px] font-medium whitespace-nowrap select-none disabled:cursor-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${LOOK[look]} ${className}`}>
      {busy ? <span className="grid place-items-center"><span aria-hidden className="invisible [grid-area:1/1] inline-flex items-center gap-1.5">{children}</span><span className="[grid-area:1/1]">{busy}</span></span> : children}
    </button>
  )
}
