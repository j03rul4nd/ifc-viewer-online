// At the top of what is open: what a colleague has just done to it, in words.

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { isOver, seenIt, useHappened, type Happened as What } from '../../../lib/workspace/share/happened'
import { leaveTaken, sayInSheet, useTaken } from '../../../lib/workspace/share/taken'
import { dueText } from '../dates'
import { usePlace } from './bits'
import { firstName } from './Face'
import { useG, type Gt } from './strings'

export function happenedText(g: Gt, x: What): string {
  const v = { who: firstName(x.by) || g('Somebody') }
  switch (x.field) {
    case 'state': return isOver(x.to) ? g('{{who}} has finished it.', v) : isOver(x.was) ? g('{{who}} has opened it again.', v) : g('{{who}} has moved it to another state.', v)
    case 'due': return !x.to ? g('{{who}} took its day off. It was {{day}}.', { ...v, day: dueText(x.was) }) : g('{{who}} put it for {{day}}.', { ...v, day: dueText(x.to) })
    case 'who': return g('{{who}} has changed who has it.', v)
    case 'title': return g('{{who}} changed its title. Before: “{{was}}”.', { ...v, was: x.was })
    default: return g('{{who}} changed its description.', v)
  }
}
export default function Happened({ thing, but, className = '' }: { thing: string | null; /** Said already beside it, with its words (./YoursGone). */ but?: ReadonlyArray<What['field']>; className?: string }) {
  const g = useG(), [since, setSince] = useState(() => Date.now()), [of, setOf] = useState(thing), l = useHappened(thing, since).filter((x) => !but?.includes(x.field))
  if (of !== thing) { setOf(thing); setSince(Date.now()) }
  useEffect(() => () => { if (thing) seenIt(thing) }, [thing])
  // Moved to another project while it is open here: said in it, and not over what is being written.
  const key = thing?.replace('|', '-') ?? '', went = useTaken().find((x) => x.to && x.key === key), place = usePlace(); useEffect(() => (key ? sayInSheet(key) : undefined), [key])
  if ((!l.length && !went) || !thing) return null
  return (
    <div role="status" data-testid="happened" className={`flex items-start gap-2 rounded-[8px] bg-[var(--surface-2)] pl-3 text-[13px] ${className}`}>
      <div className="min-w-0 flex-1 py-2 [overflow-wrap:anywhere]">{went && <p data-went={went.to}>{g('{{who}} moved “{{what}}” to {{project}}.', { who: firstName(went.by) || g('Somebody'), what: went.title, project: place(went.to!) || '?' })}</p>}{l.map((x) => <p key={x.field}>{happenedText(g, x)}</p>)}</div>
      <button type="button" onClick={() => { seenIt(thing); if (went) leaveTaken(went) }} aria-label={g('Understood')} title={g('Understood')} className="grid h-[44px] w-[44px] shrink-0 place-items-center rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] sm:h-[34px] sm:w-[34px]"><X aria-hidden size={15} /></button>
    </div>
  )
}
