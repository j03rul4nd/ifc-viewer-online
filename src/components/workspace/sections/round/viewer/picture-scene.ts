// What the picture of an issue shows, from the issue alone: who gives seventeen
// from a list has not looked at them one by one, and each one still needs its
// picture for who gets it and for the client. Pure.

import type { Issue } from '../../../../../lib/workspace/issues/model'
import { endsOf, pairOf } from '../../../../../lib/workspace/round-clash/pairs'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { CLASH_COLORS } from './colors'
import { endsInOrder, inOrder, restOf } from './ends'
import type { ReviewScene, ScenePart } from './ReviewViewer'

const MOST = 200

/** Of many crossings, the deepest: it is the one that the words of the issue measure. `run`: the last search. Where they cross is only taken from it when it is of these same versions. Null: nothing of it has a place. */
export function pictureScene(i: Pick<Issue, 'guid' | 'clash' | 'origin' | 'elements'>, run: ClashRun | null): ReviewScene | null {
  const v = i.clash?.versions, pairs = new Set(i.clash?.pairs ?? [])
  if (v && pairs.size) {
    const mine = run && run.sides.every((s) => !(s.stream in v) || v[s.stream] === s.deliveryId) ? run.clashes.reduce((best, c, k) => (pairs.has(pairOf(run, c)) && (best < 0 || (c.depth ?? 0) > (run.clashes[best].depth ?? 0)) ? k : best), -1) : -1
    if (run && mine >= 0) {
      const more = restOf(run, mine), parts = endsInOrder(run, mine).map((e, k): ScenePart => ({ d: run.sides[e.d].deliveryId, ids: e.g ? [e.g] : [], color: CLASH_COLORS[k], ...(more[k].length ? { more: more[k] } : {}) }))
      return { key: i.guid, parts, show: [...new Set(parts.map((x) => x.d))], at: run.clashes[mine].at }
    }
    const all = [...pairs].slice(0, MOST).flatMap((p) => { const e = endsOf(p); return e && e[0].g && e[1].g && v[e[0].stream] && v[e[1].stream] ? [e] : [] })
    if (all.length) all[0] = inOrder(all[0], run, i.elements)
    if (all.length) {
      const parts = all[0].map((e, k): ScenePart => { const more = [...new Set(all.slice(1).flatMap((x) => x.filter((y) => y.stream === e.stream && y.g !== e.g && !all[0].some((z) => z.g === y.g)).map((y) => y.g)))]; return { d: v[e.stream]!, ids: [e.g], color: CLASH_COLORS[k], ...(more.length ? { more } : {}) } })
      return { key: i.guid, parts, show: [...new Set(parts.map((x) => x.d))] }
    }
    return null
  }
  const ids = i.elements.map((e) => e.g).filter(Boolean).slice(0, MOST)
  return i.origin?.deliveryId && ids.length ? { key: i.guid, parts: [{ d: i.origin.deliveryId, ids }], show: [i.origin.deliveryId] } : null
}
