// ─── Any two versions of a model, only to look ───────────────────────────────
// What changed between what was sent in October and today. It is worked out as a
// round is, and it is not one: nothing is decided on it, nothing is sent from it
// and it is not kept anywhere, only the last two in memory. That is why it is a
// type of its own: what takes a Round does not take this.
//
// Identifiers that a version of the way made again are joined through that
// version, and not from end to end: a wall that moved in v2 and got a new id in
// v3 is recognised by nobody who only looks at v1 and v4.

import type { ModelSnapshot } from '../../compare/types'
import { checkKey, previous, streamOf, type Delivery, type Project } from '../projects/model'
import { loadProjects } from '../projects/store'
import { compareVersions } from './compute'
import { matchElements } from './elements'
import { findingsOf, modelOf, NoFileError, type Step } from './prepare'
import { isStale } from './stale'
import { getRound, getSnapshot } from './store'
import type { Round } from './types'

export interface FreeRound extends Pick<Round, 'projectId' | 'stream' | 'at' | 'items' | 'counts' | 'cut' | 'model' | 'quantities'> {
  /** Not the round of any delivery. */
  only: 'to-look'
  fromId: string
  toId: string
  /** Versions of the way that nobody compared with the one before: with identifiers made again, elements were recognised by their shape alone there. Absent = none. */
  unknownWay?: string[]
}

/** From the older to the newer, both included, by the version before of each one; null when neither comes from the other. Whatever order they are given in. */
export function wayBetween(p: Project, a: string, b: string): Delivery[] | null {
  const up = (from: string, to: string): Delivery[] | null => {
    const way: Delivery[] = []
    for (let d = p.deliveries.find((x) => x.id === to); d && !way.includes(d); d = previous(p, d.id)) { way.unshift(d); if (d.id === from) return way }
    return null
  }
  return a === b ? null : up(a, b) ?? up(b, a)
}

/** One comes right after the other: there is a round for that, or there can be. The newer one, or null. */
export function neighbours(p: Project, a: string, b: string): Delivery | null {
  const way = wayBetween(p, a, b)
  return way?.length === 2 ? way[1] : null
}

const usable = (p: Project, r: Round | null): r is Round => !!r && !isStale(p, r) && !r.model.failure
/** What a round says of ids that are another now: of the elements that changed or failed, and of the ones that were followed. The rest is in the models. */
const wasOf = (r: Round): Array<[string, string]> => [...r.model.changes.map((c) => c.el), ...r.items.flatMap((i) => i.el ?? [])].flatMap((e) => (e.was ? [[e.was, e.g] as [string, string]] : []))

/** GlobalId in the first version of the way → in the last one, for the ones that some version made again. */
async function followWay(p: Project, way: readonly Delivery[], first: ModelSnapshot | null, signal?: AbortSignal): Promise<{ known: Map<string, string>; missing: string[] }> {
  const at = new Map<string, string>(), missing: string[] = []
  for (const e of first?.elements ?? []) if (e.globalId) at.set(e.globalId, e.globalId)
  if (!first) return { known: new Map(), missing }
  for (let i = 1; i < way.length; i++) {
    if (signal?.aborted) break
    const r = await getRound(way[i].id), ok = usable(p, r)
    // Without its round nobody knows if the ids are the same: the two models say it, when they are kept.
    if (ok && !r.model.guidRegenerated && !r.model.changes.some((c) => c.el.was)) continue
    const [a, b] = [await getSnapshot(way[i - 1].id), await getSnapshot(way[i].id)]
    if (a && b) {
      const els = matchElements({ before: a, after: b, failedBefore: new Set(), failsNow: new Set(), failure: null })
      for (const [g, x] of at) { const n = els.now(x); if (n.at === 'here' && n.ids.length === 1) at.set(g, n.ids[0]) }
    } else if (ok) { const was = new Map(wasOf(r)); for (const [g, x] of at) { const n = was.get(x); if (n) at.set(g, n) } }
    if (!ok && !(a && b)) missing.push(way[i].label)
  }
  return { known: new Map([...at].filter(([g, x]) => g !== x)), missing }
}

/**
 * The same, for who already has the two models read (lib/compare/any): what the
 * versions in between say of the identifiers, and which of them say nothing.
 * Null when neither version comes from the other.
 */
export async function knownBetween(projectId: string, a: string, b: string, first: ModelSnapshot): Promise<{ from: string; known: Map<string, string>; missing: string[] } | null> {
  const p = loadProjects().find((x) => x.id === projectId), way = p && wayBetween(p, a, b)
  if (!p || !way) return null
  return { from: way[0].id, ...(way.length > 2 ? await followWay(p, way, first) : { known: new Map(), missing: [] }) }
}

const last = new Map<string, FreeRound>()

/**
 * What changed between two versions of one chain, whatever order they are asked
 * in. Null when it was stopped, when one of them is not there, when neither
 * comes from the other, and for two that are next to each other: those have
 * their round (`neighbours`). Throws as makeRound does when there is nothing
 * left of one of them.
 */
export async function compareAny(projectId: string, a: string, b: string, o: { signal?: AbortSignal; onStep?: (s: Step, pct: number) => void } = {}): Promise<FreeRound | null> {
  const { signal, onStep } = o, p = loadProjects().find((x) => x.id === projectId), way = p && wayBetween(p, a, b)
  if (!p || !way || way.length < 3) return null
  const from = way[0], to = way[way.length - 1], key = [...way.map((d) => d.id), checkKey(p.check)].join('|'), had = last.get(key)
  if (had) { last.delete(key); last.set(key, had); return had }
  try {
    onStep?.('model', 0)
    const now = await modelOf(to, signal, (n) => onStep?.('model', n)), found = await findingsOf(p, to, signal, { onStep })
    onStep?.('before', 0)
    const was = await modelOf(from, signal, (n) => onStep?.('before', n)), old = await findingsOf(p, from, signal)
    for (const [d, m, f] of [[to, now, found], [from, was, old]] as const) if (!f && m.failure === 'no-file') throw new NoFileError(d.fileName)
    if (signal?.aborted) return null
    onStep?.('compare', 0)
    const { known, missing } = now.snapshot ? await followWay(p, way, was.snapshot, signal) : { known: new Map<string, string>(), missing: [] }
    if (signal?.aborted) return null
    const { items, counts, cut, model, quantities, at, stream } = compareVersions({
      project: p, from: { delivery: from, findings: old, snapshot: was.snapshot }, to: { delivery: to, findings: found, snapshot: now.snapshot },
      failure: now.failure ?? was.failure, detail: now.failure === 'no-file' ? 'this' : now.failure ? now.detail : was.detail, issues: [], timings: { total: 0 }, known,
    }).round
    // The way only matters when the ids did not last.
    const doubt = missing.length > 0 && model.guidRegenerated
    const r: FreeRound = { only: 'to-look', projectId, stream, fromId: from.id, toId: to.id, at, items, counts, ...(cut ? { cut } : {}), model, quantities, ...(doubt ? { unknownWay: missing } : {}) }
    onStep?.('compare', 100)
    // With something missing it is looked at again the next time: it may be here by then.
    if (!model.failure && old && found && !missing.length) { last.set(key, r); for (const k of last.keys()) { if (last.size <= 2) break; last.delete(k) } }
    return r
  } catch (e) {
    if (signal?.aborted) return null
    throw e
  }
}
