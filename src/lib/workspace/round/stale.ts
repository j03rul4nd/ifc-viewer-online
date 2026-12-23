// ─── Does a round still say the truth? ───────────────────────────────────────
// A round compares a version with the one before it. Delete that one, or move it
// to another project, and its numbers are of a comparison that is not there any
// more. Pure: the screens, the minutes, the link and the BCF ask here.

import { inStream, previous, streamOf, type Delivery, type Project } from '../projects/model'
import type { Round } from './types'

/** It was made against another version than the one before it now. */
export const isStale = (p: Project, r: Pick<Round, 'id' | 'fromId'>): boolean => (previous(p, r.id)?.id ?? null) !== r.fromId

/** It says that it is another building, and nobody has said it is not. */
export const isOtherModel = (r: Pick<Round, 'model' | 'sameProject'> | null): boolean => r?.model.failure === 'other-model' && !r.sameProject

/** Nothing leaves the browser with the numbers of another comparison. */
export function mustBeCurrent(p: Project, r: Pick<Round, 'id' | 'fromId'> | null | undefined): void {
  if (r && isStale(p, r)) throw new Error('This round was made against another version: it has to be compared again.')
}

/** The version after this one in its chain: the one whose round goes stale when this one leaves. */
export function following(p: Project, id: string): Delivery | undefined {
  const d = p.deliveries.find((x) => x.id === id), chain = d ? inStream(p, streamOf(d)) : []
  return d && chain[chain.indexOf(d) + 1]
}

/** The project with nothing said of what is new or fixed in the versions that have another one before them now, until they are compared. `before`: the projects they were in. */
export function withCounts(before: readonly Project[], after: Project): Project {
  return { ...after, deliveries: after.deliveries.map((d) => {
    const old = before.find((p) => p.deliveries.some((x) => x.id === d.id)), was = old ? previous(old, d.id)?.id : null, now = previous(after, d.id)?.id
    if (was === now) return d
    const { recount: _, ...rest } = d
    return now ? { ...rest, newIssues: 0, fixedIssues: 0, recount: true as const } : { ...rest, newIssues: d.total, fixedIssues: 0 }
  }) }
}
