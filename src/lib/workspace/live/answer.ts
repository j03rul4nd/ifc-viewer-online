// Answering from the list what somebody wrote in an issue or a task, without
// opening it. It is the same message as written there.

import type { ApiNotice } from '../../cloud/together-api'
import { allIssues, changeIssue } from '../issues/store'
import { loadPerson } from '../projects/gate'
import { againNow } from '../share/live'
import { reply, start, type Message } from '../threads/model'
import { loadWork, saveWork } from '../work/store'
import { sayTalk, talkIn } from './talk'
import { ME } from '../work/work-all'

/** The message it tells of: the end of its key (./tell). */
const said = (n: ApiNotice): string => n.key.slice(n.key.lastIndexOf('|') + 1)
const make = (me: string, text: string, first: string | null): Message => (first ? reply([], me, first, text) : start([], me, text))[0]
const WAIT_MS = 15_000
/** The notice may be heard before what it tells of has come down: it is waited for. False: it did not come, or there is no room. */
export async function answerTo(n: ApiNotice, text: string): Promise<boolean> {
  for (const until = Date.now() + WAIT_MS; ;) {
    if (await write(n, text)) return true
    if (Date.now() > until) return false
    againNow(); await new Promise((r) => setTimeout(r, 1000))
  }
}
async function write(n: ApiNotice, text: string): Promise<boolean> {
  const t = n.thing, me = loadPerson(); if (!t?.id || !text.trim() || !me) return false
  if (t.kind === 'issue') {
    const i = (await allIssues()).find((x) => x.guid === t.id); if (!i) return false
    const c = i.comments.find((x) => x.guid === said(n)), m = make(me, text, c ? c.in ?? c.guid : null)
    return changeIssue(i.guid, (x) => ({ ...x, updated: m.at, comments: [...x.comments, { guid: m.id, at: m.at, by: m.by, text: m.text, ...(m.re ? { in: m.re } : {}) }] }))
  }
  if (t.kind === 'project') {
    const c = (await talkIn(t.project)).find((x) => x.id === said(n)); return !!c && sayTalk(t.project, [make(me, text, c.re ?? c.id)])
  }
  const l = loadWork(), w = l?.find((x) => `t-${x.created}` === t.id); if (!l || !w) return false
  const e = w.events.find((x) => x.id === said(n)), m = make(me, text, e?.id ? e.re ?? e.id : null)
  return saveWork(l.map((x) => (x === w ? { ...x, updated: m.at, events: [...x.events, { at: m.at, who: ME, what: 'comment', body: m.text, id: m.id, ...(m.re ? { re: m.re } : {}) }] } : x)))
}
