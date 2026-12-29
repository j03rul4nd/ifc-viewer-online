// Which models the elements of an issue are in: the ones that open with it. The
// newest file of the project is not always the one that has them.

import { officialStreams } from '../projects/lines'
import { latestIn, type Delivery, type Project } from '../projects/model'
import { originStream, type Issue } from '../issues/model'
import { idsOf, type Ids } from './where'

export interface Home {
  /** The newest version of each discipline that has some of them, the one with most of them first. */
  in: Delivery[]
  /** Every version of now was looked at, and they are in none. */
  none: boolean
}
export const elementsOf = (i: Issue): Set<string> => new Set([...i.elements.map((e) => e.g), ...i.viewpoints.flatMap((v) => v.componentGuids ?? [])])

/** Null when the issue names no element: nothing says where it is. */
export async function homeOf(i: Issue, p: Project, read: Ids = idsOf): Promise<Home | null> {
  const left = elementsOf(i); if (!left.size) return null
  const mine = i.origin && originStream(i.origin, p), seen: Array<{ d: Delivery; has: string[]; first: boolean }> = []; let unread = false
  const got: Array<{ s: string; d: Delivery; ids: ReadonlySet<string> }> = []
  for (const s of officialStreams(p)) { const d = latestIn(p, s), ids = d && await read(d.id); if (!d) continue; if (ids) got.push({ s, d, ids }); else unread = true }
  // The model that was said of a piece is the one, while it has it.
  const said = new Map(i.elements.flatMap((e) => (e.m !== undefined && got.some((x) => x.s === e.m && x.ids.has(e.g)) ? [[e.g, e.m] as const] : [])))
  for (const { s, d, ids } of got) {
    const has = [...left].filter((g) => ids.has(g) && (said.get(g) ?? s) === s); if (has.length) seen.push({ d, has, first: s === mine })
  }
  // The same element in two disciplines (a shared grid, a copied wall) opens one of them, the one it came from if it is known.
  seen.sort((a, b) => Number(b.first) - Number(a.first) || b.has.length - a.has.length)
  return { in: seen.flatMap(({ d, has }) => { const n = has.filter((g) => left.delete(g)).length; return n ? [d] : [] }), none: !unread && !seen.length }
}

/** The versions of one project are asked for once for all its issues. */
export function keepIds(read: Ids = idsOf): Ids {
  const got = new Map<string, ReturnType<Ids>>()
  return (id) => { let x = got.get(id); if (!x) { x = read(id); got.set(id, x) } return x }
}
