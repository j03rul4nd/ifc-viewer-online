// What the line says that is not sure, to press; and what it says that is not
// taken, with why. Nothing that was written goes away without a word.

import { CalendarDays, Clock, Flag, FolderClosed, Info, Repeat2, UserRound } from 'lucide-react'
import type { Note, Part, Understood } from '../../../../lib/workspace/suggest/understand'
import { dueText } from '../../dates'
import { hoursText, spanText } from '../../hours/data'
import { useH } from '../../hours/strings'
import { everyText } from './Every'
import { Hint, pill } from './Hint'
import { useA, type At } from './strings'

/** The day, or the first and the last; with its words when it was worked out from them: "Wed, 30 Dec · before thursday". */
export const partDays = (d: { day: string; start?: string; made?: string }): string => [d.start ? spanText(d.start, d.day) : dueText(d.day), d.made].filter(Boolean).join(' · ')
const noteText = (a: At, { why, said }: Note): string => (why === 'none' ? a('“{{said}}” does not exist', { said }) : why === 'which' ? a('“{{said}}”: which day?', { said }) : why === 'past' ? a('“{{said}}” is already past', { said }) : why === 'turn' ? a('“{{said}}” does not repeat by itself', { said }) : a('“{{said}}” stays in the title', { said }))

export function Asks({ u, person, project, not, onPick }: { u: Understood; person: (id: string) => string; project: (id: string) => string; /** What was already chosen by hand. */ not?: ReadonlySet<Part['kind']>; onPick: (id: string) => void }) {
  const a = useA(), h = useH()
  return <>
    {u.asks.filter((p) => !not?.has(p.kind)).map((p) => {
      const on = (): void => onPick(p.id)
      if (p.kind === 'who') return <Hint key={p.id} icon={UserRound} text={a('Give it to {{name}}', { name: person(p.who) })} onClick={on} />
      if (p.kind === 'day') return <Hint key={p.id} icon={CalendarDays} text={a('{{name}}?', { name: partDays(p) })} onClick={on} />
      if (p.kind === 'hours') return <Hint key={p.id} icon={Clock} text={p.inDays ? `${p.inDays}: ${hoursText(h, p.hours)}` : a('It takes {{n}}', { n: hoursText(h, p.hours) })} onClick={on} />
      if (p.kind === 'project') return <Hint key={p.id} icon={FolderClosed} text={a('{{name}}?', { name: project(p.project) })} onClick={on} />
      if (p.kind === 'every') return <Hint key={p.id} icon={Repeat2} text={a('{{name}}?', { name: everyText(a, p.every) })} onClick={on} />
      return p.kind === 'high' ? <Hint key={p.id} icon={Flag} text={a('{{name}}?', { name: a('Urgent') })} onClick={on} /> : null
    })}
    {u.notes.map((n) => <span key={n.said} data-note={n.why} className={`${pill} !h-auto min-h-[28px] text-[var(--text-dim)] [overflow-wrap:anywhere]`}><Info aria-hidden size={13} className="shrink-0" />{noteText(a, n)}</span>)}
  </>
}
