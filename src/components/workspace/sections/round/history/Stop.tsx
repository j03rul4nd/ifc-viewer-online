// One thing of a line of dated things: its mark, and what it says. The line of a
// project and the story of an element are drawn with it.

import type { ReactNode } from 'react'

/** One thing of the line: its mark, what it says, and what is under it. `beside`: it is not in the line that counts, so it is set in and its mark is hollow; its words say it too. */
export default function Stop({ mark, last, beside, children }: { mark: 'full' | 'gap' | 'small'; last: boolean; beside?: boolean; children: ReactNode }) {
  const small = mark === 'small'
  return (
    <li className={`relative ${beside ? 'pl-[50px]' : 'pl-7'}`} data-mark={mark} {...(beside ? { 'data-beside': '' } : {})}>
      {(beside || !last) && <span aria-hidden className={`absolute left-[5px] w-px bg-[var(--border)] ${beside ? `top-[-10px] ${last ? 'h-[31px]' : 'bottom-[-16px]'}` : 'top-[22px] bottom-[-16px]'}`} />}
      {beside && <span aria-hidden className="absolute left-[5px] top-[20px] w-[17px] h-px bg-[var(--border)]" />}
      <span aria-hidden className={`absolute rounded-full ${small ? `${beside ? 'left-[25px]' : 'left-[3px]'} top-[18px] w-[5px] h-[5px] bg-[var(--text-faint)]` : `${beside ? 'left-[22px]' : 'left-0'} top-[15px] w-[11px] h-[11px] border-2 ${beside ? 'border-[var(--text-dim)] bg-[var(--bg)]' : mark === 'gap' ? 'border-dashed border-[var(--text-faint)] bg-[var(--bg)]' : 'border-[var(--accent)] bg-[var(--accent)]'}`}`} />
      {children}
    </li>
  )
}
