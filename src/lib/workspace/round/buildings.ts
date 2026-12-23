// ─── Which versions of a chain are of another building (pure) ────────────────
// A chain that somebody broke is a row of stretches: house, hospital, house. The
// round of the first of each one says that it is another model than the one
// before it, but only the hospital is out of place.

import { inStream, streamOf, type Delivery, type Project } from '../projects/model'
import { nameLikeness } from './intake'

/** A delivery and the ones after it in its chain, up to the next that is another model again. */
export function buildingFrom(project: Project, deliveryId: string, isOther: (d: Delivery) => boolean): Delivery[] {
  const d = project.deliveries.find((x) => x.id === deliveryId)
  if (!d) return []
  const chain = inStream(project, streamOf(d)), at = chain.indexOf(d), end = chain.findIndex((x, i) => i > at && isOther(x))
  return chain.slice(at, end < 0 ? undefined : end)
}

/** By their names and the project their files say: does it sound more like these than like those? */
export function soundsMoreLike(d: Delivery, these: readonly Delivery[], those: readonly Delivery[]): boolean {
  const best = (l: readonly Delivery[]): number => Math.max(0, ...l.map((x) => nameLikeness(d.fileName, x.fileName) + (d.gid && d.gid === x.gid ? 1 : 0)))
  return best(these) > best(those)
}

/**
 * The versions out of place, asked from the page of one that broke the chain:
 * they are that one and the ones after it, or, when it is the first building
 * again, the ones before it.
 */
export function outOfPlace(project: Project, deliveryId: string, isOther: (d: Delivery) => boolean): Delivery[] {
  const own = buildingFrom(project, deliveryId, isOther)
  if (!own.length) return []
  const chain = inStream(project, streamOf(own[0])), home = buildingFrom(project, chain[0].id, isOther), at = chain.indexOf(own[0])
  if (at <= home.length) return own
  let from = at - 1
  while (from > 0 && !isOther(chain[from])) from--
  const between = chain.slice(from, at)
  return soundsMoreLike(own[0], home, between) ? between : own
}
