// ─── Where a decision is looked at from ──────────────────────────────────────
// Pure. What the rounds say of the ids somebody decided about, and what comes
// after what. Every round carries the whole way of the ids it followed, from the
// version of each decision (round/compute), so the round on screen is enough for
// its discipline, and the one of the last version of each other discipline for
// the other end of a clash.
//
// An id that is in this version is the same element: that is what a GlobalId is.
// The way is only needed when it is not, and then a version that could not be
// compared, or a round that was lost, breaks it: the id is in neither file, the
// round says that it lost it, and it is not taken for accepted.

import { isOpen, localDay, type Issue } from '../issues/model'
import { isOption, lineOf, officialOf } from '../projects/lines'
import { inStream, latestIn, streamOf, type Delivery, type Project } from '../projects/model'
import type { Round } from '../round/types'
import type { Ctx } from './print'

export interface CtxInput {
  project: Project
  delivery: Delivery
  round: Round | null
  /** By discipline, the round of the version its elements are looked for in. Without it, an element of another discipline is known by its id alone. */
  rounds?: ReadonlyMap<string, Round | null>
  issues?: readonly Issue[]
  today?: string
}

/** What one round knows of an id, whatever version it is from. */
function wayIn(r: Round): Pick<Required<Ctx>, 'rename' | 'why'> {
  const gone = new Set(r.gone), link = new Map<string, string>()
  // Decided in the version before after this round was made: it was not followed then, and the round still says which is which.
  for (const { el } of [...r.items, ...r.model.changes]) if (el?.was && el.g && el.was !== el.g) link.set(el.was, el.g)
  const last = (g: string): string => r.renamed?.[g] ?? link.get(g) ?? g
  return {
    rename: (g) => (r.lost?.[g] || gone.has(last(g)) ? null : last(g)),
    why: (g) => r.lost?.[g] ?? (r.model.guidRegenerated && last(g) === g && !gone.has(g) ? 'not-recognised' : null),
  }
}

export function contextOf(i: CtxInput): Ctx {
  const { project: p, delivery } = i, stream = streamOf(delivery), own = officialOf(stream), ways = new Map<string, ReturnType<typeof wayIn> | null>()
  const way = (s: string): ReturnType<typeof wayIn> | null => {
    const k = officialOf(s)
    if (!ways.has(k)) { const r = k === own ? i.round : i.rounds?.get(k); ways.set(k, r ? wayIn(r) : null) }
    return ways.get(k)!
  }
  const at = new Map(p.deliveries.map((d, n) => [d.id, n])), here = at.get(delivery.id) ?? Infinity, open = i.issues && new Set(i.issues.filter(isOpen).map((x) => x.guid))
  const base = isOption(stream) ? lineOf(p, stream)?.from : undefined
  return {
    rename: (g, s) => { const w = way(s); return w ? w.rename(g, s) : g },
    why: (g, s) => way(s)?.why(g, s) ?? null,
    today: i.today ?? localDay(), deliveryId: delivery.id, stream,
    after(id) {
      const d = p.deliveries.find((x) => x.id === id)
      // Deleted, and what was decided in it stays: whatever is there now is another version.
      if (!d) return true
      const s = streamOf(d)
      if (s === stream) return at.get(id)! < here
      // An option comes after the version it was made from, and the ones before that.
      if (s === own) return base ? at.get(id)! <= (at.get(base) ?? -1) : d.at < delivery.at
      return latestIn(p, s)?.id !== id && inStream(p, s).length > 0
    },
    asks: (s) => inStream(p, s).length > 0,
    ...(open ? { open: (guid: string) => open.has(guid) } : {}),
  }
}
