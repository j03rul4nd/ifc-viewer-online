// "What changed since the version before, and what of what was decided still
// holds?" The numbers were in four places: here they are together. Pure. What
// nobody could tell is counted apart, and never as something that went well.

import { clashCheck, isOpen, ofToday, originStream, stillAsked, wordsOf, type Issue } from '../issues/model'
import { streamOf } from '../projects/model'
import { upToDate } from '../round-clash/follow'
import { outWith } from '../round-clash/place'
import type { ClashRun } from '../round-clash/types'
import { wentWith } from './itself'
import type { ReviewInput } from './review'

export type Fate = 'still' | 'fixed' | 'gone' | 'unknown'
export interface OldIssue { issue: Issue; is: Fate; /** Of what it was about, how many are left. */ left?: number; of?: number; /** Its person said it was done. */ claimed: boolean; /** Somebody closed it, and it still fails. */ closed?: true }
export interface Since {
  /** Null when there was no search with the version before, or a model is out of its place: nothing is new or gone then. */
  clashes: { new: number; same: number; unknown: number; went: Array<{ clash: ClashRun['clashes'][number]; is: 'resolved' | 'gone' }>; lost: number; /** The ones that could not be told: they are named, and not only counted. */ untold: Array<ClashRun['clashes'][number]>; /** Said against the version before with the others as they are today: whoever came first, it is the same. */ today?: true } | null
  /** The ones given to somebody before this version came. */
  issues: OldIssue[]
}

/** `before`: the search `trend` was compared with, whole. */
export function sinceOf(i: ReviewInput, before: ClashRun | null): Since {
  const { project: p, delivery: d, trend: t } = i, stream = streamOf(d), round = i.elsewhere ? upToDate(i.round, p, true) : i.round
  const own = before?.sides.findIndex((s) => s.stream === stream) ?? -1
  const old = t?.fromId && before && !outWith(i.clashes, d.id) ? t.before.flatMap((x) => { const c = before.clashes[x.i]; return c && (own < 0 || c.a.d === own || c.b.d === own) ? [{ clash: c, is: x.state }] : [] }) : null
  const alone = wentWith(i.clashes, d.id, i.round.fromId), now = (s: string): number => t!.now.filter((x) => x.state === s).length
  const clashes: Since['clashes'] = old ? { new: now('new'), same: now('same'), unknown: now('unknown'), untold: [...t!.now.flatMap((x, k) => (x.state === 'unknown' && i.clashes?.clashes[k] ? [i.clashes.clashes[k]] : [])), ...(alone ? [] : old.flatMap((x) => (x.is === 'unknown' ? [x.clash] : [])))], ...(alone ? { went: alone, lost: 0, today: true as const } : { went: old.flatMap((x) => (x.is === 'unknown' ? [] : [{ clash: x.clash, is: x.is }])), lost: old.filter((x) => x.is === 'unknown').length }) } : null

  const issues = i.issues.flatMap((y): OldIssue[] => {
    const x = ofToday(y, p)
    if (x.projectId !== p.id || !wordsOf(x, p).some((y) => y.id === d.id)) return []
    // Made in this version, or with these very files: it has nothing to say about it.
    if (x.origin ? x.origin.deliveryId === d.id || originStream(x.origin, p) !== stream : x.clash?.versions ? x.clash.versions[stream] === d.id : x.created >= d.at) return []
    if (!isOpen(x)) {
      // Closed is closed, unless what it was about is still there: that is the one thing to say.
      const q = x.origin && round.proposals.find((y) => y.guid === x.guid && !y.clash), on = !x.origin || round.model.failure || q ? null : stillAsked(x, round)
      return on ? [{ issue: x, claimed: false, is: 'still', ...on, closed: true }] : []
    }
    const claimed = x.said?.[x.said.length - 1]?.what === 'done'
    if ((x.clash || x.lost) && !x.origin) {
      const c = clashCheck(x, p, (id) => (id === d.id ? round : null))
      return [{ issue: x, claimed, ...(c && 'left' in c ? { is: c.state, left: c.left, of: c.of } : { is: c?.state === 'gone' && !c.rest ? 'gone' : 'unknown' }) }]
    }
    const q = round.proposals.find((y) => y.guid === x.guid && !y.clash)
    if (q) return [{ issue: x, claimed, is: q.suggest === 'resolve' ? 'fixed' : q.suggest === 'reopen' ? 'still' : q.gone && q.gone === q.of ? 'gone' : 'unknown' }]
    // Nothing is proposed about one that still fails; with other rules nobody knows.
    const on = x.origin && x.origin.checkKey !== d.checkKey && !round.model.failure ? stillAsked(x, round) : null
    if (on) return [{ issue: x, claimed, is: 'still', ...on }]
    return [{ issue: x, claimed, is: x.origin && x.origin.checkKey === d.checkKey && !round.model.failure ? 'still' : 'unknown' }]
  })
  return { clashes, issues }
}
