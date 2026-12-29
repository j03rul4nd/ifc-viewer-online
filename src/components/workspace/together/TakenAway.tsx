// Somebody deleted what was open here, or half written: it is said on the page
// where one is, with the words, and it does not go away by itself.

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { loadProjects } from '../../../lib/workspace/projects/store'
import { sharingNow } from '../../../lib/workspace/share/live'
import { isOpen, leaveTaken, saidInSheet, untake, useTaken, type Taken } from '../../../lib/workspace/share/taken'
import type { Thing } from '../../../lib/workspace/links/link'
import { Quiet } from '../ui'
import { firstName } from './Face'
import { MovedAsked } from './Moved'
import OverOne, { useOver } from './Over'
import { ShareAsked } from './ShareAsk'
import { useG } from './strings'
import { openThing } from './usePassed'

const thingOf = (x: Taken): Thing => (x.key[0] === 'i' ? { kind: 'issue', project: x.project, id: x.key.slice(2) } : { kind: x.gone?.task?.ask ? 'question' : 'task', project: x.project, id: x.key })
export default function TakenAway() {
  const l = useTaken().filter((x) => !x.to || !saidInSheet(x.key)), over = useOver()
  return <><ShareAsked /><MovedAsked />{l.length || over.length ? <ul data-testid="taken" className="fixed z-[47] inset-x-4 bottom-[calc(72px+var(--dock,0px)+env(safe-area-inset-bottom))] md:inset-x-auto md:right-5 md:bottom-[calc(20px+var(--dock,0px))] md:w-[400px] space-y-2">{over.slice(0, 3).map(({ project, x }) => <li key={x.thing}><OverOne project={project} x={x} /></li>)}{l.map((x) => <One key={x.key} x={x} />)}</ul> : null}</>
}
function One({ x }: { x: Taken }) {
  const g = useG(), [busy, setBusy] = useState(false), [bad, setBad] = useState(false), v = { who: firstName(x.by) || g('Somebody'), what: x.title }
  const back = async (): Promise<void> => { setBusy(true); const ok = await untake(x); setBusy(false); setBad(!ok); if (ok) openThing(thingOf(x)) }
  if (x.to) return <Went x={x} />
  return (
    <li role="alert" className="rounded-[12px] border border-[var(--border-control)] bg-[var(--surface)] px-4 py-3 text-[13px] shadow-lg">
      <p className="font-medium [overflow-wrap:anywhere]">{x.text && !x.moved ? g('{{who}} deleted “{{what}}” while you were writing in it.', v) : x.moved ? g('{{who}} took “{{what}}” out of the project.', v) : x.mine ? g('{{who}} deleted “{{what}}”, that you had changed.', v) : g('{{who}} deleted “{{what}}”.', v)}</p>
      {x.text && <p className="mt-1 max-h-[30dvh] overflow-y-auto whitespace-pre-wrap text-[var(--text-dim)] [overflow-wrap:anywhere]">{g('You had written: “{{text}}”', { text: x.text })}</p>}
      <div className="mt-2.5 flex flex-wrap gap-2"><Quiet disabled={busy} onClick={() => void back()}>{x.moved ? g('Put it back in the project') : g('Bring it back')}</Quiet><Quiet disabled={busy} onClick={() => leaveTaken(x)}>{g('Understood')}</Quiet>{x.text && <CopyText text={x.text} />}</div>
      {bad && <p className="mt-2 text-[var(--danger)]">{g('It could not be brought back.')}</p>}
    </li>
  )
}
const HERE = 8_000
/** It is alive, in another project of the company: there is nothing to decide, and what was half written waits in it. */
function Went({ x }: { x: Taken }) {
  // Open in front of this person it goes on there, with its words in their box: it is told, and it goes away without being pressed.
  const [here] = useState(() => isOpen(x.key)); useEffect(() => { if (!here) return; const t = setTimeout(() => leaveTaken(x), HERE); return () => clearTimeout(t) }, [here, x])
  const g = useG(), name = loadProjects().find((p) => p.id === x.to)?.name ?? sharingNow().list?.find((p) => p.id === x.to)?.name ?? '?'
  return (
    <li role="status" data-went={x.to} className="rounded-[12px] border border-[var(--border-control)] bg-[var(--surface)] px-4 py-3 text-[13px] shadow-lg">
      <div className="flex items-start gap-2"><p className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{g('{{who}} moved “{{what}}” to {{project}}.', { who: firstName(x.by) || g('Somebody'), what: x.title, project: name })}</p>
        <button type="button" aria-label={g('Close')} title={g('Close')} onClick={() => leaveTaken(x)} className="-mr-2 -mt-2 grid h-[44px] w-[44px] shrink-0 place-items-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] md:h-[34px] md:w-[34px]"><X aria-hidden size={16} /></button></div>
      {!here && x.text && <p className="mt-1 text-[var(--text-dim)]">{g('What you were writing is in it.')}</p>}
      {!here && <div className="mt-2.5"><Quiet onClick={() => { leaveTaken(x); openThing(thingOf(x)) }}>{g('Open')}</Quiet></div>}
    </li>)
}
/** What was half written, for another place. */
function CopyText({ text }: { text: string }) {
  const g = useG(), [said, setSaid] = useState<'' | 'yes' | 'no'>('')
  return <><Quiet onClick={() => void navigator.clipboard.writeText(text).then(() => setSaid('yes'), () => setSaid('no'))}>{g('Copy what you wrote')}</Quiet><span role="status" className="self-center text-[var(--text-dim)]">{said === 'yes' ? g('Copied') : said === 'no' ? g('It could not be copied.') : ''}</span></>
}
