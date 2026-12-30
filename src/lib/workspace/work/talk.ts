// Something said in the conversation of a thing, wherever that conversation is
// kept: the issue, the task or the rows of a delivery.

import { untellRows } from '../../evidence/rows'
import { changeIssue } from '../issues/store'
import { start, type Message } from '../threads/model'
import { extrasProject, deliveryIn, issueIn, issueMessages, ME, workIn, workMessages, type Entry } from './work-all'
import { sayHandover } from './extra'
import type { WorkEvent } from './model'
import type { Hands, Undo } from './write'

/** Adds what is new, and gives back how to take it away. Null: it was not saved. */
export async function addTalk(e: Entry, add: readonly Message[], h: Pick<Hands, 'me' | 'commit'>): Promise<Undo | null> {
  const i = issueIn(e), w = workIn(e), d = deliveryIn(e), ids = new Set(add.map((m) => m.id)), at = add[add.length - 1]?.at ?? ''; if (!add.length) return async () => true
  if (i) return (await changeIssue(i.guid, (x) => ({ ...x, updated: at, comments: [...x.comments, ...add.map((m) => ({ guid: m.id, at: m.at, by: m.by, text: m.text, ...(m.re ? { in: m.re } : {}), ...(m.does ? { does: m.does } : {}) }))] }))) ? () => changeIssue(i.guid, (x) => ({ ...x, comments: x.comments.filter((c) => !ids.has(c.guid)) })) : null
  if (d) {
    const said: string[] = [], undo: Undo = async () => { let ok = true; for (const s of said) ok = (await untellRows(extrasProject(e), s)) && ok; return ok }
    for (const m of add) { const s = await sayHandover(d.project.id, h.me, d.delivery.id, { message: m }); if (s === null) { await undo(); return null } if (s) said.push(s) }
    return undo
  }
  if (!w) return null
  return h.commit((l) => l.map((y) => (y.n !== w.n ? y : { ...y, updated: at, events: [...y.events, ...add.map((m): WorkEvent => ({ at: m.at, who: ME, what: 'comment', body: m.text, id: m.id, ...(m.re ? { re: m.re } : {}), ...(m.does ? { does: m.does } : {}) }))] }))) ? async () => h.commit((l) => l.map((y) => (y.created !== w.created ? y : { ...y, events: y.events.filter((x) => !x.id || !ids.has(x.id)) }))) : null
}
/** One new thing said, as the box of the sheet says it. */
export function comment(e: Entry, text: string, h: Pick<Hands, 'me' | 'commit'>, name: (id: string, at: string) => string = (x) => x): Promise<Undo | null> {
  const i = issueIn(e), w = workIn(e), had = i ? issueMessages(i) : w ? workMessages(w, name) : deliveryIn(e)?.handover?.messages ?? [], ids = new Set(had.map((m) => m.id))
  return addTalk(e, start(had, h.me, text).filter((m) => !ids.has(m.id)), h)
}
