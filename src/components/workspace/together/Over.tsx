// What this person did over something that somebody had finished meanwhile. It
// has not gone out: it says who finished it, what was going to be sent, and
// waits for one of the two answers, on whatever page one is.

import { useState } from 'react'
import { answerOver, useSharing } from '../../../lib/workspace/share/live'
import type { Over } from '../../../lib/workspace/share/over'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { dueText } from '../dates'
import { priorityText } from '../sections/issues/shared'
import { useTeamTx } from '../sections/team/i18n'
import { Quiet } from '../ui'
import { firstName } from './Face'
import { said } from './NotHere'
import { useG } from './strings'

export function useOver(): Array<{ project: string; x: Over }> { return Object.values(useSharing().mine).flatMap((s) => (s.over ?? []).map((x) => ({ project: s.id, x }))) }
export default function OverOne({ project, x }: { project: string; x: Over }) {
  const g = useG(), tt = useTeamTx(), [busy, setBusy] = useState(false), [bad, setBad] = useState(false), m = x.mine, who = m.whom ? said(m.whom.map((w) => (w === 'm1' ? loadPerson() || g('You') : w))) : m.who ?? ''
  const put = [m.whom || m.who !== undefined ? (who ? g('You gave it to {{who}}.', { who }) : g('You left it with nobody.')) : '', m.due !== undefined ? (m.due ? g('You put a day: {{day}}.', { day: dueText(m.due) }) : g('You took its day away.')) : '', m.priority ? g('You put its priority: {{what}}.', { what: priorityText(tt, m.priority as 'low') }) : ''].filter(Boolean).join(' ')
  const say = (mine: boolean): void => { setBusy(true); void answerOver(project, x, mine).then((ok) => { setBusy(false); setBad(!ok) }) }
  return (
    <div role="alert" data-testid="over-finished" className="rounded-[12px] border border-[var(--warn)] bg-[var(--surface)] px-4 py-3 text-[13px] shadow-lg">
      <p className="font-medium [overflow-wrap:anywhere]">{g('{{who}} had already finished “{{what}}”.', { who: firstName(x.by) || g('Somebody'), what: x.title })}</p>
      <p className="mt-1 [overflow-wrap:anywhere]">{put} {g('It has not gone out.')}</p>
      <div className="mt-2.5 flex flex-wrap gap-2"><Quiet disabled={busy} onClick={() => say(false)}>{g('Leave it finished')}</Quiet><Quiet disabled={busy} onClick={() => say(true)}>{g('Open it again with mine')}</Quiet></div>
      {bad && <p className="mt-2 text-[var(--danger)]">{g('It was not saved: this browser has no room left.')}</p>}
    </div>
  )
}
