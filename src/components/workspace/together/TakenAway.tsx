// Somebody deleted what was open here, or half written: it is said on the page
// where one is, with the words, and it does not go away by itself.

import { useState } from 'react'
import { leaveTaken, untake, useTaken, type Taken } from '../../../lib/workspace/share/taken'
import type { Thing } from '../../../lib/workspace/links/link'
import { Quiet } from '../ui'
import { firstName } from './Face'
import { MovedAsked } from './Moved'
import OverOne, { useOver } from './Over'
import { ShareAsked } from './ShareAsk'
import { useG } from './strings'
import { openThing } from './usePassed'

const thingOf = (x: Taken): Thing => (x.gone.issue ? { kind: 'issue', project: x.project, id: x.gone.issue.guid } : { kind: x.gone.task?.ask ? 'question' : 'task', project: x.project, id: x.key })
export default function TakenAway() {
  const l = useTaken(), over = useOver()
  return <><ShareAsked /><MovedAsked />{l.length || over.length ? <ul data-testid="taken" className="fixed z-[47] inset-x-4 bottom-[calc(72px+var(--dock,0px)+env(safe-area-inset-bottom))] md:inset-x-auto md:right-5 md:bottom-[calc(20px+var(--dock,0px))] md:w-[400px] space-y-2">{over.slice(0, 3).map(({ project, x }) => <li key={x.thing}><OverOne project={project} x={x} /></li>)}{l.map((x) => <One key={x.key} x={x} />)}</ul> : null}</>
}
function One({ x }: { x: Taken }) {
  const g = useG(), [busy, setBusy] = useState(false), [bad, setBad] = useState(false), v = { who: firstName(x.by) || g('Somebody'), what: x.title }
  const back = async (): Promise<void> => { setBusy(true); const ok = await untake(x); setBusy(false); setBad(!ok); if (ok) openThing(thingOf(x)) }
  return (
    <li role="alert" className="rounded-[12px] border border-[var(--border-control)] bg-[var(--surface)] px-4 py-3 text-[13px] shadow-lg">
      <p className="font-medium [overflow-wrap:anywhere]">{x.text && !x.moved ? g('{{who}} deleted “{{what}}” while you were writing in it.', v) : x.moved ? g('{{who}} took “{{what}}” out of the project.', v) : x.mine ? g('{{who}} deleted “{{what}}”, that you had changed.', v) : g('{{who}} deleted “{{what}}”.', v)}</p>
      {x.text && <p className="mt-1 max-h-[30dvh] overflow-y-auto whitespace-pre-wrap text-[var(--text-dim)] [overflow-wrap:anywhere]">{g('You had written: “{{text}}”', { text: x.text })}</p>}
      <div className="mt-2.5 flex flex-wrap gap-2"><Quiet disabled={busy} onClick={() => void back()}>{x.moved ? g('Put it back in the project') : g('Bring it back')}</Quiet><Quiet disabled={busy} onClick={() => leaveTaken(x)}>{x.moved ? g('Leave it out') : g('Leave it deleted')}</Quiet></div>
      {bad && <p className="mt-2 text-[var(--danger)]">{g('It could not be brought back.')}</p>}
    </li>
  )
}
