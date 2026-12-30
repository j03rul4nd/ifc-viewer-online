// ─── Out of the list ─────────────────────────────────────────────────────────
// Written by mistake, or twice. Tasks and issues, one or several, all come back
// with one tap, and who took them out stays written. A delivery is a version: it
// is taken out in its project.

import { removeIssue } from '../issues/remove'
import { taskBack, taskDeleted } from '../projects/gate'
import { backAgain } from '../share/home'
import { dropGone, putGone, withTasks } from './bin'
import { deliveryIn, issueIn, workKeys, type Entry } from './work-all'
import type { WorkItem } from './model'
import type { Hands, Undo } from './write'

const idOf = (i: WorkItem): string => `t-${i.created}-${i.n}`
export const erasable = (e: Entry): boolean => !deliveryIn(e)

/** Null: something is still there, nothing was taken out, and it has to be said. */
export async function erase(list: readonly Entry[], h: Hands): Promise<Undo | null> {
  const undos: Undo[] = [], keys = new Set(list.filter((e) => erasable(e) && !issueIn(e)).map((e) => e.key)), project = new Map(list.map((e) => [e.projectId, e.project]))
  const undo: Undo = async () => { let ok = true; for (const f of [...undos].reverse()) ok = (await f()) && ok; return ok }
  for (const e of list) {
    const i = issueIn(e); if (!i) continue
    const back = await removeIssue(i, h.me)
    if (!back) { await undo(); return null }
    undos.push(back)
  }
  if (keys.size) {
    let out: WorkItem[] = []
    const ok = h.commit((l) => { const of = workKeys(l); out = l.filter((i) => keys.has(of.get(i.n) ?? '')); return out.length ? l.filter((i) => !out.includes(i)) : l })
    if (!ok) { await undo(); return null }
    await putGone(out.map((i) => ({ id: idOf(i), at: new Date().toISOString(), by: h.me, title: i.title, projectId: i.projectId ?? '', project: project.get(i.projectId ?? '') ?? '', task: i })))
    for (const i of out) taskDeleted(i, project.get(i.projectId ?? '') || undefined, h.me)
    undos.push(async () => {
      const ok = h.commit((l) => withTasks(l, out.map((i) => backAgain(i, 'm1'))))
      if (ok) { out.forEach((i) => taskBack(i, project.get(i.projectId ?? ''), h.me)); await dropGone(out.map(idOf)) }
      return ok
    })
  }
  return undo
}
