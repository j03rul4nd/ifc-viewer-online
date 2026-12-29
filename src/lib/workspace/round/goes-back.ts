// A file that was made from an older version than the one that counts. Taken in
// as the next one it undoes, without a word, what was changed since. Its name
// does not say it, nor the day it came: its elements do, as with an option.

import type { ModelSnapshot } from '../../compare/types'
import { isOption } from '../projects/lines'
import { inStream, type Delivery, type Project } from '../projects/model'
import { knownBetween } from './free'
import { lacksOf, type Lacked } from './lacks'
import { originOf } from './origin'

export interface GoesBack {
  /** The version that counts, and what the file would be called after it. */
  current: Delivery
  label: string
  /** The older one it looks like, and whether it is certain that it was made from it. */
  from: Delivery
  sure: boolean
  /** What the current version did and the file does not have. Null: it cannot be told piece by piece. */
  lost: Lacked[] | null
  /** Of all of them, also the ones the comparison did not keep. */
  n: number
  /** The whole model was moved since then, and the file was not. */
  moved?: true
}
/** How many of the last versions are looked at: each one has to be read, and somebody is waiting. */
const MOST = 6

/** Null: it is not older, or it cannot be known. Then nothing is said. */
export async function goesBack(p: Project, stream: string, its: ModelSnapshot | null, o: { read: (d: Delivery) => Promise<ModelSnapshot | null>; label: string; signal?: AbortSignal }): Promise<GoesBack | null> {
  if (!its || isOption(stream)) return null
  const all = inStream(p, stream), chain = all.slice(-MOST), current = chain[chain.length - 1], early = new Set(all.slice(0, -MOST).map((d) => d.id))
  if (chain.length < 2) return null
  const now = await o.read(current)
  if (!now || o.signal?.aborted) return null
  const { from, near } = await originOf({ ...p, deliveries: p.deliveries.filter((d) => !early.has(d.id)) }, stream, its, { read: async (d) => (d.id === current.id ? now : o.read(d)), signal: o.signal })
  if (!near || near.id === current.id || o.signal?.aborted) return null
  const was = await o.read(near), known = was ? (await knownBetween(p.id, near.id, current.id, was).catch(() => null))?.known : undefined
  const l = lacksOf({ origin: was, current: now, option: its, known }), said = { current, label: o.label, from: near, sure: !!from && !early.size }
  if (!l.known) return { ...said, lost: null, n: 0 }
  // What changed since, it has too: whatever it was made from, nothing goes back.
  if (!l.counts.lacks && !l.moved) return null
  return { ...said, lost: l.pieces.filter((x) => x.option === 'lacks'), n: l.counts.lacks, ...(l.moved ? { moved: true as const } : {}) }
}
