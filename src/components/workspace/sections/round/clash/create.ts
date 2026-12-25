// From causes to issues, in one write: every cause its own, with the elements of
// both sides and the picture when there is one.

import { addView, newIssue, type Issue } from '../../../../../lib/workspace/issues/model'
import { changeIssues } from '../../../../../lib/workspace/issues/store'
import type { Lost } from '../../../../../lib/workspace/round-affected/types'
import type { ClashCause, ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { plainIssue, type Group } from './affected'
import { pairOf } from '../../../../../lib/workspace/round-clash/pairs'
import { elementsOf, issuesOf, originOf } from './view'

export interface ToCreate { cause: ClashCause; title: string; description: string; /** Nothing crosses: a search has nothing to say of it. */ plain?: true }

/** Each element with the one that it lost, by discipline: another version may give it back. One that is gone is drawn from the side of before, and it is of the same discipline. */
const lostOf = (run: ClashRun, cause: ClashCause): Lost[] => ((cause as Group).items ?? []).flatMap((i, k) => {
  const c = run.clashes[cause.clashes[k]]
  return c && i.had !== 'none' && c.a.g && c.b.g ? [{ pair: pairOf(run, c), had: i.had }] : []
})

/** `had`: the ones that somebody had just created, here or in another tab. They stay as they are. */
export interface Created { made: Issue[]; had: Issue[] }
/** The issues first and their pictures after: a page that closes in the middle loses a picture, and not the work. Null when nothing could be saved. */
export async function createClashIssues(run: ClashRun, list: readonly ToCreate[], assignee: string, by: string, /** How many of its sides are real: after them goes a version of before, only to be drawn. */ real = run.sides.length): Promise<(Created & { /** For each of the list, its new issue. */ of: Array<string | null> }) | null> {
  let made: Issue[] = [], had: Issue[] = [], of: Array<string | null> = []
  const now = { ...run, sides: run.sides.slice(0, real) }
  const at = new Date().toISOString()
  const ok = await changeIssues((l, next) => {
    const have = issuesOf({ ...run, causes: list.map((x) => x.cause) }, l)
    made = []; had = []; of = []
    for (const { cause, title, description, plain } of list) {
      const held = have.get(cause.id)!, there = plain ? plainIssue(elementsOf(run, cause), run.projectId, l) : held.rest.length < held.of ? held.by[0].issue : undefined
      if (there) { had.push(there); of.push(null); continue }
      const i = newIssue({ title, description, assignee, projectId: run.projectId, elements: elementsOf(run, cause), ...(plain ? { lost: lostOf(run, cause) } : { clash: originOf(now, cause), type: 'Clash' }) }, next(), by, at)
      if (i) made.push(i); of.push(i?.guid ?? null)
    }
    return { issues: [...l, ...made] }
  })
  return ok ? { made, had, of } : null
}
/** The picture of one of its clashes, in the issue that was just made of it. */
export async function addPicture(run: ClashRun, issue: string, { url, clash }: { url: string; clash: number }): Promise<boolean> {
  const guid = crypto.randomUUID(), c = run.clashes[clash]
  return changeIssues((l) => ({ issues: l.map((i) => (i.guid === issue ? addView(i, { guid, componentGuids: [c.a.g, c.b.g].filter(Boolean) }) : i)), pictures: { [guid]: url } }))
}
