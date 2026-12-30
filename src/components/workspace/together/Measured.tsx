// Under a problem that was found in a version that is not the last one: which
// one it was, and what is known of it in the one of today. Of what nobody has
// looked for, that nobody has.

import type { Issue } from '../../../lib/workspace/issues/model'
import { measuredIn, nowOf, searchOf, type Measured as Was } from '../../../lib/workspace/issues/measured'
import type { Project } from '../../../lib/workspace/projects/model'
import { useRound } from '../../../lib/workspace/round/store'
import { useClashRun } from '../sections/round/clash/session'
import { useR } from '../sections/round/strings'
import { chainText } from '../sections/round/words'
import { useG } from './strings'

function Says({ i, p, m, className }: { i: Issue; p: Project; m: Was; className: string }) {
  const g = useG(), r = useR(), { run } = useClashRun(p, m.now.id), round = useRound(m.now.id), many = m.last.length > 1 || new Set(p.deliveries.map((d) => d.stream ?? '')).size > 1
  const of = (label: string): string => (many ? [chainText(r, p, { stream: m.stream }), label].filter(Boolean).join(' ') : label), was = of(m.was.label), now = m.now.label
  const x = i.clash ? nowOf(i, m, searchOf(m, [run ?? null]), round === 'loading' ? null : round) : null
  // While it is still being read, nothing is said of whether somebody looked.
  const known = !x ? i.clash && run !== undefined ? g('There is a {{now}}, and there it has not been looked for.', { now }) : g('There is a {{now}} now.', { now })
    : !x.n ? g('In {{now}} the search does not find it any more.', { now })
      : x.one ? (x.moved ? x.name ? g('In {{now}} “{{what}}” has moved and crosses {{n}}.', { now, what: x.name, n: x.n }) : g('In {{now}} it has moved and crosses {{n}}.', { now, n: x.n }) : g('In {{now}} it crosses {{n}}.', { now, n: x.n }))
        : g('In {{now}} it is still there.', { now })
  return <p role="note" data-testid="measured-in" data-known={x ? 'yes' : 'no'} className={`text-[13px] text-[var(--warn)] [overflow-wrap:anywhere] ${className}`}>{g('Measured in {{was}}.', { was })} {known}</p>
}
export default function Measured({ i, p, className = '' }: { i: Issue; p: Project | undefined; className?: string }) {
  const m = measuredIn(i, p)
  return m && p ? <Says i={i} p={p} m={m} className={className} /> : null
}
