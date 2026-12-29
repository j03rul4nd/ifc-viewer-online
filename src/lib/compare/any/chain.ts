// ─── Several versions of a model, one after another ──────────────────────────
// Each one against the one before it, with the engine of the rounds, so the
// workspace and this say the same. And of one element: in which version it
// appeared, changed or went away.

import { matchElements, type Elements } from '../../workspace/round/elements'
import type { ChangeKind } from '../revision-types'
import type { ModelSnapshot } from '../types'
import type { ModelComparison } from '../../workspace/round/types'
import type { Look } from './read'
import type { Version } from './version'

export type Pair = Elements
const NONE: ReadonlySet<string> = new Set()
/** `known`: what the versions in between say of identifiers that were made again. */
export const pairOf = (before: ModelSnapshot, after: ModelSnapshot, known?: ReadonlyMap<string, string>): Pair => matchElements({ before, after, failedBefore: NONE, failsNow: NONE, failure: null, ...(known?.size ? { known } : {}) })

/** "…-P01" goes before "…-P02": the same name, with another version number at its end. 0 when the names do not say it. */
export function byName(a: string, b: string): number {
  const x = /^(.*?)(\d+)(?:\.\w+)?$/.exec(a), y = /^(.*?)(\d+)(?:\.\w+)?$/.exec(b)
  return x && y && x[1].toLowerCase() === y[1].toLowerCase() ? Math.sign(Number(x[2]) - Number(y[2])) : 0
}

/**
 * The older first. The versions of one project go in the order they came; for the rest, what
 * the file says of when it was made, and without that the
 * version number of its name, or the order they came in.
 */
export function inOrder(list: readonly Version[], looks: ReadonlyMap<string, Look>, place: (v: Version) => number = (v) => v.of?.n ?? -1): Version[] {
  const when = (v: Version): string => looks.get(v.key)?.made ?? (v.of ? v.at ?? '' : '')
  return list.map((v, i) => ({ v, i })).sort((a, b) => {
    const x = place(a.v), y = place(b.v)
    if (x >= 0 && y >= 0 && x !== y && a.v.of!.projectId === b.v.of!.projectId) return x - y
    const p = when(a.v), q = when(b.v)
    return p && q && p !== q ? (p < q ? -1 : 1) : byName(a.v.fileName, b.v.fileName) || a.i - b.i
  }).map((x) => x.v)
}

export interface Sums { added: number; removed: number; changed: number }
export function sumsOf(m: ModelComparison): Sums {
  const n = m.byKind
  return { added: n.added ?? 0, removed: n.removed ?? 0, changed: Object.entries(n).reduce((s, [k, x]) => (k === 'added' || k === 'removed' || k === 'unchanged' ? s : s + (x ?? 0)), 0) }
}

/** Something was left out of the comparison: nothing here allows to say "no changes". */
export function doubts(m: ModelComparison): boolean {
  const n = m.notCompared
  return !!m.failure || n.noIdentity + n.unreadable + n.noGeometry > 0 || !!n.notRecognised
}
/** Nothing changed, and it was looked at whole. */
export const isSame = (m: ModelComparison): boolean => { const s = sumsOf(m); return !doubts(m) && s.added + s.removed + s.changed === 0 && !m.originShift && !m.turn && !m.place && !m.scale }

// ── One element, along the versions ──────────────────────────────────────────

export type Step = { at: 'absent' | 'appeared' | 'same' | 'gone' | 'unknown' } | { at: 'changed'; kind: ChangeKind }
/**
 * What happened to an element in each version. `pairs[i]` compares version i
 * with i + 1; null while it is not known. `from` is where the person picked it.
 */
export function storyOf(pairs: ReadonlyArray<Pair | null>, from: { version: number; id: string }): Step[] {
  const n = pairs.length + 1, ids: Array<string | null | undefined> = new Array(n).fill(undefined)
  ids[from.version] = from.id
  for (let i = from.version; i < n - 1; i++) {
    const p = pairs[i], id = ids[i]
    if (!p || !id) break
    const x = p.now(id)
    if (x.at === 'here') ids[i + 1] = x.ids[0]; else { if (x.at === 'gone') ids[i + 1] = null; break }
  }
  for (let i = from.version; i > 0; i--) {
    const p = pairs[i - 1], id = ids[i]
    if (!p || !id) break
    const x = p.was(id)
    if (x.at === 'was') ids[i - 1] = x.ids[0]; else { if (x.at === 'added') ids[i - 1] = null; break }
  }
  // After it went, or before it came, it is not there: the same id would have been found.
  const first = ids.findIndex((x) => typeof x === 'string'), last = ids.length - 1 - [...ids].reverse().findIndex((x) => typeof x === 'string')
  if (ids[first - 1] === null) for (let i = first - 2; i >= 0; i--) ids[i] = null
  if (ids[last + 1] === null) for (let i = last + 2; i < n; i++) ids[i] = null
  return ids.map((id, i): Step => {
    if (id === undefined) return { at: 'unknown' }
    if (id === null) return { at: i > last ? (i === last + 1 ? 'gone' : 'absent') : 'absent' }
    if (i === 0) return { at: 'same' }
    if (ids[i - 1] === null) return { at: 'appeared' }
    if (ids[i - 1] === undefined) return { at: 'unknown' }
    const k = pairs[i - 1]?.kindOf(id)
    return k && k !== 'unchanged' ? { at: 'changed', kind: k } : { at: 'same' }
  })
}
