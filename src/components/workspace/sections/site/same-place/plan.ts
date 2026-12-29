// A place on the plan is one mark with its number, wherever each photo of it is.

import type { Mark } from '../PlanView'
import type { Viewpoint } from '../../../../../lib/evidence/same-place/viewpoints'

/** `say`: what it is, and its last photo. Its photos stay where they are: only the mark is one. */
export const markPlace = (m: Mark, v: Viewpoint | null, say: (v: Viewpoint) => string): Mark => (v ? { ...m, place: { id: v.list[0].id, at: v.centre, last: v.last, label: say(v) } } : m)
