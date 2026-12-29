// ─── Does a round still say the truth? ───────────────────────────────────────
// A round compares a version with the one before it. Delete that one, or move it
// to another project, and its numbers are of a comparison that is not there any
// more. Pure: the screens, the minutes, the link and the BCF ask here.

import { previous, type Delivery, type Project } from '../projects/model'
import type { Round } from './types'

/** It speaks of what the version said when it was checked with other rules (./recheck). The ones made before this was written say nothing of it: they are of the first check. */
export function ofOldCheck(p: Project, r: Pick<Round, 'id' | 'checkKey'>): boolean {
  const d = p.deliveries.find((x) => x.id === r.id)
  return !!d && (r.checkKey === undefined ? !!d.checked : r.checkKey !== d.checkKey)
}
/** It was made against another version than the one before it now, or with another check of this one. */
export const isStale = (p: Project, r: Pick<Round, 'id' | 'fromId' | 'checkKey'>): boolean => (previous(p, r.id)?.id ?? null) !== r.fromId || ofOldCheck(p, r)

/**
 * Two rounds of the same version, one of each copy: does the other one take the place of ours? The one that speaks of
 * the version as it is now, before the one that does not. In a project that several share, the one that somebody made
 * after; in a copy of a file, ours. `still`: ours is the one that both had.
 */
export const laterRound = (p: Project, still?: () => boolean) => (mine: Round, theirs: Round): boolean | 'whole' => {
  if (isStale(p, mine) !== isStale(p, theirs)) return isStale(p, mine)
  if (!still) return false
  return still() ? 'whole' : theirs.at > mine.at
}

/** It says that it is another building, and nobody has said it is not. */
export const isOtherModel = (r: Pick<Round, 'model' | 'sameProject'> | null): boolean => r?.model.failure === 'other-model' && !r.sameProject

/** Nothing leaves the browser with the numbers of another comparison. */
export function mustBeCurrent(p: Project, r: Pick<Round, 'id' | 'fromId' | 'checkKey'> | null | undefined): void {
  if (r && isStale(p, r)) throw new Error('This round was made against another version: it has to be compared again.')
}

/** The versions compared with this one: the one after it, and the options made from it. Their rounds go stale when it leaves. */
export const following = (p: Project, id: string): Delivery[] => p.deliveries.filter((d) => previous(p, d.id)?.id === id)

/** The project with nothing said of what is new or fixed in the versions that have another one before them now, until they are compared. `before`: the projects they were in. */
export function withCounts(before: readonly Project[], after: Project): Project {
  return { ...after, deliveries: after.deliveries.map((d) => {
    const old = before.find((p) => p.deliveries.some((x) => x.id === d.id)), was = old ? previous(old, d.id)?.id : null, now = previous(after, d.id)?.id
    if (was === now) return d
    const { recount: _, ...rest } = d
    return now ? { ...rest, newIssues: 0, fixedIssues: 0, recount: true as const } : { ...rest, newIssues: d.total, fixedIssues: 0 }
  }) }
}
