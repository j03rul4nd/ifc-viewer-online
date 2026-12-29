// Under "who" and "for when" of any form that makes or gives an issue: what is
// usual here, one press away. It says nothing without three cases, and it is
// never put in by itself.

import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, UserRound } from 'lucide-react'
import { ME, entriesOf, today } from '../../../../lib/workspace/work/work-all'
import { noExtras } from '../../../../lib/workspace/work/extra'
import type { Issue } from '../../../../lib/workspace/issues/model'
import { useIssues } from '../../../../lib/workspace/issues/store'
import { dayUsually, whoUsually, type Like } from '../../../../lib/workspace/suggest/history'
import { SUGGEST_EVENT, counted } from '../../../../lib/workspace/suggest/memory'
import { dueText } from '../../dates'
import { useRoundOn } from '../round/on'
import { Hint, Usually } from './Hint'

const NONE: readonly Issue[] = [], EXTRAS = noExtras()
export default function UsualLine({ like, who, day, me = '', not, onWho, onDay, className = '' }: {
  like: Omit<Like, 'kind'>; /** What is already said: then nothing is offered. */ who?: string; day?: string; me?: string
  /** The issue being looked at is not a custom of its own. */ not?: string; onWho?: (name: string) => void; onDay?: (day: string) => void; className?: string
}) {
  const on = useRoundOn(), issues = useIssues() ?? NONE, now = today(), [n, again] = useState(0)
  useEffect(() => { const f = (): void => again((x) => x + 1); addEventListener(SUGGEST_EVENT, f); return () => removeEventListener(SUGGEST_EVENT, f) }, [])
  const entries = useMemo(() => (on ? counted(entriesOf({ issues: issues.filter((i) => i.guid !== not), work: [], projects: [], extras: EXTRAS, me })) : []), [on, issues, not, me, n]) // eslint-disable-line react-hooks/exhaustive-deps
  const w: Like = { ...like, kind: 'problem' }, people = onWho && !who?.trim() ? whoUsually(entries, w, now) : [], when = onDay && !day ? dayUsually(entries, w, now) : null
  if (!people.length && !when) return null
  return <p data-testid="usual" className={`flex flex-wrap items-center gap-1.5 ${className}`}><Usually />
    {people.map((h) => { const name = h.value === ME ? me : h.value; return name && <Hint key={h.value} icon={UserRound} text={name} n={h.n} of={h.of} onClick={() => onWho!(name)} /> })}
    {when && <Hint icon={CalendarDays} text={dueText(when.value)} n={when.n} of={when.of} days={when.days} onClick={() => onDay!(when.value)} />}</p>
}
