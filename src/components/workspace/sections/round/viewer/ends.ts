// The two elements of a crossing in the order its sentence names them: "The
// ground crosses 15 elements" has the ground first and in the first colour, in
// the review, in the list and in the picture.

import type { ClashElement, ClashRun } from '../../../../../lib/workspace/round-clash/types'

export function endsInOrder(run: Pick<ClashRun, 'causes' | 'clashes'>, at: number): [ClashElement, ClashElement] {
  const c = run.clashes[at], main = run.causes.find((x) => x.clashes.includes(at))?.main
  return main && c.b.d === main.d && c.b.g === main.g && !(c.a.d === main.d && c.a.g === main.g) ? [c.b, c.a] : [c.a, c.b]
}
