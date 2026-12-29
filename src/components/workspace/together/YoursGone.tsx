// At the top of what is open: two wrote the same at once and the words of this
// person are not the ones that are there. They are told now, and not when the
// other one answers, and one press puts theirs back.

import { useState } from 'react'
import { goneFrom, type Words } from '../../../lib/workspace/share/lost'
import { patchIssue, type Issue } from '../../../lib/workspace/issues/model'
import { changeIssue } from '../../../lib/workspace/issues/store'
import { mayChange } from '../../../lib/workspace/live/together'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { putBackWork, type WorkItem } from '../../../lib/workspace/work/model'
import { loadWork, saveWork } from '../../../lib/workspace/work/store'
import { Quiet } from '../ui'
import { firstName } from './Face'
import { useG } from './strings'

const KEY = 'ifc:workspace-gone-read:v1', MOST = 100
const readOnes = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [] } catch { return [] } }
interface One { field: Words; key: string; at: string; by: string; was: string }
/** Of an issue or of a task, in the words of now. */
export function yoursGone(i: Issue | null | undefined, w: WorkItem | null | undefined, me: string): One[] {
  return (['title', 'text'] as const).flatMap((field) => {
    const e = i ? goneFrom(i.events, field === 'title' ? 'title' : 'description', field === 'title' ? i.title : i.description, me) : w ? goneFrom(w.events, field, field === 'title' ? w.title : w.body, me) : undefined
    return e ? [{ field, key: `${i?.guid ?? w!.created}|${field}|${e.at}`, at: e.at, by: 'by' in e ? e.by : e.who, was: e.was! }] : []
  })
}
export default function YoursGone({ issue, work, project, className = '' }: { issue?: Issue | null; work?: WorkItem | null; project: string; className?: string }) {
  const g = useG(), [read, setRead] = useState(readOnes), [bad, setBad] = useState(false), l = yoursGone(issue, work, loadPerson()).filter((x) => !read.includes(x.key)); if (!l.length) return null
  const close = (x: One): void => { const next = [...readOnes(), x.key].slice(-MOST); setRead(next); try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* no room: it is said again another day */ } }
  // The words that go away now are of the other one, who wrote at the same time: they are told in their turn.
  const back = async (x: One): Promise<void> => setBad(!(issue ? await changeIssue(issue.guid, (i) => patchIssue(i, { [x.field === 'title' ? 'title' : 'description']: x.was, over: x.by || ' ' }, loadPerson())) : work ? saveWork(putBackWork(loadWork() ?? [], work.n, { what: x.field, was: x.was }, x.by || ' ')) : true))
  return <>{l.map((x) => (
    <div key={x.key} role="status" data-testid="yours-gone" data-field={x.field} className={`rounded-[8px] border border-[var(--warn)] px-3 py-2.5 text-[13px] ${className}`}>
      <p className="[overflow-wrap:anywhere]">{x.field === 'title' ? g('{{who}} and you wrote the title at once, and theirs stayed. Yours is in What has happened:', { who: firstName(x.by) || g('Somebody') }) : g('{{who}} and you wrote the text at once, and theirs stayed. Yours is in What has happened:', { who: firstName(x.by) || g('Somebody') })}</p>
      <p className="mt-1 max-h-[30dvh] overflow-y-auto whitespace-pre-wrap text-[var(--text-dim)] [overflow-wrap:anywhere]">{x.was}</p>
      <div className="mt-2 flex flex-wrap gap-2">{mayChange(project) && <Quiet onClick={() => void back(x)}>{g('Put mine back')}</Quiet>}<Quiet onClick={() => close(x)}>{g('Understood')}</Quiet></div>
      {bad && <p role="alert" className="mt-2 text-[var(--danger)]">{g('It was not saved: this browser has no room left.')}</p>}
    </div>))}</>
}
