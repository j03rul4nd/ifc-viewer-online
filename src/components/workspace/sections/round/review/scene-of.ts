// What the 3D shows of each decision. Pure.

import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { CLASH_COLORS } from '../viewer/colors'
import type { ReviewScene } from '../viewer/ReviewViewer'

/** More painted at once says nothing: the first ones are the clearest. */
const MOST = 400
/** `before`: the person asked for the version before. Null when there is nothing with a place. */
export function sceneOf(i: ReviewItem, input: ReviewInput, before: boolean): ReviewScene | null {
  const now = input.delivery.id, was = input.round.fromId, shift = input.round.model.originShift ?? undefined, run = input.clashes
  if (i.about === 'cause' && run) {
    const cause = run.causes[i.cause!], at = i.proof.kind === 'clash' ? i.proof.clash : cause.show, c = run.clashes[at]
    if (!c) return null
    const ends = [c.a, c.b].map((e, k) => ({ d: run.sides[e.d].deliveryId, ids: e.g ? [e.g] : [], color: CLASH_COLORS[k] }))
    return { key: `${i.id}@${at}`, parts: ends, show: [...new Set(ends.map((x) => x.d))], at: c.at }
  }
  const p = i.proof, ids = i.els.flatMap((e) => e.g || []).slice(0, MOST)
  const here = p.kind === 'views' ? p.now.slice(0, MOST) : p.kind === 'gone' ? [] : ids, then = p.kind === 'gone' || hasBefore(i, input) ? (p as { before: string[] }).before.slice(0, MOST) : []
  if (!here.length && !(was && then.length)) return null
  // Without the version before there is nothing to go back to; without this one, there is only that one.
  const back = !!was && then.length > 0 && (before || !here.length)
  return { key: i.id, parts: [...(here.length ? [{ d: now, ids: here }] : []), ...(was && then.length ? [{ d: was, ids: then, ...(shift ? { shift } : {}) }] : [])], show: [back ? was! : now] }
}
/** Seen in the version before it says something: a place or a shape that changed, or something that is not there. */
export const hasBefore = (i: ReviewItem, input: ReviewInput): boolean => !!input.round.fromId && i.proof.kind === 'views' && i.proof.before.length > 0
