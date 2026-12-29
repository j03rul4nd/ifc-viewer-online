// One thing of the job in a list: how it is, what it is, whose and for when.

import { deliveryIn, isLate, isOpen, type Entry } from '../../../../../lib/workspace/work/work-all'
import { whereOf, type Moved } from '../../../../../lib/workspace/build-people/bar'
import type { All } from '../../all-work/data'
import { Finish, kindText } from '../../all-work/pick'
import { useA } from '../../all-work/strings'
import { dayText, useP } from './strings'

export const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
export function Row({ e, all, onOpen, more, moved, looks }: { e: Entry; looks?: boolean; all: All; onOpen: () => void; /** In the place of its day. */ more?: string; /** What the plan has done with it. */ moved?: Moved }) {
  const a = useA(), { lang } = useP(), w = whereOf(e, moved), late = isLate(e, all.today), who = e.who.map(all.name).join(', ')
  return (
    <li className={`flex items-center gap-1 pr-3 ${looks ? 'pl-4' : 'pl-2.5'}`}>
      {looks || deliveryIn(e) ? null : <Finish e={e} all={all} onOpen={onOpen} />}
      <button type="button" onClick={onOpen} className={`min-w-0 flex-1 min-h-[44px] py-1.5 text-left rounded-[6px] ${ring}`}>
        <span className={`block text-[13px] [overflow-wrap:anywhere] ${isOpen(e) ? '' : 'text-[var(--text-dim)]'}`}>{e.title}</span>
        <span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[kindText(a, e.kind, e.as), who, more].filter(Boolean).join(' · ')}{w && !more && <span className={late ? 'text-[var(--danger)] font-medium' : ''}>{' · '}{dayText(w.from, lang)}</span>}</span>
      </button>
    </li>
  )
}
export function Rows({ list, all, onOpen, more, moved, looks }: { looks: boolean; list: readonly Entry[]; all: All; onOpen: (key: string) => void; more?: (e: Entry) => string; moved: (e: Entry) => Moved }) {
  return <ul className="k-rows [--from:52px]">{list.slice(0, 200).map((e) => <Row key={e.key} looks={looks} e={e} all={all} more={more?.(e)} moved={moved(e)} onOpen={() => onOpen(e.key)} />)}</ul>
}
/** A word and what is said of it, in two columns. */
export const Line = ({ label, children }: { label: string; children: React.ReactNode }): JSX.Element => <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-2 px-4 py-[3px] min-h-[44px] sm:min-h-[34px] text-[13px]"><span className="text-[12px] text-[var(--text-dim)]">{label}</span><span className="min-w-0">{children}</span></div>
export const link = `text-left text-[13px] text-[var(--accent-text)] hover:underline underline-offset-4 min-h-[44px] sm:min-h-[28px] rounded-[6px] [overflow-wrap:anywhere] ${ring}`
