// Everybody this browser knows of, by name: whoever has a problem or a task, was
// asked to look at something, or is in the company and has nothing yet. A form that only knew the ones with a problem
// made people write a name that was already in the list next to it.

import { isOpen, people, type Issue } from '../../../../lib/workspace/issues/model'
import { togetherNow } from '../../../../lib/workspace/live/together'
import { personKey } from '../../../../lib/workspace/round-send/person'
import { loadWork } from '../../../../lib/workspace/work/store'
import { ME } from '../../../../lib/workspace/work/work-all'
import { personOf } from '../../work/roster'

export function everybody(issues: readonly Issue[], me = ''): string[] {
  const out = new Map(people(issues, me).map((n) => [personKey(n), n]))
  for (const i of loadWork() ?? []) for (const id of [...i.assignees, i.author, ...i.reviewers.map((v) => v.who)]) { const n = id === ME ? '' : personOf(id).name.trim(); if (n && !out.has(personKey(n))) out.set(personKey(n), n) }
  const { on, people: company } = togetherNow()
  if (on) for (const p of company) { const n = p.name?.trim(); if (n && !out.has(personKey(n))) out.set(personKey(n), n) }
  return [...out.values()].sort((a, b) => a.localeCompare(b))
}
/** The same people, each with how many things they have open. */
export function everybodyOpen(issues: readonly Issue[]): Array<{ name: string; open: number }> {
  const n = new Map<string, number>(), one = (who: string): void => { const k = personKey(who); n.set(k, (n.get(k) ?? 0) + 1) }
  for (const i of issues) if (isOpen(i) && i.assignee) one(i.assignee)
  for (const w of loadWork() ?? []) if (w.state !== 'done') for (const id of w.assignees) if (id !== ME) one(personOf(id).name)
  return everybody(issues).map((name) => ({ name, open: n.get(personKey(name)) ?? 0 }))
}
