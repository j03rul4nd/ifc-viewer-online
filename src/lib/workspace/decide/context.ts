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
  /** Of an option: ids of the versions that came after the one it was made from → the ids they had in that one (`backTo`). */
  back?: ReadonlyMap<string, string>
}
/**
 * An option was made from v1 and v2 gave a wall another id: what was accepted of
 * it in v2 is of the same wall, and the option has it with the id of v1.
 * `after`: the rounds of the versions after that one, in order.
 */
export function backTo(after: readonly Round[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const r of after) for (const { el } of [...r.items, ...r.model.changes]) if (el?.was && el.g && el.was !== el.g) out.set(el.g, out.get(el.was) ?? el.was)
  return out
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
  const base = isOption(stream) ? lineOf(p, stream)?.from : undefined, last = isOption(stream) ? (base ? at.get(base) ?? -1 : -1) : here
  /** The place of the version that an option became, when it is this one or one before it: what was decided on the option goes on. */
  const became = (s: string): number | null => { const as = isOption(s) && officialOf(s) === own ? lineOf(p, s)?.end?.as : undefined, n = as ? at.get(as) : undefined; return n !== undefined && n <= last ? n : null }
  return {
    rename: (g, s) => {
      const w = way(s), to = w ? w.rename(g, s) : g, was = s === own ? i.back?.get(g) : undefined
      // What the round itself knows goes first: against v2, it already follows the ids of v2.
      return was === undefined || (to !== null && to !== g) ? to : (w ? w.rename(was, s) : was) ?? to
    },
    why: (g, s) => way(s)?.why(s === own ? i.back?.get(g) ?? g : g, s) ?? null,
    today: i.today ?? localDay(), deliveryId: delivery.id, stream,
    after(id) {
      const d = p.deliveries.find((x) => x.id === id)
      // Deleted, and what was decided in it stays: whatever is there now is another version.
      if (!d) return true
      const s = streamOf(d)
      if (s === stream) return at.get(id)! < here
      const as = became(s); if (as !== null) return as < here
      // An option comes after the version it was made from, and the ones before that.
      if (s === own) return base ? at.get(id)! <= (at.get(base) ?? -1) : d.at < delivery.at
      return latestIn(p, s)?.id !== id && inStream(p, s).length > 0
    },
    became: (s) => became(s) !== null,
    asks: (s) => inStream(p, s).length > 0,
    ...(open ? { open: (guid: string) => open.has(guid) } : {}),
  }
}
