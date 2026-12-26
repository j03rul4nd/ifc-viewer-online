// From causes to issues, in one write: every cause its own, with the elements of
// both sides and the picture when there is one.

import { addView, newIssue, type Issue } from '../../../../../lib/workspace/issues/model'
import { changeIssues } from '../../../../../lib/workspace/issues/store'
import type { ClashCause, ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { canCreate, elementsOf, issuesOf, originOf } from './view'

export interface ToCreate { cause: ClashCause; title: string; description: string; /** Of one of its clashes. */ picture?: { url: string; clash: number } }

/** The numbers of the new issues; null when nothing could be saved. One made meanwhile in another tab is not made twice. */
export async function createClashIssues(run: ClashRun, list: readonly ToCreate[], assignee: string, by: string): Promise<number[] | null> {
  let made: Issue[] = []
  const at = new Date().toISOString()
  const ok = await changeIssues((l, next) => {
    const have = issuesOf(run, l), pictures: Record<string, string> = {}
    made = list.flatMap(({ cause, title, description, picture }) => {
      if (!canCreate(have.get(cause.id))) return []
      const i = newIssue({ title, description, assignee, projectId: run.projectId, elements: elementsOf(run, cause), clash: originOf(run, cause), type: 'Clash' }, next(), by, at)
      if (!i || !picture) return i ?? []
      const guid = crypto.randomUUID(), c = run.clashes[picture.clash]
      pictures[guid] = picture.url
      return addView(i, { guid, componentGuids: [c.a.g, c.b.g].filter(Boolean) }, undefined, at)
    })
    return { issues: [...l, ...made], pictures }
  })
  return ok ? made.map((i) => i.n) : null
}
