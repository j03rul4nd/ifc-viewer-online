// One person, this week and the next: a square for each thing, on the day that it
// is for. A day opens its things. It says when there is a lot and when there is
// nothing; it does not say how good anybody is, and it compares nobody.

import type { DayLoad } from '../../../../lib/workspace/work/days'
import { namedDay } from '../../dates'
import { wsLocale } from '../../i18n'
import { fmtInt } from '../../ui'
import { useSeen } from './strings'

/** More than these are a number: a column taller than the row says no more. */
const TALL = 4
export default function Load({ name, days, today, chosen = '', onPick, className = '' }: { name: string; days: readonly DayLoad[]; today: string; /** The day whose things are open. */ chosen?: string; onPick: (day: string) => void; className?: string }) {
  const { t, many } = useSeen(); if (!days.some((d) => d.list.length)) return null
  const letter = new Intl.DateTimeFormat(wsLocale(), { weekday: 'narrow', timeZone: 'UTC' }), at = (d: string): Date => new Date(`${d}T00:00:00Z`)
  return (
    <div role="group" data-testid="load" aria-label={t('What is for each day: {{name}}', { name })} className={`flex w-full max-w-[420px] ${className}`}>{days.map((d, i) => {
      const n = d.list.length, past = d.day < today, body = <>
        <span aria-hidden className="flex flex-col-reverse items-center gap-[2px] h-10">{n > TALL ? <><span className="w-[8px] h-[8px] bg-[var(--text-dim)]" /><span className="text-[12px] leading-[14px] font-medium tabular-nums">{fmtInt(n)}</span></> : d.list.map((e) => <span key={e.key} className="w-[8px] h-[8px] bg-[var(--text-dim)]" />)}</span>
        <span aria-hidden className={`mt-1 pt-0.5 w-full text-center text-[12px] leading-[16px] border-t ${d.day === today ? 'border-[var(--text)] font-semibold text-[var(--text)]' : `border-[var(--border)] ${past ? 'text-[var(--text-faint)]' : 'text-[var(--text-dim)]'}`}`}>{letter.format(at(d.day))}</span></>
      const cell = `flex-1 min-w-0 flex flex-col items-center ${i && days[i - 1].week !== d.week ? 'ml-2 sm:ml-3' : ''}`
      return n ? <button key={d.day} type="button" data-figure={n} data-day={d.day} aria-expanded={chosen === d.day} title={`${namedDay(d.day)}: ${many(t('{{n}} thing/{{n}} things'), n)}`} aria-label={`${namedDay(d.day)}: ${many(t('{{n}} thing/{{n}} things'), n)}`} onClick={() => onPick(d.day)} className={`${cell} rounded-[6px] pt-0.5 hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] ${chosen === d.day ? 'bg-[var(--chosen)]' : ''}`}>{body}</button>
        : <span key={d.day} className={`${cell} pt-0.5`}>{body}</span>
    })}</div>
  )
}
