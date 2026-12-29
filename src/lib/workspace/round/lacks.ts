// What the current version changed and an option does not have. The option was
// made from an earlier version, and the current one went on: each thing changed,
// added or removed since then is looked for in the option. "It still is as it
// was" is something it lacks; what nobody can tell is said, and is never counted
// as "nothing is missing".

import type { ChangeKind } from '../../compare/revision-types'
import type { ModelSnapshot } from '../../compare/types'
import { officialOf } from '../projects/lines'
import { inStream, latestIn, streamOf, type Delivery } from '../projects/model'
import { loadProjects } from '../projects/store'
import { matchElements, type Elements } from './elements'
import { knownBetween } from './free'
import { originOf } from './origin'
import { modelOf } from './prepare'
import type { RoundChange, RoundElement } from './types'

export interface Lacked {
  el: RoundElement
  /** What the current version did with it. */
  did: 'changed' | 'added' | 'removed'
  kind: ChangeKind
  /** What it did with it, as the comparison says it. */
  summary?: RoundChange['summary']
  /**
   * - `lacks`: the option has it as it was: without what was changed, without what was added, or with what was removed.
   * - `differs`: the two changed it, each one in its way.
   * - `gone`: the option took out what the current version changed.
   * - `unknown`: nobody can tell.
   */
  option: 'lacks' | 'differs' | 'gone' | 'unknown'
}
export type NotKnown =
  /** The version it was made from is not here, or was never written down. */
  | 'no-origin'
  /** It does not look like any of the versions more than like another. */
  | 'not-told'
  /** One of the three models is not kept, and cannot be read again. */
  | 'no-model'
  /** The identifiers were made again in one of them. */
  | 'new-ids'
  /** One of them does not look like the same building. */
  | 'other-model'
export type Lacks =
  | { known: false; why: NotKnown; /** Which of the three. */ of?: 'origin' | 'current' | 'option' }
  | {
    known: true
    /** By weight, as in a round. What the option has too is only counted. */
    pieces: Lacked[]
    counts: Record<Lacked['option'], number>
    /** Of what the current version did, how much the option has too. */
    has: number
    /** The whole model was moved, or turned, since then, and the option was not. */
    moved?: true
    /** There are more changes than a comparison keeps: there may be more missing. */
    cut?: true
  }

const pair = (before: ModelSnapshot, after: ModelSnapshot, known?: ReadonlyMap<string, string>): Elements => matchElements({ before, after, failedBefore: new Set(), failsNow: new Set(), failure: null, known })
const NONE: Record<Lacked['option'], number> = { lacks: 0, differs: 0, gone: 0, unknown: 0 }

/** Pure. `known`: ids of the origin that are another in the current version, when the versions in between say it. */
export function lacksOf(o: { origin: ModelSnapshot | null; current: ModelSnapshot | null; option: ModelSnapshot | null; known?: ReadonlyMap<string, string> }): Lacks {
  const { origin, current, option } = o
  if (!origin || !current || !option) return { known: false, why: 'no-model', of: !origin ? 'origin' : !current ? 'current' : 'option' }
  const went = pair(origin, current, o.known), its = pair(origin, option), both = pair(current, option)
  const bad = (e: Elements): NotKnown | null => (e.model.failure ? 'other-model' : e.model.guidRegenerated ? 'new-ids' : null)
  const a = bad(went), b = bad(its) ?? bad(both)
  if (a || b) return { known: false, why: (a ?? b)!, of: a ? 'current' : 'option' }

  const pieces: Lacked[] = []; let has = 0
  const say = (x: Omit<Lacked, 'option'>, option: Lacked['option'] | 'has'): void => { if (option === 'has') has++; else pieces.push({ ...x, option }) }
  for (const c of went.model.changes) {
    const x = { el: c.el, kind: c.kind, summary: c.summary, did: c.kind === 'added' ? 'added' as const : c.kind === 'removed' ? 'removed' as const : 'changed' as const }
    if (!c.el.g) { say(x, 'unknown'); continue }
    if (x.did === 'added') { const now = both.now(c.el.g); say(x, now.at === 'here' ? 'has' : now.at === 'gone' ? 'lacks' : 'unknown'); continue }
    const g = c.el.was ?? c.el.g, now = its.now(g)
    if (now.at === 'unknown') { say(x, 'unknown'); continue }
    if (x.did === 'removed') { say(x, now.at === 'here' ? 'lacks' : 'has'); continue }
    if (now.at === 'gone') { say(x, 'gone'); continue }
    // Not touched in the option: it is as it was, before the current version changed it.
    if (now.ids.every((id) => !its.kindOf(id))) { say(x, 'lacks'); continue }
    const same = both.now(c.el.g)
    say(x, same.at === 'here' ? (same.ids.every((id) => !both.kindOf(id)) ? 'has' : 'differs') : same.at === 'gone' ? 'differs' : 'unknown')
  }
  // Left over on both sides and not recognised: they were not said to be new or removed.
  const doubt = went.model.notCompared.notRecognised, more = doubt ? doubt.before + doubt.after : 0, all = Object.entries(went.model.byKind).reduce((n, [k, x]) => (k === 'unchanged' ? n : n + (x ?? 0)), 0)
  const counts = pieces.reduce((n, p) => ({ ...n, [p.option]: n[p.option] + 1 }), { ...NONE, unknown: more })
  const place = (e: Elements): string => JSON.stringify([e.model.originShift?.map((n) => Math.round(n * 1000)) ?? null, e.model.turn ?? 0, e.model.scale ?? 1]), still = JSON.stringify([null, 0, 1])
  return { known: true, pieces, counts, has, ...(place(went) !== still && place(its) !== place(went) ? { moved: true as const } : {}), ...(all > went.model.changes.length ? { cut: true as const } : {}) }
}
/** Nothing is missing, and that is certain. */
export const lacksNothing = (l: Lacks): boolean => l.known && !l.pieces.length && !l.counts.unknown && !l.moved && !l.cut

