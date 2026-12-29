// A tool in the menu of a phone or a tablet, where nothing can be pointed at
// without pressing it: what it does is seen and read in the line itself.

import { FUNCTIONS, type FunctionId } from './functions'
import { useK } from './strings'
import { FunctionPicture } from './WhatItDoes'

export default function ToolRow({ id, name, href, active, onGo }: { id: FunctionId; name: string; href: string; active: boolean; onGo: () => void }) {
  const k = useK()
  return (
    <a href={href} data-cover-card data-testid="tool-row" aria-current={active ? 'page' : undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); onGo() }}
      className={`flex items-center gap-3.5 px-4 py-2 min-h-[64px] no-underline text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${active ? 'bg-[var(--surface-2)]' : 'hover:bg-[var(--surface-2)]'}`}>
      <span aria-hidden className="contents"><FunctionPicture id={id} small className="w-[80px] shrink-0 rounded-[7px] border border-[var(--border-subtle)]" /></span>
      <span className="min-w-0"><span className={`block text-[14px] ${active ? 'font-semibold' : 'font-medium'} [overflow-wrap:anywhere]`}>{name}</span><span className="block text-[12.5px] leading-[1.35] text-[var(--text-dim)] [overflow-wrap:anywhere]">{k(FUNCTIONS[id].says)}</span></span>
    </a>
  )
}
