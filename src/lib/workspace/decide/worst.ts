// ─── The worst first ─────────────────────────────────────────────────────────
// Pure. The message, the link and the list of a person go in the order of the
// review (./review): what is serious, clashes by how deep they are, and then
// the data. An issue does not keep its depth: the last search has it.

import { isOverdue, type Issue } from '../issues/model'
import { joined, endsOf, pairOf } from '../round-clash/pairs'
import type { ClashRun } from '../round-clash/types'

/** By issue, metres of its deepest crossing in this search. One that is not in it is not here. */
export function depthsOf(issues: readonly Issue[], run: ClashRun | null | undefined): ReadonlyMap<string, number> {
  const out = new Map<string, number>()
  if (!run) return out
  const deep = new Map(run.clashes.map((c) => [pairOf(run, c), c.depth ?? 0]))
  // With the ids of these versions, when they changed.
  const now = (pair: string): string => { const e = run.renamed && endsOf(pair); return e && e.every((x) => x.g) ? joined(`${e[0].stream}|${run.renamed![e[0].g] ?? e[0].g}`, `${e[1].stream}|${run.renamed![e[1].g] ?? e[1].g}`) : pair }
  for (const i of issues) for (const pair of i.clash?.pairs ?? []) { const d = deep.get(now(pair)); if (d !== undefined) out.set(i.guid, Math.max(d, out.get(i.guid) ?? 0)) }
  return out
}

/** A clash weighs as an error of the data, unless somebody said otherwise. */
const weight = (i: Issue): number => (i.priority === 'critical' ? 0 : i.priority === 'low' ? 3 : i.clash ? (i.clash.cause.startsWith('duplicates') ? 2 : 1) : i.priority === 'high' ? 1 : 2)
/** What is late goes before; two that weigh the same, in the order they were made: the review makes the worst first. */
export const worstFirst = (today: string, depths: ReadonlyMap<string, number> = new Map()) => (a: Issue, b: Issue): number =>
  Number(isOverdue(b, today)) - Number(isOverdue(a, today)) || weight(a) - weight(b) || Number(!!b.clash) - Number(!!a.clash) || (depths.get(b.guid) ?? 0) - (depths.get(a.guid) ?? 0) || (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.n - b.n