/**
 * For the screen. It does not trust the order in which the files came: the
 * option is looked at beside every version. `since`: the versions that came
 * after the oldest one whose elements it still has; empty = it has the ones of
 * the current version. `from`: which one it was made from, when it can be told.
 * Null when it was stopped, or the option is not there.
 */
export async function lacksIn(projectId: string, stream: string, signal?: AbortSignal): Promise<{ lacks: Lacks; since: Delivery[] | null; from?: Delivery; origin?: Delivery; current?: Delivery } | null> {
  const p = loadProjects().find((x) => x.id === projectId), d = p && latestIn(p, stream), current = p && latestIn(p, officialOf(stream))
  if (!p || !d || streamOf(d) !== stream) return null
  if (!current) return { lacks: { known: false, why: 'no-origin' }, since: null }
  const read = async (x: Delivery): Promise<ModelSnapshot | null> => (await modelOf(x, signal)).snapshot
  try {
    const its = await read(d), { from, since: origin, unread, hole } = await originOf(p, stream, its, { read, signal })
    if (signal?.aborted) return null
    if (!its) return { lacks: { known: false, why: 'no-model', of: 'option' }, since: null, current }
    const no = (why: NotKnown, of?: 'origin' | 'current'): { lacks: Lacks; since: null; origin?: Delivery; current: Delivery } => ({ lacks: { known: false, why, ...(of ? { of } : {}) }, since: null, ...(unread[0] ? { origin: unread[0] } : {}), current })
    if (unread.includes(current)) return no('no-model', 'current')
    const now = await read(current), chain = inStream(p, officialOf(stream))
    if (!origin) { const l = lacksOf({ origin: now, current: now, option: its }); return l.known ? no(unread.length ? 'no-model' : 'not-told', unread.length ? 'origin' : undefined) : { lacks: l, since: null, current } }
    // One that is not here, after the oldest that it looks like, changes nothing: what is compared is that one and the current one. Before it, it may be the one it was made from.
    if (unread.some((x) => chain.indexOf(x) < chain.indexOf(origin))) return no('no-model', 'origin')
    if (hole) return no('no-origin')
    const since = chain.slice(chain.indexOf(origin) + 1), told = from ? { from } : {}
    if (!since.length) return { lacks: { known: true, pieces: [], counts: { ...NONE }, has: 0 }, since, ...told, origin, current }
    const was = await read(origin), known = was ? (await knownBetween(projectId, origin.id, current.id, was))?.known : undefined
    if (signal?.aborted) return null
    return { lacks: lacksOf({ origin: was, current: now, option: its, known }), since, ...told, origin, current }
  } catch (e) { if (signal?.aborted) return null; throw e }
}
