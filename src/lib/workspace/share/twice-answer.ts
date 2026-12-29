// What a person said about something that two changed at once: the value they
// chose is written as any other change, with its line in the history.
import { patchIssue, type Issue } from '../issues/model'
import { changeIssue } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { lostWords, patchWork, setDue, setState, type WorkItem } from '../work/model'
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
/** What stays is `value`; the words of the one that does not are kept, and if they are of somebody else they are told (../live/tell). */
function lostOf(x: Twice, value: string): { was: string; of: string } | null {
  if (x.field !== 'title' && x.field !== 'text') return null
  return value === x.mine ? { was: x.theirs, of: x.by } : value === x.theirs ? { was: x.mine, of: '' } : null
}
const lostIn = (i: Issue, x: Twice, lost: { was: string; of: string }, by: string): Issue => { const at = new Date().toISOString(); return { ...i, updated: at > i.updated ? at : i.updated, events: [...i.events, { at, by, what: x.field === 'title' ? 'title' : 'description', was: lost.was, ...(lost.of ? { of: lost.of } : {}) }] } }
/** Both texts, the one that arrived first above. */
export const bothTexts = (x: Pick<Twice, 'mine' | 'theirs'>): string => [x.theirs.trim(), x.mine.trim()].filter(Boolean).join('\n\n')
/** False: there is no room in this browser, and it goes on asking. */
export async function answerTwice(project: string, x: Twice, value: string): Promise<boolean> {
  const [kind, id] = [x.thing.slice(0, 1), x.thing.slice(2)], lost = lostOf(x, value), me = loadPerson()
  if (kind === 'i') {
    const p = { title: { title: value }, text: { description: value }, due: { due: value || null }, state: { status: value }, who: { assignee: value }, priority: { priority: value } }[x.field]
    if (!await changeIssue(id, (i) => { const n = patchIssue(i, p as Parameters<typeof patchIssue>[1], me); return lost?.was ? lostIn({ ...n, events: i.events }, x, lost, me) : n })) return false
  } else {
    const l = loadWork() ?? [], w = l.find((i) => i.projectId === project && i.created === id)
    if (w && !saveWork(onTask(l, w.n, x, value).map((i) => (i.n === w.n && lost?.was ? lostWords({ ...i, events: w.events }, x.field as 'title' | 'text', lost.was, lost.of) : i)))) return false
  }
  await answered(project, x)
  return true
}
