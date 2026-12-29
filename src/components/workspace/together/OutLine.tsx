// Whoever was taken out of the company reads it in words, at the top of every
// page until they say that they have read it, and in each project that was of it.

import { leftBehind, outNow, outSeen, useOut } from '../../../lib/workspace/live/out'
import { small } from './bits'
import { useG, type Gt } from './strings'

export default function OutLine() {
  const g = useG(), out = useOut(); if (!out || out.seen) return null
  return (
    <div role="status" data-testid="out" className="flex flex-wrap items-center gap-x-3 border-b border-[var(--border)] bg-[var(--warn-soft,var(--surface-2))] px-4 sm:px-6 py-2 text-[13px] leading-snug [overflow-wrap:anywhere]">
      <span className="min-w-0 flex-1">{out.company ? g('You are not in {{company}} any more. What you had stays on this computer, and what you write from now on does not reach anybody.', { company: out.company }) : g('You are not in the company any more. What you had stays on this computer, and what you write from now on does not reach anybody.')}</span>
      <button type="button" onClick={outSeen} className={`${small} !text-[var(--accent-text)] font-medium`}>{g('Understood')}</button>
    </div>
  )
}
/** After "is written down": where it was written nobody hears it any more. */
export function outText(g: Gt, project: string): { text: string; choose: boolean } | null {
  const out = outNow(); if (!out || !leftBehind(project)) return null
  return { text: out.company ? g('It stays on this computer: you are not in {{company}} any more.', { company: out.company }) : g('It stays on this computer: you are not in the company any more.'), choose: false }
}
export function OnlyYours({ project, className = '' }: { project: string; className?: string }) {
  const g = useG(); useOut(); const said = outText(g, project); if (!said) return null
  return <p role="status" data-testid="only-yours" className={`text-[13px] text-[var(--warn)] [overflow-wrap:anywhere] ${className}`}>{said.text}</p>
}
