// What counts as seen by opening the thing itself, without touching the notice.
// Never what came while it was already open, nor what brought words or files:
// having a page there is not having read them.

import type { ApiNotice, ApiPassed } from '../../cloud/together-api'
import type { Thing } from '../links/link'

/** Passed alone: of several, seeing one is not having seen the others. */
const onlyThis = (p: ApiPassed | undefined, o: Thing): boolean => {
  const l = p?.things.filter((t) => t.title) ?? []
  return !!p && !p.files.length && !p.note.trim() && l.length === 1 && l[0].thing.project === o.project && l[0].thing.kind === o.kind && (l[0].thing.id ?? '') === (o.id ?? '')
}

/** `since`: from when it is open here, by the hour of the server. '' is that it has not opened yet. */
export function seenBy(n: ApiNotice, o: Thing, since: string): boolean {
  if (since && n.kind !== 'changed' && Date.parse(n.at) > Date.parse(since)) return false
  if (n.kind === 'passed') return onlyThis(n.passed, o)
  if (n.kind === 'changed') return o.kind === 'project' && n.project === o.project
  return n.kind !== 'look' && n.thing?.kind === o.kind && !!o.id && n.thing.id === o.id
}
