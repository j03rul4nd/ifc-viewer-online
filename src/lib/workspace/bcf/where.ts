// Of which version of here the elements of a BCF are: it may be of another job,
// or of a version that is not the newest.

import type { BcfTopic } from '../../../types'
import { officialStreams } from '../projects/lines'
import { streamOf, type Delivery, type Project } from '../projects/model'
import { getSnapshot } from '../round/store'

export interface Where {
  /** Elements that the file names. */
  of: number
  /** In the newest version of each discipline. */
  now: Array<{ delivery: Delivery; n: number }>
  /** Not in the newest one, and in one before. */
  before: Array<{ delivery: Delivery; n: number }>
  /** In no version that could be looked at. */
  none: number
  /** Versions whose elements are not kept in this browser: nothing is said of them. */
  unread: Delivery[]
}
export const elementsIn = (topics: readonly BcfTopic[]): Set<string> => new Set(topics.flatMap((t) => t.viewpoints.flatMap((v) => v.componentGuids ?? [])))

export type Ids = (deliveryId: string) => Promise<ReadonlySet<string> | null>
export const idsOf: Ids = async (id) => { const s = await getSnapshot(id).catch(() => null); return s && new Set(s.elements.flatMap((e) => (e.globalId ? [e.globalId] : []))) }

/** Null when the file names no element, or the project has no version to look in. */
export async function whereAre(p: Project, wanted: ReadonlySet<string>, read: Ids = idsOf): Promise<Where | null> {
  if (!wanted.size || !p.deliveries.length) return null
  const out: Where = { of: wanted.size, now: [], before: [], none: 0, unread: [] }, left = new Set(wanted), chains = officialStreams(p).map((s) => p.deliveries.filter((d) => streamOf(d) === s))
  const look = async (d: Delivery, into: Where['now']): Promise<void> => { const ids = await read(d.id); if (!ids) { out.unread.push(d); return } const n = [...left].filter((g) => ids.has(g)); if (n.length) into.push({ delivery: d, n: n.length }); for (const g of n) left.delete(g) }
  for (const c of chains) await look(c[c.length - 1], out.now)
  for (const c of chains) for (let k = c.length - 2; k >= 0 && left.size; k--) await look(c[k], out.before)
  out.none = left.size
  return out
}
