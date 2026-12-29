// Small things that are the same everywhere: a tick with its line, a long name
// cut in the middle, and what is seen while something comes.

import type { ReactNode } from 'react'

/** A tick is something that will be so when it is saved, or that is chosen in a list. The whole line presses. */
export function Tick({ checked, onChange, children, why, disabled, some, className = '' }: { checked: boolean; onChange: (on: boolean, range: boolean) => void; children: ReactNode; why?: ReactNode; disabled?: boolean; /** Some of them and not all. */ some?: boolean; className?: string }) {
  return (
    <label className={`flex items-start gap-2.5 py-[13px] sm:py-[5px] text-[13px] leading-[18px] ${disabled ? 'text-[var(--text-faint)]' : ''} ${className}`}>
      <input type="checkbox" checked={checked} disabled={disabled} ref={(el) => { if (el) el.indeterminate = !!some && !checked }} onChange={(e) => onChange(e.target.checked, !!(e.nativeEvent as MouseEvent).shiftKey)} />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}{why && <span className="block mt-0.5 text-[12px] text-[var(--text-dim)]">{why}</span>}</span>
    </label>
  )
}

/** What tells two files apart is at the end of their names: `NAVE-IVO…P02.ifc`. All of it is there for who copies it, or hears it. */
export function Middle({ text, className = '' }: { text: string; className?: string }) {
  const end = Math.min(12, Math.floor(text.length / 2)), cut = text.length - end
  if (text.length < 20) return <span className={`truncate ${className}`}>{text}</span>
  return <span title={text} className={`inline-flex min-w-0 max-w-full ${className}`}><span className="truncate whitespace-pre">{text.slice(0, cut)}</span><span className="shrink-0 whitespace-pre">{text.slice(cut)}</span></span>
}

/** The shape of the rows that come, still. Nothing at all for 150 ms: most of them are here before. */
export function WaitRows({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <div aria-busy="true" aria-label={label} className="k-wait divide-y divide-[var(--hair)]">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden className="flex items-center gap-3 h-[56px]">
          <span className="w-[18px] h-[18px] shrink-0 rounded-full bg-[var(--soft-2)]" />
          <span className="flex-1 min-w-0 space-y-2"><span className="block h-[10px] rounded-full bg-[var(--soft-2)]" style={{ width: `${[52, 38, 61, 45][i % 4]}%` }} /><span className="block h-[8px] rounded-full bg-[var(--soft)]" style={{ width: `${[18, 24, 14, 21][i % 4]}%` }} /></span>
        </div>
      ))}
    </div>
  )
}
