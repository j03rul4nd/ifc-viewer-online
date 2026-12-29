// The pieces of each version, by GlobalId, read once while the page is open; and
// of which models an issue is.

import { latestIn, type Project } from '../projects/model'
import { officialStreams } from '../projects/lines'
import { pairsIn, originStream, type Element, type Issue } from '../issues/model'
import { streamsOf } from '../round-clash/pairs'
import { getSnapshot } from '../round/store'
import type { ReadPieces } from './models'

const got = new Map<string, ReturnType<ReadPieces>>(), MOST = 24
/** A version does not change: what was read of it is still so. One that is not there may be later. */
export const readPieces: ReadPieces = (id) => {
  const had = got.get(id); if (had) return had
  const x: ReturnType<ReadPieces> = getSnapshot(id).catch(() => null).then((s) => { if (!s) { got.delete(id); return null } return new Map(s.elements.flatMap((e) => (e.globalId ? [[e.globalId, { ...(e.name ? { n: e.name } : {}), c: e.ifcClass }] as const] : []))) })
  got.set(id, x); if (got.size > MOST) got.delete(got.keys().next().value!)
  return x
}

export interface OfModels {
  /** With the pieces that are in the version of now. */
  by: Array<{ stream: string; pieces: Element[] }>
  /** In several of them, and nobody said which one. */
  twice: Array<{ streams: string[]; pieces: Element[] }>
  /** In none of the versions of now. `sure`: all of them were looked at. */
  away: Element[]; sure: boolean
}
/** Pure: `has` is what the version of now of each chain has. Null, it could not be looked at. */
export function ofModels(i: Pick<Issue, 'elements' | 'models'>, has: ReadonlyMap<string, ReadonlyMap<string, unknown> | null>): OfModels {
  const by = new Map<string, Element[]>((i.models ?? []).filter((s) => has.has(s)).map((s) => [s, []])), twice = new Map<string, { streams: string[]; pieces: Element[] }>(), away: Element[] = []
  const put = (s: string, e: Element): void => { by.set(s, [...(by.get(s) ?? []), e]) }
  for (const e of i.elements) {
    if (e.m !== undefined && has.get(e.m)?.has(e.g)) { put(e.m, e); continue }
    const l = [...has].flatMap(([s, m]) => (m?.has(e.g) ? [s] : []))
    if (!l.length) away.push(e); else if (l.length === 1) put(l[0], e)
    else { const k = l.join('\n'), t = twice.get(k) ?? { streams: l, pieces: [] }; t.pieces.push(e); twice.set(k, t) }
  }
  return { by: [...has.keys()].flatMap((s) => { const pieces = by.get(s); return pieces ? [{ stream: s, pieces }] : [] }), twice: [...twice.values()], away, sure: [...has.values()].every(Boolean) }
}
export async function nowOf(p: Project): Promise<Map<string, ReadonlyMap<string, Pick<Element, 'n' | 'c'>> | null>> {
  const l = await Promise.all(officialStreams(p).map(async (s) => { const d = latestIn(p, s); return d ? ([s, await readPieces(d.id)] as const) : null }))
  return new Map(l.flatMap((x) => (x ? [x] : [])))
}
/** Every model that an issue is of. One whose piece is in two is of both until somebody says it. */
export function streamsOfIssue(i: Issue, p: Project, has: Parameters<typeof ofModels>[1]): Set<string> {
  const x = ofModels(i, has), out = new Set([...x.by.map((y) => y.stream), ...x.twice.flatMap((y) => y.streams)]); if (out.size) return out
  // What is gone from the model is still of the model it was made from.
  if (i.origin) out.add(originStream(i.origin, p)); if (i.model !== undefined) out.add(i.model); for (const s of streamsOf(pairsIn(i) ?? [])) out.add(s)
  return out
}

/** The models of an address: a chain can have no name. */
export const writeOf = (l: Iterable<string>): string => [...l].map((s) => (s ? encodeURIComponent(s) : '~')).join()
export const readOf = (s: string): string[] => s.split(',').map((x) => { try { return x === '~' ? '' : decodeURIComponent(x) } catch { return x } })
export const isOfModels = (streams: ReadonlySet<string>, on: ReadonlySet<string>): boolean => [...streams].some((s) => on.has(s))
