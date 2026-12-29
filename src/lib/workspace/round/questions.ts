// ─── The questions about which solution to keep ──────────────────────────────
// They are in the one list of work, with a link to the options. What is said on
// the page of the options answers them: nobody should be waited for once they
// have spoken, nor once it was decided. Pure, but for `changeWork`.

import { officialOf } from '../projects/lines'
import { streamOf, type Project } from '../projects/model'
import { personKey } from '../round-send/person'
import { comment, isOpen, setAssignees, setState, type WorkItem } from '../work/model'
import { loadWork, saveWork } from '../work/store'

/** It asks about the options of this discipline. */
const asks = (i: WorkItem, p: Project, stream: string): boolean => !!i.ask && i.links.some((l) => { const d = l.type === 'options' && l.parent === p.id && p.deliveries.find((x) => x.id === l.id); return !!d && officialOf(streamOf(d)) === officialOf(stream) })

/** Who was asked about the options of this discipline and has not answered, with the question of each one: the last, when there are several. */
export const waitingOn = (items: readonly WorkItem[], p: Project, stream: string): Array<{ who: string; item: WorkItem }> =>
  [...new Map(items.filter((i) => isOpen(i) && asks(i, p, stream)).flatMap((item) => item.assignees.map((who) => [personKey(who), { who, item }] as const))).values()]

/** Somebody said what they think: what they said is in the conversation, and the question goes on only with the others. */
export function answered(items: WorkItem[], p: Project, stream: string, o: { who: string; text: string; name: (id: string) => string; now?: string }): WorkItem[] {
  return items.filter((i) => isOpen(i) && asks(i, p, stream)).reduce((l, i) => {
    const id = i.assignees.find((x) => personKey(o.name(x)) === personKey(o.who)); if (!id) return l
    const said = comment(l, i.n, o.text, id, o.now), rest = i.assignees.filter((x) => x !== id)
    // The last one stays written in it: it was theirs.
    return rest.length ? setAssignees(said, i.n, rest, id, o.now) : setState(said, i.n, 'done', id, o.now)
  }, items)
}
/** It was decided. `at`: the moment of the decision, by which they are known if it is taken back. */
export const settled = (items: WorkItem[], p: Project, stream: string, o: { by: string; text: string; at: string }): WorkItem[] =>
  items.filter((i) => isOpen(i) && asks(i, p, stream)).reduce((l, i) => setState(comment(l, i.n, o.text, o.by, o.at), i.n, 'done', o.by, o.at), items)
/** By that decision: nothing else has moved it since. Its line may say a moment later than the decision, never to be before what a colleague wrote (../work/model `after`). */
const endedAt = (i: WorkItem, at: string): boolean => { const l = i.events.filter((e) => e.what === 'state' && e.at >= at); return l.length === 1 && l[0].to === 'done' && (l[0].at === at || i.created <= at) }
/** The decision was taken back: the ones that it ended are waiting again. */
export const unsettled = (items: WorkItem[], p: Project, stream: string, o: { by: string; at: string }): WorkItem[] =>
  items.filter((i) => !isOpen(i) && endedAt(i, o.at) && asks(i, p, stream)).reduce((l, i) => setState(l, i.n, 'open', o.by), items)

export function changeWork(f: (items: WorkItem[]) => WorkItem[]): void {
  const was = loadWork(), now = was && f(was)
  if (now && now !== was) saveWork(now)
}
