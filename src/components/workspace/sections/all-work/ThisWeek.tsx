// In Today, under what waits: what is for the next seven days, of everybody.
// What is late is said above, and is not said again here.

import { addDays, counts, isOpen, ME, type Entry } from '../../../../lib/workspace/work/work-all'
import { dueText as dayText } from '../../dates'
import { wsLocale } from '../../i18n'
import { fmtInt } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import { many, useR } from '../round/strings'
import { asideText } from '../round/words'
import { useAll } from './data'
import { ring } from './pick'
import { useA } from './strings'

const FEW = 5
/** What is for today and the six days after, the nearest first; of one day, mine first. */
export const ofTheWeek = (l: readonly Entry[], today: string): Entry[] => { const end = addDays(today, 6); return l.filter((e) => isOpen(e) && e.due >= today && e.due <= end).sort((x, y) => (x.due < y.due ? -1 : x.due > y.due ? 1 : Number(y.who.includes(ME)) - Number(x.who.includes(ME)))) }

export default function ThisWeek({ className = '' }: { className?: string }): JSX.Element | null {
  const a = useA(), r = useR(), all = useAll(), open = all.entries.filter(isOpen), n = open.filter(counts).length
  if (!all.ready || !open.length) return null
  const week = ofTheWeek(open, all.today)
  return (
    <section aria-labelledby="this-week" data-testid="this-week" className={className}>
      <h2 id="this-week" className="mb-1 text-[15px] font-semibold">{week.length ? a('This week') : a('Work')}</h2>
      {week.length > 0 && <ul className="k-rows [--from:96px] m-0 p-0 list-none max-w-[720px]">{week.slice(0, FEW).map((e) => (
        <li key={e.key}><button type="button" onClick={() => openWorkspace(`work?mine=0&open=${encodeURIComponent(e.key)}`)} className={`group w-full min-h-[44px] py-2 flex items-baseline gap-3 text-left text-[13px] rounded-[6px] ${ring}`}>
          <span className="shrink-0 w-[84px] text-[13px] text-[var(--text-dim)]">{dayText(e.due)}</span>
          <span className="flex-1 min-w-0 [overflow-wrap:anywhere]"><span className="group-hover:underline underline-offset-2">{e.title}</span>{e.project && <span className="text-[13px] text-[var(--text-dim)]"> · {[e.project, e.aside && asideText(r, all.projects.find((p) => p.id === e.projectId)!, e.aside)].filter(Boolean).join(' · ')}</span>}</span>
          <span className="shrink-0 max-w-[34%] truncate text-[13px] text-[var(--text-dim)]">{e.who.length ? e.who.map((w) => (w === ME ? a('Me') : all.name(w))).join(', ') : a('Nobody')}</span>
        </button></li>))}</ul>}
      <button type="button" onClick={() => openWorkspace('work?mine=0')} className={`mt-1.5 min-h-[44px] sm:min-h-[28px] text-left text-[13px] text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[6px] ${ring}`}>{many(a('See the open thing/See the {{n}} open things'), n || open.length, wsLocale(), { n: fmtInt(n || open.length) })}</button>
    </section>
  )
}
