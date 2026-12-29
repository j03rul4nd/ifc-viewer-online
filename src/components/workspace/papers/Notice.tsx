// What was just done, at the foot of the page, with its Undo. It stays until
// something else is done: an Undo that goes away while one reads it is no use.

import { X } from 'lucide-react'
import type { Acts } from './acts'
import { useY } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export default function Notice({ acts: { said, bad, undo, say } }: { acts: Acts }) {
  const y = useY()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[45] flex justify-center px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      <div role={bad ? 'alert' : 'status'} data-testid="documents-said" className={said || bad ? `pointer-events-auto flex max-w-[620px] items-center gap-3 rounded-[12px] bg-[var(--surface)] py-1.5 pl-4 pr-1.5 text-[13px] shadow-[var(--float)] ${bad ? 'text-[var(--danger)]' : ''}` : ''}>
        {(said || bad) && <><span className="min-w-0 [overflow-wrap:anywhere]">{bad || said?.text}</span>
          {said?.undo && <button type="button" onClick={undo} className={`shrink-0 rounded-[6px] px-2 min-h-[44px] sm:min-h-[28px] font-medium text-[var(--accent-text)] hover:underline ${ring}`}>{y('Undo')}</button>}
          <button type="button" aria-label={y('Close')} onClick={() => say(null)} className={`grid h-[44px] w-[44px] sm:h-[28px] sm:w-[28px] shrink-0 place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] ${ring}`}><X aria-hidden size={14} /></button></>}
      </div></div>
  )
}
