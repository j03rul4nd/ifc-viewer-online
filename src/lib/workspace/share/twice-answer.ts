// What a person said about something that two changed at once: the value they
// chose is written as any other change, with its line in the history.
import { patchIssue } from '../issues/model'
import { changeIssue } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { patchWork, setDue, setState, type WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'
import { answered } from './live'
import { goneOf, holds, isWords, linesInIssue, linesInWork } from './lost'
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
/**
 * What was there is not any more: it goes to what has happened, once, with whose it is, and the line is of whoever wrote
 * what is there now. What was not there is in it since it was asked (./lost).
 */
function goneNow(x: Twice, was: string, now: string, me: string): ReturnType<typeof goneOf> {
  const l = goneOf(x, now, me), at = new Date().toISOString(), same = (a: string, b: string): boolean => a.trim() === b.trim()
  return was.trim() && !holds(now, was) ? [...l.filter((g) => !same(g.was, was)), { was, of: same(was, x.theirs) && !same(was, x.mine) ? x.by : me, by: same(now, x.theirs) ? x.by : me, seen: !same(was, x.theirs) || same(was, x.mine), since: at }] : l
}
/** False: there is no room in this browser, and it goes on asking. */
export async function answerTwice(project: string, x: Twice, value: string): Promise<boolean> {
  const [kind, id] = [x.thing.slice(0, 1), x.thing.slice(2)], me = loadPerson()
  if (kind === 'i') {
    const p = { title: { title: value }, text: { description: value }, due: { due: value || null }, state: { status: value }, who: { assignee: value }, priority: { priority: value } }[x.field]
    if (!await changeIssue(id, (i) => {
      const n = patchIssue(i, p as Parameters<typeof patchIssue>[1], me); if (!isWords(x)) return n
      const k = x.field === 'title' ? 'title' : 'description'
      return linesInIssue(holds(n[k], i[k]) ? n : { ...n, events: i.events }, x.field, goneNow(x, i[k], n[k], me), me)
    })) return false
  } else {
    const l = loadWork() ?? [], w = l.find((i) => i.projectId === project && i.created === id), k = x.field === 'title' ? 'title' : 'body'
    if (w && !saveWork(onTask(l, w.n, x, value).map((i) => (i.n === w.n && isWords(x) ? linesInWork(holds(i[k], w[k]) ? i : { ...i, events: w.events }, x.field, goneNow(x, w[k], i[k], me), me) : i)))) return false
  }
  await answered(project, x)
  return true
}
export { bothTexts } from './lost'
