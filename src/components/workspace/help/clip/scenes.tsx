// What the clips draw: the same line, chips, circles and boxes as the screens,
// taken from their own pieces when they are pieces. An example, and each picture
// says that it is one.

import { CalendarDays, Check, CornerDownLeft, Link2, Plus, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import { StateIcon } from '../../work/parts'
import { Avatar } from '../../work/People'
import { during, H, type Scene } from './Clip'

type C = (text: string) => string
const card = 'rounded-[9px] border border-[var(--border)] bg-[var(--surface)]', soft = 'bg-[color-mix(in_srgb,var(--accent)_14%,transparent)]'
const Finger = ({ show }: { show: boolean }) => <span className={`absolute inset-0 m-auto w-[22px] h-[22px] rounded-full bg-[var(--accent)] transition-opacity duration-150 ${show ? 'opacity-25' : 'opacity-0'}`} />

export function workScene(c: C): Scene {
  const title = c('Check the slab'), day = c('tomorrow'), line = [title, day, 'Ana'].join(' ')
  const Row = ({ text, when, who, done, press }: { text: string; when: string; who: string; done?: boolean; press?: boolean }) => (
    <span className="flex items-center gap-2 h-[38px] border-b border-[var(--border)]">
      <span className="relative grid place-items-center w-[24px] h-[24px]"><StateIcon item={{ state: done ? 'done' : 'open', kind: 'task' }} size={16} /><Finger show={!!press} /></span>
      <span className={`flex-1 min-w-0 truncate text-[13px] ${done ? 'text-[var(--text-dim)] line-through' : ''}`}>{text}</span><span className="text-[12px] text-[var(--text-dim)]">{when}</span><Avatar id={who} size={22} />
    </span>)
  return { long: 8000, best: 2900, says: c('One line is written. Its day and its person are understood, and it is in the list. One tap on the circle finishes it.'), draw: (t) => {
    const letters = [...line], n = Math.round(letters.length * during(t, 500, 2300)), kept = t >= 3300, writing = !kept && n > 0, has = letters.slice(0, n).join('')
    const chip = (I: typeof UserRound, text: string, on: boolean): ReactNode => <span className={`inline-flex items-center gap-1.5 h-[24px] rounded-full px-2.5 text-[12px] transition-opacity duration-200 ${soft} ${on ? '' : 'opacity-0'}`}><I size={12} className="text-[var(--accent-text)]" />{text}</span>
    return (
      <span className="block px-4 pt-4" style={{ height: H }}>
        <span className={`flex items-center h-[40px] pl-3 pr-1.5 gap-2 ${card} ${writing ? '!border-[var(--accent)]' : ''}`}>
          <Plus size={16} className="shrink-0 text-[var(--text-dim)]" /><span className="flex-1 min-w-0 truncate text-[14px]">{writing ? has : ''}{writing && <span className="inline-block w-px h-[15px] ml-px align-[-2px] bg-[var(--text)]" />}</span>
          {writing && <span className={`relative grid place-items-center w-[28px] h-[28px] rounded-[7px] bg-[var(--accent)] text-[var(--accent-contrast)] ${t > 3000 ? 'brightness-75' : ''}`}><CornerDownLeft size={14} /></span>}
        </span>
        <span className="flex items-center gap-1.5 h-[24px] mt-2">{!kept && <>{chip(CalendarDays, day, has.length >= title.length + 1 + day.length)}{chip(UserRound, 'Ana', n === letters.length)}</>}</span>
        <span className="block mt-2 border-t border-[var(--border)]">
          <span className="block overflow-hidden transition-[max-height,opacity] duration-200" style={{ maxHeight: kept ? 38 : 0, opacity: kept ? 1 : 0 }}><Row text={title} when={day} who="Ana" done={t > 5400} press={t > 5000 && t < 5600} /></span>
          <Row text={c('Order the doors')} when="" who="Marta" />
        </span>
      </span>)
  } }
}

/** What is written, box by box: row, day, hours. */
const BOXES: ReadonlyArray<readonly [number, number, number]> = [[0, 0, 8], [0, 1, 6.5], [1, 1, 1.5], [0, 2, 4], [1, 2, 4], [1, 3, 8]]
const clock = (n: number): string => (n ? `${Math.floor(n)}${n % 1 ? `:${String(Math.round((n % 1) * 60)).padStart(2, '0')}` : ''}` : '')
export function hoursScene(c: C, locale: string): Scene {
  const name = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }), days = Array.from({ length: 5 }, (_, i) => name.format(new Date(Date.UTC(2026, 0, 5 + i)))), cols = { gridTemplateColumns: '78px repeat(5, 36px) 34px' }
  return { long: 7200, best: 5600, says: c('The hours of each day are written in their box, and the total is added up.'), draw: (t) => {
    const n = Math.floor(during(t, 500, 5000) * BOXES.length), its = BOXES.slice(0, n), at = BOXES[n], sum = (f: (b: (typeof BOXES)[number]) => boolean): string => clock(its.filter(f).reduce((s, b) => s + b[2], 0)) || '0'
    return (
      <span className="block px-4 pt-5 text-[12.5px] tabular-nums" style={{ height: H }}>
        <span className="grid items-center gap-x-1 mb-2 text-[11.5px] text-[var(--text-dim)] text-center" style={cols}><span />{days.map((d) => <span key={d}>{d}</span>)}<span /></span>
        {[c('School'), c('Bridge')].map((p, r) => (
          <span key={r} className="grid items-center gap-x-1 h-[44px] border-t border-[var(--border)]" style={cols}><span className="truncate font-medium">{p}</span>
            {days.map((d, i) => { const b = its.find((x) => x[0] === r && x[1] === i), here = at?.[0] === r && at[1] === i; return <span key={d} className={`grid place-items-center h-[28px] rounded-[7px] border bg-[var(--surface)] ${here ? 'border-[var(--accent)]' : 'border-[var(--border)]'}`}>{b ? clock(b[2]) : ''}</span> })}
            <span className="text-right text-[var(--text-dim)]">{sum((b) => b[0] === r)}</span></span>))}
        <span className="grid items-center gap-x-1 h-[40px] border-t border-[var(--border)] font-semibold" style={cols}><span>{c('Total')}</span>{days.map((d, i) => <span key={d} className="text-center">{its.some((b) => b[1] === i) ? sum((b) => b[1] === i) : ''}</span>)}<span className="text-right">{sum(() => true)}</span></span>
      </span>)
  } }
}

