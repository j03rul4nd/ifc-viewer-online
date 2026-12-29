// ─── What the rules say of a version, in two copies of it ────────────────────
// Somebody checks it again with other rules and somebody else has the answer of
// before. The two are never both good: one of them stays, whole (its figures, its
// problems and what is behind it), and it is the same one in every computer. Pure.

import type { Agreed } from '../share/twice'
import { checkKey, type Delivery, type PastCheck, type Project } from './model'

const CHECKED = ['checkKey', 'rules', 'score', 'total', 'errors', 'warnings', 'byRule', 'ids', 'notRun', 'newIssues', 'fixedIssues', 'recount', 'checked'] as const satisfies ReadonlyArray<keyof PastCheck>
/** The same in two computers when they say the same: the hour of the check is of each one. */
const saysOf = (d: Delivery): string => JSON.stringify([d.checkKey, d.total, d.score, d.newIssues, d.fixedIssues, !!d.recount, (d.was ?? []).map((w) => w.checkKey)])
export const deliveryValues = (d: Delivery): { check: string; note: string } => ({ check: saysOf(d), note: d.note ?? '' })

/** `key`: the rules that the project has now. */
function theirsHolds(mine: Delivery, theirs: Delivery, key: string, who: 'mine' | 'theirs' | 'both' | null): boolean {
  if (who === 'mine' || who === 'theirs') return who === 'theirs'
  const [a, b] = [saysOf(mine), saysOf(theirs)]
  if (a === b) return false
  // The same answer: which of its figures are compared with what is decided by the choices of the project (./lines-join).
  if (mine.checkKey === theirs.checkKey) return who === null ? false : !!mine.recount !== !!theirs.recount ? !!mine.recount : b > a
  if ((mine.checkKey === key) !== (theirs.checkKey === key)) return theirs.checkKey === key
  // One of them already knew what the other says, and something came after.
  const after = (x: Delivery, y: Delivery): boolean => !!x.was?.some((w) => w.checkKey === y.checkKey)
  if (after(theirs, mine) !== after(mine, theirs)) return after(theirs, mine)
  const at = (d: Delivery): string => d.checked ?? d.at
  return at(theirs) === at(mine) ? b > a : at(theirs) > at(mine)
}
/** The same version in the two copies. */
export function joinDelivery(mine: Delivery, theirs: Delivery, check: Project['check'], agreed?: Agreed): Delivery {
  const who = agreed?.(`d|${mine.id}`, deliveryValues(mine), deliveryValues(theirs)), out: Delivery = { ...mine }
  if (theirsHolds(mine, theirs, checkKey(check), who?.('check') ?? null)) {
    for (const k of [...CHECKED, 'was'] as const) { delete (out as Partial<Delivery>)[k]; if (theirs[k] !== undefined) Object.assign(out, { [k]: theirs[k] }) }
  }
  const note = who?.('note'), said = note === 'theirs' || (note !== 'mine' && !mine.note) ? theirs.note : mine.note
  if (said) out.note = said; else delete out.note
  return out
}

export const versions = (l: readonly Project[]): Map<string, Delivery> => new Map(l.flatMap((p) => p.deliveries.map((d) => [d.id, d] as const)))
/** The versions that say another thing once the two copies are joined. */
export function otherCheck(before: readonly Project[], after: readonly Project[]): Array<{ was: Delivery; now: Delivery }> {
  const now = versions(after)
  return [...versions(before).values()].flatMap((was) => { const d = now.get(was.id); return d && d.checkKey !== was.checkKey ? [{ was, now: d }] : [] })
}
