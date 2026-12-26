// One thing of a line of dated things: its mark, and what it says. The line of a
// project and the story of an element are drawn with it.

import type { ReactNode } from 'react'

/** One thing of the line: its mark, what it says, and what is under it. */
export default function Stop({ mark, last, children }: { mark: 'full' | 'gap' | 'small'; last: boolean; children: ReactNode }) {
  return (
    <li className="relative pl-7" data-mark={mark}>
      {!last && <span aria-hidden className="absolute left-[5px] top-[22px] bottom-[-16px] w-px bg-[var(--border)]" />}
      <span aria-hidden className={`absolute rounded-full ${mark === 'small' ? 'left-[3px] top-[19px] w-[5px] h-[5px] bg-[var(--text-faint)]' : `left-0 top-[15px] w-[11px] h-[11px] border-2 ${mark === 'gap' ? 'border-dashed border-[var(--text-faint)] bg-[var(--bg)]' : 'border-[var(--accent)] bg-[var(--accent)]'}`}`} />
      {children}
    </li>
  )
}
