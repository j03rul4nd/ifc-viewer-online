// A row of the work as something with a link, with its state and its day in the
// words that the list uses.

import { deliveryIn, isOpen, issueIn, type Entry } from '../../../lib/workspace/work/work-all'
import { dueText } from '../dates'
import { stepText } from '../theirs/use'
import type { At } from '../sections/all-work/strings'
import type { Linked } from './useLink'

export function linkedEntry(a: At, e: Entry): Linked {
  const i = issueIn(e), d = deliveryIn(e), project = e.projectId
  return {
    of: i ? { kind: 'issue', project, id: i.guid } : d ? { kind: 'delivery', project, id: d.delivery.id } : { kind: e.kind === 'question' ? 'question' : 'task', project, id: e.key },
    name: e.title, facts: [stepText(a, e), isOpen(e) && e.due && dueText(e.due)], changed: e.updated, has: e.who, wrote: e.by,
  }
}
