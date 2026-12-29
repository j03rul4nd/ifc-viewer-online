// Of which model is an element that an issue speaks of.

import { originStream, type Issue } from '../issues/model'
import { officialStreams } from '../projects/lines'
import { latestIn, streamOf, type Delivery, type Project } from '../projects/model'
import { idsIn, streamsOf } from '../round-clash/pairs'
import type { About } from './about'

/** The version in which an issue speaks of an element. */
export function versionOfIssue(p: Project, i: Pick<Issue, 'origin' | 'clash'>, g: string): Delivery | null {
  const s = i.origin ? originStream(i.origin, p) : i.clash ? streamsOf(i.clash.pairs).find((x) => idsIn(i.clash!.pairs, x).includes(g)) : officialStreams(p).length === 1 ? officialStreams(p)[0] : undefined
  const id = i.origin?.deliveryId ?? (s === undefined ? undefined : i.clash?.versions?.[s]), d = s === undefined ? undefined : p.deliveries.find((x) => x.id === id && streamOf(x) === s) ?? latestIn(p, s)
  return d ?? null
}
/** One element of an issue, to ask what it is. Null when nobody can say of which model it is. */
export function thingOfIssue(p: Project | undefined, i: Pick<Issue, 'origin' | 'clash'>, e: { g: string; n?: string; c?: string }): About | null {
  const d = p && e.g ? versionOfIssue(p, i, e.g) : null
  return p && d ? { kind: 'element', project: p, delivery: d, el: { g: e.g, n: e.n ?? '', c: e.c ?? '' } } : null
}
