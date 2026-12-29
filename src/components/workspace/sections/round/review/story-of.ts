// Which version an element of a decision is in, to open its story there. In a
// clash one of the two is of another model: its story is not in the version
// under review.

import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import type { Delivery } from '../../../../../lib/workspace/projects/model'
import { idsIn, streamsOf } from '../../../../../lib/workspace/round-clash/pairs'

type In = Pick<ReviewInput, 'project' | 'delivery' | 'clashes' | 'issues' | 'built'>

/** The models that have it, among the ones of the clash; null when it is not of a clash. */
function modelsOf(input: In, item: Pick<ReviewItem, 'prints' | 'issue'>, g: string): string[] | null {
  const pairs = item.issue && input.issues.find((x) => x.guid === item.issue!.guid)?.clash?.pairs
  if (pairs) return streamsOf(pairs).filter((s) => idsIn(pairs, s).includes(g))
  const ends = item.prints.flatMap((p) => (p.k === 'clash' ? [p.a, p.b] : []))
  return ends.length ? [...new Set(ends.filter((e) => e.g === g).map((e) => e.s))] : null
}

/** Null: it cannot be said of which model it is, and no story is offered. */
export function versionOf(input: In, item: Pick<ReviewItem, 'about' | 'prints' | 'issue'>, g: string): Delivery | null {
  if (!g) return null
  // What was taken out is only in the version it was built with.
  if (item.about === 'built') { const x = input.built?.changed.find((c) => c.el.g === g); return x?.kind === 'gone' ? input.project.deliveries.find((d) => d.id === x.built.d) ?? null : input.delivery }
  const of = modelsOf(input, item, g)
  if (!of) return item.about === 'cause' ? null : input.delivery
  // The same identifier in the two models: nobody knows which one was pressed.
  if (of.length !== 1) return null
  const id = input.clashes?.sides.find((x) => x.stream === of[0])?.deliveryId
  return (id !== undefined && input.project.deliveries.find((d) => d.id === id)) || null
}
