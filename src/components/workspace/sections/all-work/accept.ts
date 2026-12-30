// Accepting a delivery: a problem is closed only when the check of the new file
// says that it is fixed. The rest stays open, and it is said.

import { checksOf, lastWord, wordsOf, type Check, type Issue } from '../../../../lib/workspace/issues/model'
import { roundNow } from '../../../../lib/workspace/decide/open'
import { storedIssues } from '../../../../lib/workspace/issues/store'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../lib/workspace/projects/store'
import type { Round } from '../../../../lib/workspace/round/types'
import { settle } from '../round/decisions'
import { commentText } from '../round/IssuesBlock'

type Rt = Parameters<typeof commentText>[0]
export const isDone = (i: Pick<Issue, 'status'>): boolean => i.status === 'resolved' || i.status === 'closed'

/**
 * Is this version the one that has the last word? A clash is between two
 * disciplines, and only one of them comes in a delivery: it is of the newest.
 */
const speaks = (i: Issue, p: Project, d: Pick<Delivery, 'id'>): boolean => wordsOf(i, p).reduce<Delivery | null>((a, x) => (a && a.at > x.at ? a : x), null)?.id === d.id
/** Those that this very version fixes, by its own check. Another version, or a check that cannot tell, is not a yes. */
export const fixedBy = (list: readonly Issue[], p: Project, d: Pick<Delivery, 'id'>, checks: ReadonlyMap<string, Check>): Issue[] => list.filter((i) => !isDone(i) && checks.get(i.guid)?.state === 'fixed' && (i.origin ? lastWord(i, p)?.id === d.id : speaks(i, p, d)))

/** Closes what is fixed, with the proof of the round. Gives back which ones are closed now. Null: something could not be saved. */
export async function closeFixed(guids: readonly string[], p: Project, d: Delivery, r: Rt, close: (i: Issue[]) => Promise<boolean>): Promise<string[] | null> {
  const list = ((await storedIssues()) ?? []).filter((i) => guids.includes(i.guid) && !isDone(i))
  if (!list.length) return []
  const ids = [...new Set(list.flatMap((i) => wordsOf(i, p).map((x) => x.id)))]
  const stored = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await getFindings(id)] as const))), rounds: Record<string, Round | null> = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await roundNow(p, id).catch(() => null)] as const)))
  const fixed = fixedBy(list, p, d, checksOf(list, [p], stored, rounds)), round = rounds[d.id], proofs = round ? round.proposals.filter((x) => !x.done && x.suggest === 'resolve' && fixed.some((i) => i.guid === x.guid)) : [], rest = fixed.filter((i) => !proofs.some((x) => x.guid === i.guid))
  if (round && proofs.length && (await settle(round, d.label, proofs, 'resolved', (x) => commentText(r, x, d.label))) !== true) return null
  if (rest.length && !(await close(rest))) return null
  return fixed.map((i) => i.guid)
}
