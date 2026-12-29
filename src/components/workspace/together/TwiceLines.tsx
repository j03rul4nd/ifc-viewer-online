// Two people changed the same at the same time. The one who arrived second is
// asked, with the two values; until then nothing of either is lost.

import { useState } from 'react'
import { useSharing } from '../../../lib/workspace/share/live'
import type { Twice } from '../../../lib/workspace/share/twice'
import { bothTexts, isWords } from '../../../lib/workspace/share/lost'
import { answerTwice } from '../../../lib/workspace/share/twice-answer'
import { dueText } from '../dates'
import { Quiet } from '../ui'
import { priorityText, statusText } from '../sections/issues/shared'
import { colText } from '../sections/all-work/pick'
import { useA } from '../sections/all-work/strings'
import { useTeamTx } from '../sections/team/i18n'
import { useMay } from './may'
import { useG } from './strings'

const first = (s: string): string => s.trim().split(/\s+/)[0] ?? ''
export default function TwiceLines({ project, thing }: { project: string; /** `i|guid`, or `t|when it was written`. */ thing: string }) {
  const l = useSharing().mine[project]?.twice?.filter((x) => x.thing === thing) ?? []
  return <>{l.map((x) => <One key={x.field} project={project} x={x} />)}</>
}
function One({ project, x }: { project: string; x: Twice }) {
  const g = useG(), a = useA(), tt = useTeamTx(), { change: may } = useMay(project), [busy, setBusy] = useState(false), [bad, setBad] = useState(false), by = first(x.by) || g('Somebody')
  const show = (v: string): string => (!v ? g('nothing') : x.field === 'due' ? dueText(v) : x.field === 'priority' ? priorityText(tt, v as 'low') : x.field === 'state' ? (v === 'doing' || v === 'review' || v === 'done' ? colText(a, v) : statusText(tt, v as 'open')) : v)
  const name = { title: g('Title'), text: g('Text'), due: g('Day'), state: g('Status'), who: g('Who has it'), priority: g('Priority') }[x.field]
  const pick = (v: string): void => { setBusy(true); void answerTwice(project, x, v).then((ok) => { setBusy(false); setBad(!ok) }) }
  return (
    <div role="alert" data-testid="twice" data-field={x.field} className="mt-3 rounded-[8px] border border-[var(--warn)] px-3 py-2.5 text-[13px]">
      <p className="[overflow-wrap:anywhere]">{g('{{what}}: you both changed it at once. {{who}} put “{{theirs}}” and you put “{{mine}}”.', { what: name, who: by, theirs: show(x.theirs), mine: show(x.mine) })}</p>
      {isWords(x) && <p className="mt-1 text-[var(--text-dim)]">{g('Both are kept in What has happened, whichever one you choose.')}</p>}
      {/* What only looks has nothing to choose: the server does not take it. */}
      {may && <div className="mt-2 flex flex-wrap gap-2">
        {/* Two texts fit one under the other; two days do not. */ x.field === 'text' && x.mine.trim() && x.theirs.trim() && <Quiet disabled={busy} onClick={() => pick(bothTexts(x))}>{a('Keep both')}</Quiet>}
        <Quiet disabled={busy} onClick={() => pick(x.theirs)}>{x.by ? g('Use the one of {{who}}', { who: by }) : g('Use the other one')}</Quiet>
        <Quiet disabled={busy} onClick={() => pick(x.mine)}>{g('Keep mine')}</Quiet>
      </div>}
      {bad && <p className="mt-2 text-[var(--danger)]">{g('It was not saved: this browser has no room left.')}</p>}
    </div>
  )
}
