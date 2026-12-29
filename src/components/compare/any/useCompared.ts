// What is known of the comparison at each moment. It arrives in parts: the
// identifiers, then the elements of the pair on screen, then the other pairs.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { byName, inOrder, pairOf, type Pair } from '../../../lib/compare/any/chain'
import { lookOf, modelOf, UnreadError, type Look, type Unread } from '../../../lib/compare/any/read'
import { firstLook, type FirstLook } from '../../../lib/compare/any/skim'
import type { Version } from '../../../lib/compare/any/version'
import type { ModelSnapshot } from '../../../lib/compare/types'

const pairs = new Map<string, Pair>()
/** What the versions in between say of two of one project; null when neither comes from the other. */
export interface Way { known: ReadonlyMap<string, string>; /** The ones that nobody compared with the one before. */ missing: string[] }
/** Two versions are compared once. */
function compared(a: Version, b: Version, x: ModelSnapshot, y: ModelSnapshot, way?: Way | null): Pair {
  const k = `${a.key}|${b.key}|${way?.known.size ?? 0}`, had = pairs.get(k)
  if (had) return had
  const p = pairOf(x, y, way?.known)
  pairs.set(k, p)
  for (const old of pairs.keys()) { if (pairs.size <= 12) break; pairs.delete(old) }
  return p
}
const mark = (name: string): void => { try { performance.mark(`compare:${name}`) } catch { /* no marks */ } }

export interface Compared {
  /** The older first, without the ones that could not be read. */
  list: Version[]
  /** The day it came to the project, or the one that the file has inside. */
  when(v: Version): string | undefined
  /** The order is known, and not the one they were chosen in. */
  dated: boolean
  unread: Array<{ v: Version; why: Unread }>
  first(i: number, j: number): FirstLook | null
  pair(i: number, j: number): Pair | null
  /** Undefined while it is not known, or when they are not of one project. */
  way(i: number, j: number): Way | null | undefined
  /** How far a version is, while it is being read. */
  pct(v: Version): number | undefined
  /** All that can be read has been read. */
  ready: boolean
}

export function useCompared(given: readonly Version[], flipped: boolean, on: [number, number] | null, place?: (v: Version) => number): Compared {
  const [looks, setLooks] = useState<ReadonlyMap<string, Look>>(new Map()), [models, setModels] = useState<ReadonlyMap<string, ModelSnapshot>>(new Map())
  const [unread, setUnread] = useState<ReadonlyMap<string, Unread>>(new Map()), [pcts, setPcts] = useState<Readonly<Record<string, number>>>({}), asked = useRef(new Set<string>())
  const live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])

  const failed = useCallback((v: Version, e: unknown): void => { if (live.current && (e as Error)?.name !== 'AbortError') setUnread((m) => new Map(m).set(v.key, e instanceof UnreadError ? e.why : 'unreadable')) }, [])
  useEffect(() => {
    for (const v of given) {
      if (asked.current.has(v.key)) continue
      asked.current.add(v.key)
      lookOf(v).then((l) => { if (live.current) setLooks((m) => new Map(m).set(v.key, l)) }, (e) => failed(v, e))
    }
  }, [given, failed])

  const known = given.every((v) => looks.has(v.key) || unread.has(v.key))
  const list = useMemo(() => {
    const l = inOrder(given.filter((v) => !unread.has(v.key)), looks, place)
    return flipped ? [...l].reverse() : l
    // Before all of them are known the order would jump.
  }, [given, unread, flipped, known]) // eslint-disable-line react-hooks/exhaustive-deps
  const dated = useMemo(() => {
    const when = list.map((v) => looks.get(v.key)?.made ?? (v.of ? v.at : undefined)), chain = list.every((v) => v.of && v.of.projectId === list[0].of?.projectId)
    return chain || (when.every(Boolean) && new Set(when).size === when.length) || list.every((v, i) => !i || byName(list[i - 1].fileName, v.fileName) !== 0)
  }, [list, looks])

  // The pair on screen first; the rest, after it.
  const want = useMemo(() => { const [i, j] = on ?? [list.length - 2, list.length - 1]; return [...new Set([list[i], list[j], ...[...list].reverse()].filter(Boolean))] }, [list, on])
  useEffect(() => {
    if (!known) return
    let stop = false
    const read = (v: Version): Promise<void> => modelOf(v, (n) => { if (live.current) setPcts((p) => (p[v.key] === n ? p : { ...p, [v.key]: n })) })
      .then((s) => { if (live.current) setModels((m) => (m.get(v.key) === s ? m : new Map(m).set(v.key, s))) }, (e) => failed(v, e))
    void (async () => {
      await Promise.all(want.slice(0, 2).map(read))
      for (const v of want.slice(2)) { if (stop) return; await read(v) }
    })()
    return () => { stop = true }
  }, [want, known, failed])

  const first = useCallback((i: number, j: number) => { const a = list[i] && looks.get(list[i].key), b = list[j] && looks.get(list[j].key); return known && a && b ? firstLook(a.skim, b.skim) : null }, [list, looks, known])
  // Of one project, the versions in between know which element is which when the identifiers were made again.
  const [ways, setWays] = useState<ReadonlyMap<string, Way | null>>(new Map()), looking = useRef(new Set<string>())
  const wayKey = (a?: Version, b?: Version): string | null => (a?.of && b?.of && a.of.projectId === b.of.projectId ? `${a.of.deliveryId}|${b.of.deliveryId}` : null)
  useEffect(() => {
    for (const [i, j] of [...(on ? [on] : []), ...list.slice(1).map((_, k) => [k, k + 1] as const)]) {
      const a = list[i], b = list[j], k = wayKey(a, b), x = a && models.get(a.key), y = b && models.get(b.key)
      if (!k || !x || !y || looking.current.has(k)) continue
      looking.current.add(k)
      const older = (a.of!.n ?? 0) <= (b.of!.n ?? 0)
      void import('../../../lib/workspace/round/free').then((m) => m.knownBetween(a.of!.projectId, a.of!.deliveryId, b.of!.deliveryId, older ? x : y))
        // Asked for the other way round, it is told the other way round.
        .then((w) => w && { known: w.from === a.of!.deliveryId ? w.known : new Map([...w.known].map(([g, h]) => [h, g])), missing: w.missing }, () => null)
        .then((w) => { if (live.current) setWays((m) => new Map(m).set(k, w)) })
    }
  }, [list, models, on])
  const way = useCallback((i: number, j: number) => { const k = wayKey(list[i], list[j]); return k ? ways.get(k) : undefined }, [list, ways])
  const pair = useCallback((i: number, j: number) => { const a = list[i], b = list[j], x = a && models.get(a.key), y = b && models.get(b.key), k = wayKey(a, b); return x && y && (!k || ways.has(k)) ? compared(a, b, x, y, k ? ways.get(k) : null) : null }, [list, models, ways])
  const n = list.length, ready = n > 1 && list.every((v) => models.has(v.key))
  useEffect(() => { if (known && n > 1) mark('first') }, [known, n])
  const last = on ? pair(on[0], on[1]) : n > 1 ? pair(n - 2, n - 1) : null
  useEffect(() => { if (last) mark('full') }, [last])
  return { list, dated, when: (v) => (v.of ? v.at : looks.get(v.key)?.made), unread: given.flatMap((v) => (unread.has(v.key) ? [{ v, why: unread.get(v.key)! }] : [])), first, pair, way, pct: (v) => (models.has(v.key) ? undefined : pcts[v.key] ?? 0), ready }
}