export function sendScene(c: C): Scene {
  return { long: 8000, best: 4300, says: c('A message with a link goes to Ana. She opens it, says “Done”, and her answer comes back.'), draw: (t) => {
    const sent = t > 1300, said = t > 4000, back = t > 5400
    return (
      <span className="flex gap-3 px-4 pt-5" style={{ height: H }}>
        <span className="flex-1 min-w-0">
          <span className="block mb-1.5 text-[11.5px] text-[var(--text-dim)] truncate">{c('Message for Ana')}</span>
          <span className={`block p-2.5 ${card}`}><span className="block text-[12.5px] leading-snug">{c('3 walls without a material')}</span><span className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-[var(--accent-text)]"><Link2 size={13} className="shrink-0" /><span className="h-[5px] w-[84px] rounded-full bg-current opacity-40" /></span></span>
          <span className={`mt-3 flex items-center gap-1.5 px-2.5 py-2 text-[12.5px] transition-opacity duration-300 rounded-[9px] ${soft} ${back ? '' : 'opacity-0'}`}><Check size={14} className="shrink-0 text-[var(--ok)]" />{c('Ana says: done')}</span>
        </span>
        <span className="relative w-[136px] shrink-0 transition-[opacity,transform] duration-300" style={{ opacity: sent ? 1 : 0, transform: sent ? 'none' : 'translateX(-14px)' }}>
          <span className="block mb-1.5 text-[11.5px] text-[var(--text-dim)] truncate">{c('What Ana sees')}</span>
          <span className={`block p-2.5 h-[142px] ${card} !rounded-[13px]`}>
            <span className="block text-[12px] leading-snug">{c('3 walls without a material')}</span>
            <span className={`relative mt-2.5 flex items-center justify-center gap-1 h-[28px] rounded-[7px] border text-[12px] ${said ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]' : 'border-[var(--border-control)]'}`}>{said && <Check size={12} />}{c('Done')}<Finger show={t > 3600 && t < 4100} /></span>
            <span className="mt-1.5 flex items-center justify-center h-[28px] rounded-[7px] border border-[var(--border)] text-[12px] text-[var(--text-dim)]">{c('Not mine')}</span>
          </span>
        </span>
      </span>)
  } }
}
