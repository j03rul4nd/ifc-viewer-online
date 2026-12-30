// The days with something, the newest first. It is the line of history with all
// the kinds of the project: pressing a day goes to it.

import { useState } from 'react'
import type { Kind } from '../../../../lib/workspace/memory/data'
import { daysOf, type Happened } from '../../../../lib/workspace/memory/happened'
import { wsLocale } from '../../i18n'
import { fmtInt } from '../../ui'
import Stop from '../round/history/Stop'
import { useD } from './strings'
import { dateText, GROUPS, groupText, KINDS_OF, sumText, type Group } from './words'

const PAGE = 14
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'

export default function Line({ h, day, off, kinds, onOff, onDay }: { h: Happened; day: string; off: ReadonlySet<Group>; /** The ones that are on. */ kinds: readonly Kind[]; onOff: (g: Group) => void; onDay: (day: string) => void }) {
  const w = useD(), { t } = w, lang = wsLocale(), days = daysOf(h, kinds), has = GROUPS.filter((g) => h.things.some((x) => KINDS_OF[g].includes(x.kind))), [n, setN] = useState(PAGE)
  // The day on the screen is always in the list.
  const at = days.findIndex((x) => x.day === day), end = Math.max(n, at + 3), shown = days.slice(0, end)
  return (
    <nav aria-label={t('Days with something')} data-testid="day-line">
      <h2 className="text-[15px] font-medium">{t('Days with something')}</h2>
      {has.length > 1 && <div role="group" aria-label={t('What the line shows')} className="mt-2.5 flex flex-wrap gap-1.5">
        {has.map((g) => <button key={g} type="button" aria-pressed={!off.has(g)} onClick={() => onOff(g)} className={`min-h-[44px] sm:min-h-[28px] px-2.5 rounded-full border text-[12.5px] ${off.has(g) ? 'border-[var(--border)] text-[var(--text-dim)] line-through' : 'border-[var(--border-control)] bg-[var(--surface-2)]'} ${ring}`}>{groupText(w, g)}</button>)}
      </div>}
      {!days.length && <p className="mt-3 text-[13.5px] text-[var(--text-dim)]">{t('Nothing of what is turned on.')}</p>}
      <ol className="mt-1">
        {shown.map((x, k) => (
          <Stop key={x.day} mark={x.day === day ? 'full' : 'small'} last={k === shown.length - 1}>
            <button type="button" aria-current={x.day === day ? 'date' : undefined} onClick={() => onDay(x.day)} className={`block w-full text-left min-h-[44px] pt-2.5 pb-1.5 rounded-[6px] ${ring}`}>
              <span className={`block text-[14px] ${x.day === day ? 'font-semibold' : ''}`}>{dateText(x.day, lang)}</span>
              <span className="block text-[12.5px] leading-snug text-[var(--text-dim)] [overflow-wrap:anywhere]">{sumText(w, x.things)}</span>
            </button>
          </Stop>
        ))}
      </ol>
      {days.length > end && <button type="button" onClick={() => setN(end + PAGE * 3)} className={`ml-7 min-h-[44px] sm:min-h-[32px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] ${ring}`}>{t('Show more ({{n}})', { n: fmtInt(days.length - end) })}</button>}
    </nav>
  )
}
