// Four disciplines are crossed in one search. Each version is asked about the
// crossings it is part of: one between the pipes and the walls says nothing to
// the landscape. Pure: the search itself stays whole where it is kept.

import type { ClashRun } from '../round-clash/types'
import type { ClashTrend } from './types'

export interface Scoped { run: ClashRun; trend: ClashTrend | null; /** Left out: between two other disciplines. */ others: number }

export function scopeRun(run: ClashRun, trend: ClashTrend | null, deliveryId: string): Scoped {
  const at = run.sides.findIndex((s) => s.deliveryId === deliveryId), kept = run.clashes.flatMap((c, k) => (at < 0 || c.a.d === at || c.b.d === at ? [k] : [])), others = run.clashes.length - kept.length
  if (!others) return { run, trend, others }
  const to = new Map(kept.map((k, n) => [k, n]))
  // A group is always of the same two models (../round-clash/causes): it is here whole or not at all.
  const causes = run.causes.filter((x) => to.has(x.show)).map((x) => ({ ...x, clashes: x.clashes.flatMap((k) => to.get(k) ?? []), show: to.get(x.show)! }))
  return {
    run: { ...run, clashes: kept.map((k) => run.clashes[k]), causes, total: run.total - others }, others,
    trend: trend && { ...trend, now: trend.now.length ? kept.map((k) => trend.now[k]) : trend.now },
  }
}
