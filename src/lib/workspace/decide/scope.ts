// Four disciplines are crossed in one search. Each version is asked about the
// crossings it is part of: one between the pipes and the walls says nothing to
// the landscape. Pure: the search itself stays whole where it is kept.

import type { ClashRun } from '../round-clash/types'
import type { ClashTrend } from './types'

export interface Scoped { run: ClashRun; trend: ClashTrend | null; /** Left out: between two other disciplines. */ others: number; /** Left out: drawn twice inside one of the others. Nobody else is in them. Absent = none. */ twins?: number; /** It could not be measured: that it has no clashes says nothing. */ unseen?: true }

export function scopeRun(run: ClashRun, trend: ClashTrend | null, deliveryId: string): Scoped {
  const at = run.sides.findIndex((s) => s.deliveryId === deliveryId), unseen = at < 0 && run.notChecked.some((x) => x.side.deliveryId === deliveryId)
  // One that was not measured has none of its own: the ones of the others are not its. An earlier version keeps the whole search, that is of its discipline.
  const kept = run.clashes.flatMap((c, k) => (unseen ? [] : (at < 0 || c.a.d === at || c.b.d === at) ? [k] : [])), out = run.clashes.length - kept.length, twins = out && run.clashes.reduce((n, c) => n + Number(c.a.d === c.b.d && c.a.d !== at), 0), others = out - twins, more = { ...(twins ? { twins } : {}), ...(unseen ? { unseen: true as const } : {}) }
  if (!out) return { run, trend, others, ...more }
  const to = new Map(kept.map((k, n) => [k, n]))
  // A group is always of the same two models (../round-clash/causes): it is here whole or not at all.
  const causes = run.causes.filter((x) => to.has(x.show)).map((x) => ({ ...x, clashes: x.clashes.flatMap((k) => to.get(k) ?? []), show: to.get(x.show)! }))
  return {
    run: { ...run, clashes: kept.map((k) => run.clashes[k]), causes, total: unseen ? 0 : run.total - out }, others, ...more,
    trend: trend && { ...trend, now: trend.now.length ? kept.map((k) => trend.now[k]) : trend.now },
  }
}
