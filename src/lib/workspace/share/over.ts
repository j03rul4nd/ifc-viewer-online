// ─── Something done over what the other had finished ─────────────────────────
// Whoever was a day without net gives a task, or puts it a day, and meanwhile
// somebody finished it. No field was changed by two, so nothing would be asked:
// it would go out as work for somebody of what is done. It is taken back here
// before anything goes, with what this person had done kept to choose.

import type { Issue } from '../issues/model'
import { patchIssue } from '../issues/model'
import { changeIssue } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { patchWork, setAssignees, setDue, setState, type WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'
import { changedSince, issueValues, workValues, type Kept, type Short, type Values } from './twice'

export interface Over {
  /** `i|guid` or `t|created`. */ thing: string; title: string
  /** Who finished it, or ''. */ by: string; at: string
  /** What this person had put, and has not gone out. `whom` of a task, `who` of an issue. */
  mine: { who?: string; whom?: string[]; due?: string; priority?: string }
}
const ORDERS: readonly Kept[] = ['who', 'whom', 'due', 'priority']
const DONE: ReadonlySet<string> = new Set(['done', 'resolved', 'closed'])
interface Copy { issues: readonly Issue[]; work: readonly WorkItem[]; /** How "m1" is called in it. */ me: string }

/** `was`: what both had. Of who finished it, its history. */
export function oversIn(was: Short | undefined, here: Copy, there: Copy, at: string): Over[] {
  if (!was) return []
  const out: Over[] = []
  const look = (thing: string, title: string, m: ReturnType<typeof issueValues>, t: ReturnType<typeof issueValues>, by: string, put: (f: ReadonlySet<Kept>) => Over['mine']): void => {
    const own = changedSince(was, thing, m), theirs = changedSince(was, thing, t)
    if (!theirs.has('state') || !DONE.has(t.state ?? '') || DONE.has(m.state ?? '')) return
    const f = new Set(ORDERS.filter((k) => own.has(k) && m[k] !== t[k])); if (f.size) out.push({ thing, title, by, at, mine: put(f) })
  }
  const issues = new Map(there.issues.map((i) => [i.guid, i])), work = new Map(there.work.map((w) => [w.created, w]))
  for (const i of here.issues) { const t = issues.get(i.guid); if (t) look(`i|${i.guid}`, i.title, issueValues(i), issueValues(t), t.events.filter((e) => e.what === 'status').pop()?.by ?? '', (f) => ({ ...(f.has('who') ? { who: i.assignee } : {}), ...(f.has('due') ? { due: i.due ?? '' } : {}), ...(f.has('priority') ? { priority: i.priority } : {}) })) }
  for (const w of here.work) {
    const t = work.get(w.created); if (!t) continue
    const by = t.events.filter((e) => e.what === 'state').pop()?.who ?? ''
    look(`t|${w.created}`, w.title, workValues(w, here.me), workValues(t, there.me), by === 'm1' ? there.me : by, (f) => ({ ...(f.has('whom') ? { whom: [...w.assignees] } : {}), ...(f.has('due') ? { due: w.due ?? '' } : {}), ...(f.has('priority') ? { priority: w.priority } : {}) }))
  }
  return out
}

const GIVES: ReadonlySet<string> = new Set(['assigned', 'unassigned', 'assignee', 'due', 'priority', 'state', 'status'])
/** Its lines that the other copy does not have, of this person and of what is taken back. */
const unsent = <E extends { at: string; what: string }>(l: readonly E[], theirs: readonly { at: string; what: string }[], mine: (e: E) => boolean): E[] => { const had = new Set(theirs.map((e) => `${e.at}|${e.what}`)); return l.filter((e) => GIVES.has(e.what) && mine(e) && !had.has(`${e.at}|${e.what}`)) }
/** Two copies are joined already: of these things, what this person had done is out, and they are as the other one left them. */
export async function takeBackOver(l: readonly Over[], there: Copy): Promise<boolean> {
  const me = loadPerson(); let ok = true
  for (const x of l) {
    const id = x.thing.slice(2)
    if (x.thing[0] === 'i') {
      const t = there.issues.find((i) => i.guid === id); if (!t) continue
      ok = await changeIssue(id, (i) => { const out = new Set(unsent(i.events, t.events, (e) => e.by === me)); return { ...i, status: t.status, assignee: t.assignee, due: t.due, priority: t.priority, events: i.events.filter((e) => !out.has(e)) } }) && ok
      continue
    }
    const t = there.work.find((w) => w.created === id), list = loadWork() ?? []; if (!t) continue
    ok = saveWork(list.map((w) => {
      if (w.created !== id) return w
      const mine = unsent(w.events, t.events, (e) => e.who === 'm1'), out = new Set(mine), given = new Set(mine.flatMap((e) => (e.what === 'assigned' && e.to ? [e.to] : []))), taken = mine.flatMap((e) => (e.what === 'unassigned' && e.to ? [e.to] : []))
      const { due: _, ...rest } = w
      return { ...rest, ...(t.due ? { due: t.due } : {}), state: t.state, priority: t.priority, assignees: [...new Set([...w.assignees.filter((a) => !given.has(a)), ...taken])], events: w.events.filter((e) => !out.has(e)) }
    })) && ok
  }
  return ok
}

/** It is opened again, and what was put goes out as anything that is done now. */
export async function openAgain(project: string, x: Over): Promise<boolean> {
  const id = x.thing.slice(2), m = x.mine
  if (x.thing[0] === 'i') return changeIssue(id, (i) => patchIssue(i, { status: 'open', ...(m.who !== undefined ? { assignee: m.who } : {}), ...(m.due !== undefined ? { due: m.due || null } : {}), ...(m.priority !== undefined ? { priority: m.priority as Issue['priority'] } : {}) }, loadPerson()))
  let l = loadWork() ?? []; const n = l.find((w) => w.projectId === project && w.created === id)?.n; if (n === undefined) return true
  l = setState(l, n, 'open', 'm1'); if (m.whom) l = setAssignees(l, n, m.whom, 'm1'); if (m.due !== undefined) l = setDue(l, n, m.due || undefined, 'm1')
  if (m.priority !== undefined) l = patchWork(l, n, { priority: m.priority as WorkItem['priority'] })
  return saveWork(l)
}
/** What was taken back here is not something that the other one did: it is not said that they took the day away. */
export function asLeft(mine: Values, now: Values, l: readonly Over[]): Values {
  if (!l.length) return mine
  const out = new Map(mine)
  for (const x of l) { const m = mine.get(x.thing), t = now.get(x.thing); if (m && t) out.set(x.thing, { ...m, ...Object.fromEntries(ORDERS.flatMap((k) => (t[k] !== undefined ? [[k, t[k]]] : []))) }) }
  return out
}
/** One for each thing: the last. */
export const joinOver = (had: readonly Over[], more: readonly Over[]): Over[] => [...new Map([...had, ...more].map((x) => [x.thing, x])).values()].slice(-50)
