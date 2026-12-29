// ─── Which of the versions somebody has is the most alike ────────────────────
// By what the file says of itself, not by its name alone: the identifiers of its
// elements first, then its project and last the name without its version.

import { versionStem } from '../../honey/version-match'
import { shareOf } from './skim'
import type { Version } from './version'

export interface About { ids?: ReadonlySet<string> | ReadonlyMap<string, unknown>; gid?: string | null }
export interface Near { v: Version; /** 0 to 1. */ like: number; /** Enough to tick it without asking. */ sure: boolean }

const ALIKE = 0.3

export function likeness(base: Pick<Version, 'fileName' | 'of'>, a: About, v: Pick<Version, 'fileName' | 'of'>, b: About): number {
  if (base.of && v.of && base.of.projectId === v.of.projectId && base.of.stream === v.of.stream) return 1
  const share = a.ids && b.ids?.size ? shareOf(a.ids, b.ids) : null
  if (share !== null && share >= ALIKE) return 0.5 + share / 2
  const stem = versionStem(base.fileName), name = stem.length >= 3 && stem === versionStem(v.fileName)
  // Measured and with nothing in common: the same name does not make them the same work.
  if (share !== null && share < 0.05) return name ? 0.2 : 0
  return name ? 0.6 : a.gid && a.gid === b.gid ? 0.4 : 0
}

/** The most alike first; of the ones that are just as alike, the newest. The first one is the one that gets ticked. */
export function byLikeness(base: Version, a: About, list: ReadonlyArray<{ v: Version; about: About }>): Near[] {
  const own = (v: Version): boolean => !!base.of && v.of?.projectId === base.of.projectId
  return list.filter((x) => x.v.key !== base.key)
    .map(({ v, about }) => { const like = likeness(base, a, v, about); return { v, like, sure: like >= 0.6 } })
    // Those of its own project before what somebody else's building looks like.
    .sort((x, y) => Number(y.sure) - Number(x.sure) || Number(own(y.v)) - Number(own(x.v)) || (x.sure ? 0 : y.like - x.like) || (y.v.at ?? '').localeCompare(x.v.at ?? ''))
}
