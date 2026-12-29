// The week of a person: their lines by days. With room it is a table; on a phone,
// a list of days with the lines of the one that is open. Every cell is saved when
// it is left, and what was there before can be brought back.

import { useMemo, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { book, DAY, sayFirm, type Put } from '../../../lib/workspace/hours/book'
import { weekDays } from '../../../lib/workspace/hours/period'
import { booked } from '../../../lib/workspace/hours/took'
import { has, lineId, linesOf, sameAsLast, type Line, type WeekOf } from '../../../lib/workspace/hours/week'
import { personKey } from '../../../lib/workspace/round-send/person'
import { NO_PROJECT } from '../../../lib/workspace/work/extra'
import { addDays } from '../../../lib/workspace/work/work-all'
import { PersonField } from '../sections/issues/shared'
import { canUndo, type All } from '../sections/all-work/data'
import { Field, inputClass, Primary, Quiet } from '../ui'
import AddLine from './AddLine'
import Cell from './Cell'
import { dayName, headName, hoursText, link, noText, ring, spanText, type Hours, type Place } from './data'
import { mayChange } from '../../../lib/workspace/live/together'
import { LookOnly, useMay } from '../together/may'
import { useG } from '../together/strings'
import { useH } from './strings'
import { useWide } from './useWide'
import Who from './Who'

const tap = '!h-[44px] sm:!h-[34px]', step = `w-[44px] h-[44px] sm:w-[34px] sm:h-[34px] grid place-items-center rounded-[8px] border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`

export default function Week({ all, hours, at, go }: { all: All; hours: Hours; at: Place; go: (p: Partial<Place>, step?: boolean) => void }) {
  const h = useH(), g = useG(), wide = useWide(), [askName] = useState(() => !all.me), day = at.day || all.today, days = weekDays(day), mine = !at.who || personKey(at.who) === personKey(all.me), who = mine ? all.me : at.who
  // A line is added for who is in sight: with another person, or another week, it is not there.
  const here = `${personKey(who)}|${days[0]}`, [more, setMore] = useState<{ of: string; list: Array<{ project: string; thing: string }> }>({ of: here, list: [] }), [bad, setBad] = useState<ReadonlyMap<string, string>>(new Map()), [sel, setSel] = useState<{ line: string; day: string } | null>(null), [opened, setOpened] = useState<string | null>(null)
  const w: WeekOf = { who, mine, bookings: hours.bookings, entries: all.by, projects: hours.projects, day, today: all.today }
  const asked = at.thing && all.by.get(at.thing), added = [...(more.of === here ? more.list : []), ...(asked ? [{ project: asked.projectId || NO_PROJECT, thing: asked.key }] : [])]
  const lines = linesOf(w, added), same = useMemo(() => sameAsLast(w), [who, mine, hours.bookings, all.by, day, all.today]) // eslint-disable-line react-hooks/exhaustive-deps
  const still = [...new Set(lines.flatMap((l) => (mayChange(l.project) ? [] : [l.project])))], sum = (d: string): number => lines.reduce((n, l) => n + (l.hours[d] ?? 0), 0), total = days.reduce((n, d) => n + sum(d), 0), titleOf = (l: Line): string => l.title || (l.thing ? h('A task that is not here any more') : l.project === NO_PROJECT ? h('Of no project') : hours.name(l.project)), subOf = (l: Line): string => (l.thing ? hours.name(l.project) : l.project === NO_PROJECT ? '' : h('Without a task'))
  useMay(undefined) // What they may do can change while the page is open.
  /** What somebody else put, and what this person had said before it. */
  const turned = (b: Hours['bookings'][number]): string => { const day = [dayName(b.day), b.title || hours.name(b.home)].filter(Boolean).join(', '), was = b.turns.filter((x) => x.by && personKey(x.by) === personKey(who)).pop()?.hours; return was !== undefined && was !== b.hours ? h('{{day}}: {{n}}, and it was {{was}}.', { day, n: hoursText(h, b.hours), was: hoursText(h, was) }) : `${day}: ${hoursText(h, b.hours)}.` }
  const put = async (puts: Put[], text: string): Promise<string> => {
    const r = await book(who, all.me || who, puts, { projects: all.projects.map((p) => p.id), today: all.today })
    if (!r.ok) return noText(h, r)
    if (mine) booked()
    if (r.undo && text) all.say(text, r.undo); else if (r.undo) canUndo(r.undo)
    return ''
  }
  const cell = (l: Line, d: string, spot: string, className: string): ReactNode => {
    const was = l.hours[d] ?? 0, key = `${here}|${l.id}|${d}`
    return <Cell key={key} kept={`hours:${key}`} at={spot} className={className} value={was} off={d > all.today && !was} still={!mayChange(l.project)} label={`${[titleOf(l), subOf(l)].filter(Boolean).join(', ')}, ${dayName(d)}`} onFocus={() => setSel({ line: l.id, day: d })}
      onBad={(t) => setBad((m) => { if (!t && !m.has(key)) return m; const n = new Map(m); if (t) n.set(key, t); else n.delete(key); return n })}
      // A new number is seen in its place. What took the place of another is said, with the way back.
      onSave={(n) => put([{ day: d, project: l.project, thing: l.thing, ...(l.thing && l.title ? { title: l.title } : {}), hours: n }], was ? h('{{day}}: {{n}}, and it was {{was}}.', { day: dayName(d), n: hoursText(h, n), was: hoursText(h, was) }) : '')} />
  }
  const over = (d: string): ReactNode => (sum(d) > DAY ? <span className="block text-[12px] font-normal text-[var(--danger)]">{h('More than a day has')}</span> : null)
  const line = sel && lines.find((l) => l.id === sel.line), noted = line && line.hours[sel.day] && mayChange(line.project) ? line : null, wrong = [...bad].filter(([k]) => k.startsWith(`${here}|`))
  const lastDay = addDays(days[0], -7), past = hours.bookings.filter((b) => personKey(b.who) === personKey(who)), empty = mine && days.includes(all.today) && past.some((b) => b.day < lastDay) && !past.some((b) => b.day >= lastDay && b.day < days[0])
  const firm = hours.firms.get(personKey(who))?.firm ?? '', homes = [...new Set([...past.map((b) => b.home), ...[...all.by.values()].filter((e) => has(e, w)).map((e) => e.projectId || NO_PROJECT)])]
  const copy = async (): Promise<void> => { const why = await put(same.puts, [h('{{n}}, as last week. Look at them.', { n: hoursText(h, same.hours) }), same.left > 0 && h('Finished tasks that were not copied: {{n}}.', { n: same.left })].filter(Boolean).join(' ')); if (why) all.say(why, null, true) }
  const open = opened && days.includes(opened) ? opened : opened === '' ? '' : days.includes(all.today) ? all.today : days[0]
  return (
    <div data-testid="hours-week">
      {askName && <div className="mb-4 max-w-[320px]"><PersonField me={all.me} setMe={all.setMe} /></div>}
      <div className="mb-4 flex flex-wrap items-end gap-x-4 gap-y-3">
        <Who all={all} hours={hours} who={mine ? '' : at.who} onWho={(x, f) => { go({ who: x, thing: '' }, true); if (f) void sayFirm(x, f, all.me || x, []) }} />
        {!mine && <Field label={h('Company')} help="hours-company" className="w-full sm:w-[200px]"><input key={`${who}|${firm}`} list="hours-companies" defaultValue={firm} maxLength={120} placeholder={h('Your team')} className={inputClass} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
          onBlur={(e) => { const x = e.target.value.trim(); if (x !== firm) void sayFirm(who, x, all.me || who, homes).then((undo) => all.say(!undo ? noText(h, { why: 'full' }) : x ? h('{{who}} is of {{firm}}.', { who, firm: x }) : h('{{who}} is of your team.', { who }), undo, !undo)) }} /></Field>}
        <datalist id="hours-companies">{[...new Set([...hours.firms.values()].map((f) => f.firm))].map((f) => <option key={f} value={f} />)}</datalist>
        <div className="flex items-center gap-2" role="group" aria-label={h('Week')}>
          <button type="button" aria-label={h('The week before')} onClick={() => go({ day: addDays(day, -7), thing: '' })} className={step}><ChevronLeft aria-hidden size={16} /></button>
          <span aria-live="polite" className="text-[14px] font-medium tabular-nums">{spanText(days[0], days[6])}</span>
          <button type="button" aria-label={h('The week after')} disabled={days[6] >= all.today} onClick={() => go({ day: addDays(day, 7), thing: '' })} className={`${step} disabled:opacity-40`}><ChevronRight aria-hidden size={16} /></button>
          {!days.includes(all.today) && <Quiet className={tap} onClick={() => go({ day: '', thing: '' })}>{h('This week')}</Quiet>}
        </div>
      </div>
      {!who ? <p className="text-[14px]">{h('Write your name, and your week will be here.')}</p> : <>
        {empty && <p className="mb-4 text-[14px]">{h('You have no hours last week.')} <button type="button" className={`min-h-[44px] sm:min-h-0 ${link}`} onClick={() => go({ day: lastDay, thing: '' })}>{h('Go to last week')}</button></p>}
        {same.puts.length > 0 && same.puts.every((x) => mayChange(x.project)) && <div className="mb-4">{total ? <Quiet className={tap} onClick={() => void copy()}>{h('The same as last week')}</Quiet> : <Primary className={tap} onClick={() => void copy()}>{h('The same as last week')}</Primary>}</div>}
        {still.map((p) => <div key={p} data-testid="hours-still" className="mb-3"><p className="text-[13px] font-medium">{hours.name(p)}</p><LookOnly project={p} thing="" /></div>)}
        {!lines.length ? <p className="text-[14px]">{h('Choose what the hours are of.')}</p> : wide ? (
          <table data-cells className="w-full border-collapse text-[13px]">
            <thead><tr><th scope="col" className="sr-only">{h('What')}</th>{days.map((d) => <th key={d} scope="col" aria-current={d === all.today ? 'date' : undefined} className={`w-[72px] pb-2 px-1 text-center ${d === all.today ? 'font-semibold text-[var(--text)]' : 'font-normal text-[var(--text-dim)]'}`}>{headName(d)}</th>)}<th scope="col" className="w-[72px] pb-2 pl-3 text-right font-normal text-[var(--text-dim)]">{h('Total')}</th></tr></thead>
            <tbody>{lines.map((l, r) => <tr key={l.id}>
              <th scope="row" className="py-1.5 pr-4 text-left font-normal [overflow-wrap:anywhere]"><span className="block text-[14px]">{titleOf(l)}</span><span className="block text-[12px] text-[var(--text-dim)]">{subOf(l)}</span></th>
              {days.map((d, c) => <td key={d} className="p-1">{cell(l, d, `${r}:${c}`, 'w-full')}</td>)}
              <td className="pl-3 text-right tabular-nums text-[var(--text-dim)]">{hoursText(h, days.reduce((n, d) => n + (l.hours[d] ?? 0), 0))}</td></tr>)}</tbody>
            <tfoot><tr><th scope="row" className="pt-2 text-left font-normal text-[var(--text-dim)]">{h('Total')}</th>{days.map((d) => <td key={d} className="pt-2 px-1 text-center align-top tabular-nums">{sum(d) > 0 && hoursText(h, sum(d))}{over(d)}</td>)}<td data-testid="hours-total" className="pt-2 pl-3 text-right align-top text-[15px] font-semibold tabular-nums">{hoursText(h, total)}</td></tr></tfoot>
          </table>
        ) : <>
          <ul data-testid="hours-days">{days.map((d) => { const isOpen = d === open, off = d > all.today && !sum(d); return (
            <li key={d} className="border-b border-[var(--border)]">
              <button type="button" disabled={off} aria-expanded={isOpen} aria-current={d === all.today ? 'date' : undefined} onClick={() => setOpened(isOpen ? '' : d)} className={`w-full min-h-[48px] flex items-center justify-between gap-3 text-left text-[15px] disabled:opacity-40 ${d === all.today ? 'font-semibold' : ''} ${ring}`}><span>{dayName(d)}</span><span className="tabular-nums text-right">{sum(d) > 0 ? hoursText(h, sum(d)) : ''}{over(d)}</span></button>
              {isOpen && !off && <ul data-cells className="pb-3">{lines.map((l, r) => <li key={l.id} className="py-1 flex items-center justify-between gap-3"><span className="min-w-0 [overflow-wrap:anywhere]"><span className="block text-[14px]">{titleOf(l)}</span><span className="block text-[12.5px] text-[var(--text-dim)]">{subOf(l)}</span></span>{cell(l, d, `${r}:0`, 'w-[76px] shrink-0')}</li>)}</ul>}
            </li>) })}</ul>
          <p data-testid="hours-total" className="mt-3 flex justify-between text-[15px] font-semibold"><span>{h('Total')}</span><span className="tabular-nums">{hoursText(h, total)}</span></p>
        </>}
        <div data-testid="hours-by-others" className="empty:hidden mt-3 text-[13px] text-[var(--text-dim)]">{hours.bookings.filter((b) => days.includes(b.day) && personKey(b.who) === personKey(who) && b.by.trim() && personKey(b.by) !== personKey(who)).slice(0, 8).map((b) => <p key={`${b.home}|${b.day}|${b.thing}`}>{turned(b)} {g('{{who}} changed it', { who: b.by })}</p>)}</div>
        <div role="alert" className="empty:hidden mt-3 text-[13.5px] text-[var(--danger)]">{wrong.map(([k, t]) => <p key={k}>{dayName(k.slice(k.lastIndexOf('|') + 1))}: {t}</p>)}</div>
        {noted && <label key={`${noted.id}|${sel!.day}`} className="mt-4 block max-w-[520px] text-[12.5px] text-[var(--text-dim)]">{h('Note for {{day}}, {{what}}', { day: dayName(sel!.day), what: titleOf(noted) })}
          <input defaultValue={noted.notes[sel!.day] ?? ''} maxLength={500} className={`${inputClass} mt-1`} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} onBlur={(e) => { const note = e.target.value.trim(); if (note !== (noted.notes[sel!.day] ?? '')) void put([{ day: sel!.day, project: noted.project, thing: noted.thing, note }], h('The note is saved.')).then((why) => { if (why) all.say(why, null, true) }) }} /></label>}
        <AddLine all={all} hours={hours} has={(p, t) => lines.some((l) => l.id === lineId(p, t))} mine={(e) => has(e, w)} onAdd={(project, thing) => setMore({ of: here, list: [...(more.of === here ? more.list : []), { project, thing }] })} />
      </>}
    </div>
  )
}
