// What a person said about something that two changed at once: the value they
// chose is written as any other change, with its line in the history.
import { patchIssue } from '../issues/model'
import { changeIssue } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { patchWork, setDue, setState, type WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'
import { answered } from './live'
import type { Twice } from './twice'

const ME = 'm1'
function onTask(l: WorkItem[], n: number, x: Twice, v: string): WorkItem[] {
  switch (x.field) {
    case 'title': return patchWork(l, n, { title: v })
    case 'text': return patchWork(l, n, { body: v })
    case 'priority': return patchWork(l, n, { priority: v as WorkItem['priority'] })
    case 'due': return setDue(l, n, v || undefined, ME)
    case 'state': return setState(l, n, v as WorkItem['state'], ME)
    default: return l
  }
}
/** False: there is no room in this browser, and it goes on asking. */
export async function answerTwice(project: string, x: Twice, value: string): Promise<boolean> {
  const [kind, id] = [x.thing.slice(0, 1), x.thing.slice(2)]
  if (kind === 'i') {
    const p = { title: { title: value }, text: { description: value }, due: { due: value || null }, state: { status: value }, who: { assignee: value }, priority: { priority: value } }[x.field]
    if (!await changeIssue(id, (i) => patchIssue(i, p as Parameters<typeof patchIssue>[1], loadPerson()))) return false
  } else {
    const l = loadWork() ?? [], w = l.find((i) => i.projectId === project && i.created === id)
    if (w && !saveWork(onTask(l, w.n, x, value))) return false
  }
  await answered(project, x)
  return true
}
