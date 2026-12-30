// "How long did it take?", inside the notice that says that something is finished.
// One tap and it is booked today. Not answering costs nothing, and after three
// times it is not asked any more (lib/workspace/hours/took).

import { useEffect, useRef, useState } from 'react'
import { book, dayTotal } from '../../../lib/workspace/hours/book'
import { readHours } from '../../../lib/workspace/hours/period'
import { booked, choicesFor, ignored, stillAsks } from '../../../lib/workspace/hours/took'
import { personKey } from '../../../lib/workspace/round-send/person'
import { extrasProject, ME, type Entry } from '../../../lib/workspace/work/work-all'
import { mayChange } from '../../../lib/workspace/live/together'
import { NO_PROJECT } from '../../../lib/workspace/work/extra'
import type { All } from '../sections/all-work/data'
import { openWorkspace } from '../sections/MyChecklist'
import { hoursText, noText, ring, useHours, writeHoursPlace } from './data'
import { useH } from './strings'

/** Asked and not answered yet. The notice can be drawn again without having been ignored. */
const waiting = new Map<string, ReturnType<typeof setTimeout>>()

export interface TookProps {
  /** What was just finished. */
  entry: Entry
  all: Pick<All, 'me' | 'today' | 'by' | 'projects' | 'say' | 'name'>
  /** Somebody is writing: the notice must not go away by itself. */
  onHold?: () => void
}
export default function Took({ entry, all, onHold }: TookProps) {
  const h = useH(), hours = useHours(all), [asks] = useState(stillAsks), [open, setOpen] = useState(false), [text, setText] = useState(''), [why, setWhy] = useState(''), [far, setFar] = useState(false), answered = useRef(false)
  // Of one alone: with two, whose hours they are is not known. In a small company who closes it is often who writes the hours of the others.
  const mine = !entry.who.length || entry.who.includes(ME), who = mine ? all.me : entry.who.length === 1 ? all.name(entry.who[0]) : '', show = asks && mayChange(entry.projectId || NO_PROJECT) && hours.ready && !hours.failed && !!all.me && !!who
  useEffect(() => {
    if (!show) return
    const k = entry.key; clearTimeout(waiting.get(k)); waiting.delete(k)
    return () => { if (!answered.current) waiting.set(k, setTimeout(() => { waiting.delete(k); ignored() }, 0)) }
  }, [show, entry.key])
  // The phone puts the page away without asking: what is written and right goes in before.
  const last = useRef<(() => void) | null>(null)
  useEffect(() => { const away = (): void => { if (document.visibilityState === 'hidden') last.current?.() }; document.addEventListener('visibilitychange', away); return () => document.removeEventListener('visibilitychange', away) }, [])
  if (!show) return null
  const { list, had } = choicesFor(entry, all.by, hours.bookings, who), round = !list.length && !had ? [0.5, 1, 2, 4] : [], write = open || (!list.length && !round.length)
  const take = async (total: number): Promise<void> => {
    if (total <= had) { setWhy(had ? h('{{n}} are already in it. To take some off, open the week.', { n: hoursText(h, had) }) : h('Write only the hours, like 1.5 or 1:30.')); setFar(had > 0); return }
    const me = personKey(who), now = hours.bookings.reduce((n, b) => (b.thing === entry.key && b.day === all.today && personKey(b.who) === me ? n + b.hours : n), 0)
    const r = await book(who, all.me, [{ day: all.today, project: extrasProject(entry), thing: entry.key, title: entry.title, hours: now + total - had }], { projects: all.projects.map((p) => p.id), today: all.today })
    if (!r.ok) { setFar(r.why === 'day'); setWhy(r.why === 'day' ? mine && dayTotal(hours.bookings, who, all.today) > 0 ? h('It does not fit in today, with what you already have. Put it by days.') : h('It does not fit in one day. Put it by days.') : noText(h, r)); onHold?.(); return }
    answered.current = true; booked()
    all.say(mine ? h('“{{title}}”: {{n}} today.', { title: entry.title, n: hoursText(h, total - had) }) : h('“{{title}}”: {{n}} today, of {{who}}.', { title: entry.title, n: hoursText(h, total - had), who }), r.undo)
  }
  const typed = (): void => { const r = readHours(text); if (r.ok) void take(r.hours); else setWhy(r.why === 'step' ? h('In quarters of an hour: 1.25, 1.5 or 1.75.') : r.why === 'day' ? h('It does not fit in one day. Put it by days.') : h('Write only the hours, like 1.5 or 1:30.')); if (!r.ok) setFar(r.why === 'day') }
  last.current = (): void => { if (!answered.current && readHours(text).ok) typed() }
  const ask = mine ? (had ? h('How long did it take in all?') : h('How long did it take?')) : had ? h('How long did it take {{who}} in all?', { who }) : h('How long did it take {{who}}?', { who })
  const button = `min-h-[44px] sm:min-h-[30px] px-2.5 rounded-[8px] border border-[var(--border-control)] text-[13px] hover:bg-[var(--surface-2)] ${ring}`
  return (
    <div data-testid="took" role="group" aria-label={ask} className="mt-1.5">
      <p className="text-[13px]">{ask}{had > 0 && <span className="text-[var(--text-dim)]"> {mine ? h('You already have {{n}} in it.', { n: hoursText(h, had) }) : h('Booked so far: {{n}}.', { n: hoursText(h, had) })}</span>}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        {/* Nothing is known of it: round numbers, that say nothing of how long it should be. */}
        {round.map((n) => <button key={n} type="button" onClick={() => void take(n)} className={`${button} font-medium tabular-nums`}>{hoursText(h, n)}</button>)}
        {list.map((c) => <button key={c.why} type="button" onClick={() => void take(c.hours)} className={button}><span className="font-medium tabular-nums">{hoursText(h, c.hours)}</span> <span className="text-[12px] text-[var(--text-dim)]">{c.why === 'planned' ? h('planned') : h('as {{n}} similar ones', { n: c.n })}</span></button>)}
        {write ? <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); typed() }}>
          <input autoFocus={open} type="text" inputMode="decimal" autoComplete="off" value={text} maxLength={12} aria-label={h('Hours')} aria-invalid={!!why || undefined} placeholder={h('Hours')} onFocus={onHold} onChange={(e) => { setText(e.target.value); setWhy(''); setFar(false) }} className={`h-[44px] sm:h-[30px] w-[84px] px-2 rounded-[8px] border border-[var(--border-control)] bg-transparent text-[13px] tabular-nums ${ring}`} />
          <button type="submit" disabled={!text.trim()} className={`${button} disabled:opacity-50`}>{h('Save')}</button>
        </form> : <button type="button" onClick={() => { setOpen(true); onHold?.() }} className={button}>{h('Another')}</button>}
      </div>
      {why && <p role="alert" className="mt-1.5 text-[13px] text-[var(--danger)]">{why}</p>}
      {far && <button type="button" onClick={() => { answered.current = true; openWorkspace(writeHoursPlace({ totals: false, who: mine ? '' : who, day: all.today, thing: entry.key })) }} className={`mt-1.5 ${button}`}>{h('Open the week')}</button>}
    </div>
  )
}
