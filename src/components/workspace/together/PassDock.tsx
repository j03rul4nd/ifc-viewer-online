// How what was passed goes, and a way to take it back. It covers nothing that
// is being read, and goes away by itself once it has arrived.

import { useEffect } from 'react'
import { X } from 'lucide-react'
import { nameOf, useTogether } from '../../../lib/workspace/live/together'
import { close, leaveIt, retry, startOutbox, takeBack, takeBackSoon, useOutbox, type Going } from '../../../lib/workspace/pass/outbox'
import { useSharing } from '../../../lib/workspace/share/live'
import { outOf, type Out } from '../../../lib/workspace/share/confirmed'
import { andOf, firstName } from './Face'
import { useG, type Gt } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const press = `shrink-0 min-h-[44px] sm:min-h-[28px] px-2 text-[13px] font-medium text-[var(--accent-text)] rounded-[6px] hover:underline underline-offset-2 ${ring}`

function sayOf(g: Gt, x: Going, who: string, named: (l: readonly string[]) => string, out: Out): string {
  const s = x.state, n = x.to.length
  switch (s.is) {
    case 'going': return x.files.length && s.pct ? g('Passing it to {{who}}: {{pct}} %', { who, pct: s.pct }) : g('Passing it to {{who}}…', { who })
    case 'waits': return x.kept ? g('Waiting for the net. It goes to {{who}} by itself.', { who }) : g('Waiting for the net. Do not close this tab: there is no room to keep it here.')
    // What was passed is where the thing is: until the company has it there is nothing there.
    case 'gone': return out !== 'yes' ? g('{{who}} has been told, but it has not gone out from here yet. It goes by itself.', { who }) : n > 1 ? g('{{who}} have it.', { who }) : g('{{who}} has it.', { who })
    case 'taken': return s.kept?.length ? g('Taken back. {{who}} kept a copy, and it stays.', { who: named(s.kept) }) : n > 1 ? (s.opened ? g('Taken back. Somebody had opened it already.') : g('Taken back. Nobody opened it.')) : s.opened ? g('Taken back. {{who}} had opened it already.', { who }) : g('Taken back. {{who}} did not open it.', { who })
    case 'taking': return g('Taking it back from {{who}}…', { who })
    case 'not-taken': return n > 1 ? g('It could not be taken back. They still have it.') : g('It could not be taken back. {{who}} still has it.', { who })
    case 'failed': return s.why === 'no-room' ? g('It did not go: your company has no room left for files.') : s.why === 'too-big' ? g('It did not go: the file is larger than your plan allows.') : s.why === 'away' ? g('It did not go: {{who}} is not in your company any more.', { who }) : g('It did not go: you are not allowed to pass this.')
  }
}

export default function PassDock() {
  const { on } = useTogether(), list = useOutbox()
  useEffect(() => (on ? startOutbox() : undefined), [on])
  if (!list.length) return null
  return (
    <ul data-testid="pass-dock" role="status" aria-live="polite" className="max-sm:[body:has([data-bell-open])_&]:hidden fixed z-[46] inset-x-4 bottom-[calc(72px+var(--dock,0px)+env(safe-area-inset-bottom))] md:inset-x-auto md:right-5 md:bottom-[calc(20px+var(--dock,0px))] md:w-[360px] space-y-2">
      {list.slice(-3).map((x) => <Line key={x.id} x={x} />)}
    </ul>
  )
}
function Line({ x }: { x: Going }) {
  const { mine } = useSharing(), out = x.things.map((t) => outOf(t.thing, mine)).find((o) => o !== 'yes') ?? 'yes'
  const g = useG(), { people } = useTogether(), named = (l: readonly string[]): string => andOf(l.map((id) => firstName(nameOf(id, people)) || g('Somebody')), g('and')), who = named(x.to), bad = x.state.is === 'failed' || x.state.is === 'not-taken', more = x.files.length + x.things.filter((t) => t.title).length - 1, what = x.files[0] ?? x.things[0]?.title ?? x.note
  return (
    <li data-state={x.state.is} className={`rounded-[8px] border bg-[var(--surface)] px-3.5 py-2 shadow-lg ${bad ? 'border-[var(--danger)]' : 'border-[var(--border-control)]'}`}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1"><p className="truncate text-[13px] text-[var(--text-dim)]">{what}{more > 0 ? ` +${more}` : ''}</p><p className="text-[13px] leading-snug">{sayOf(g, x, who, named, out)}</p></div>
        {(x.state.is === 'gone' || x.state.is === 'going' || x.state.is === 'waits') && <button type="button" className={press} onClick={() => { if (x.state.is === 'gone') takeBackSoon(x); else void takeBack(x.id) }}>{x.state.is === 'gone' ? g('Take back') : g('Do not pass it')}</button>}
        {x.state.is === 'taking' && <button type="button" className={press} onClick={() => leaveIt(x.id)}>{g('Undo')}</button>}
        {x.state.is === 'not-taken' && <button type="button" className={press} onClick={() => void takeBack(x.id)}>{g('Try again')}</button>}
        {x.state.is === 'failed' && <button type="button" className={press} onClick={() => retry(x.id)}>{g('Try again')}</button>}
        {x.state.is !== 'going' && x.state.is !== 'waits' && x.state.is !== 'taking' && <button type="button" aria-label={g('Close')} onClick={() => { if (x.state.is === 'failed') void takeBack(x.id).then(() => close(x.id)); else close(x.id) }} className={`shrink-0 -mr-2 grid h-[44px] w-[44px] sm:h-[28px] sm:w-[28px] place-items-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] ${ring}`}><X aria-hidden size={15} /></button>}
      </div>
      {x.state.is === 'going' && x.files.length > 0 && <div aria-hidden className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full bg-[var(--accent)] motion-safe:transition-[width]" style={{ width: `${Math.max(3, x.state.pct)}%` }} /></div>}
    </li>
  )
}
