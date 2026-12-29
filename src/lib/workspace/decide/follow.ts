// ─── Which elements the next version is asked about ──────────────────────────
// Pure, and small: a round imports it. An id is followed from the version it was
// decided in, whichever that is, and once per id. The decisions taken back too:
// taking back the "take back" must find them where they are.

import { isOption, officialOf } from '../projects/lines'
import type { ClashRun } from '../round-clash/types'
import type { Decision } from './types'

export function idsToFollow(log: readonly Decision[], runs: ReadonlyArray<Pick<ClashRun, 'sides' | 'clashes'>>, stream: string): string[] {
  const place = officialOf(stream), out = new Set<string>()
  for (const d of log) {
    if (isOption(d.stream) && d.stream !== stream) continue
    for (const p of d.prints) {
      if (p.k === 'clash') { for (const e of [p.a, p.b]) if (e.g && e.s === place) out.add(e.g); continue }
      if (d.stream !== stream && d.stream !== place) continue
      for (const g of p.ids ?? []) out.add(g)
      if (p.g === null) continue
      // A problem between two elements names both in its key.
      const rest = p.key.slice(p.rule.length + 1)
      for (const g of rest === p.g ? [p.g] : [p.g, ...rest.split('~')]) out.add(g)
    }
  }
  for (const r of runs) {
    const mine = new Set(r.sides.flatMap((s, i) => (officialOf(s.stream) === place ? [i] : [])))
    if (mine.size) for (const c of r.clashes) for (const e of [c.a, c.b]) if (e.g && mine.has(e.d)) out.add(e.g)
  }
  return [...out]
}
