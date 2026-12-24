// ─── What somebody decided to leave as it is ─────────────────────────────────
// Pure. From the log of decisions, and only what still holds in this version: an
// accepted clash that is deeper now is not accepted any more. It is there and it
// is known; it is never counted as solved.

import { isNow, printOfClash, printsOf, standings, type Ctx } from '../decide/print'
import type { Decision } from '../decide/types'
import type { Round } from '../round/types'
import type { ClashRun } from '../round-clash/types'

export interface AcceptedLine { /** Of a problem. */ rule?: string; /** Of a clash: index in ClashRun.causes. */ cause?: number; n: number; why: string; by: string; at: string }

/** One line per decision and per kind of thing, the last one first. */
export function acceptedIn(o: { round: Round; run: ClashRun | null; log: readonly Decision[]; ctx: Ctx }): AcceptedLine[] {
  const { round, run, log, ctx } = o, out = new Map<string, AcceptedLine>()
  const add = (d: Decision | undefined, of: Pick<AcceptedLine, 'rule' | 'cause'>, n: number): void => {
    if (!d) return
    // One decision about thousands of things is written in several lines, with the same moment and the same reason.
    const key = JSON.stringify([d.at, d.by, d.why, of]), had = out.get(key)
    if (had) had.n += n; else out.set(key, { ...of, n, why: d.why ?? '', by: d.by, at: d.at })
  }
  const items = round.items.filter((i) => !i.old && isNow(i)), all = printsOf(items)
  standings(all, log, ctx).forEach((s, k) => { if (s.state === 'accepted') add(s.by, { rule: items[k].rule }, 1) })
  if (run) {
    const cause = new Map(run.causes.flatMap((c, k) => c.clashes.map((i) => [i, k] as const)))
    standings(run.clashes.map((_, i) => printOfClash(run, i)), log, ctx).forEach((s, i) => { if (s.state === 'accepted') add(s.by, cause.has(i) ? { cause: cause.get(i)! } : {}, 1) })
  }
  return [...out.values()].sort((a, b) => b.at.localeCompare(a.at) || b.n - a.n)
}
