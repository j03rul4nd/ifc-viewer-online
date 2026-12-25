// Who is affected, as the screen wants it: one group for each thing that changed
// and what happened to the others because of it. In the shape of the clashes, so
// the 3D, the pictures and the issues are the same ones.

import { elementsOf, someOf } from './view'
import { pairOf } from '../../../../../lib/workspace/round-clash/pairs'
import type { Affected, AffectedItem, Way } from '../../../../../lib/workspace/round-affected/types'
import type { ClashCause, ClashElement, ClashRun } from '../../../../../lib/workspace/round-clash/types'
import type { Element, Issue } from '../../../../../lib/workspace/issues/model'

export type What = 'blocked' | 'crossed' | 'unlike' | 'apart' | 'gone' | 'freed'
export const whatOf = (i: Pick<AffectedItem, 'had' | 'has'>): What => (i.has === 'cross' ? (i.had === 'hole' ? 'blocked' : 'crossed') : i.has === 'gone' ? (i.had === 'hole' ? 'freed' : 'gone') : i.has)

export interface Group extends ClashCause { what: What; /** Side of the ones affected. */ x: number; e: ClashElement; moved?: number; way?: Way; side?: AffectedItem['side']; fresh?: true; items: AffectedItem[] }
export interface Told { /** A run for the 3D and the pictures: its sides and, after them, the version before. */ run: ClashRun; groups: Group[] }

const RANK: Record<What, number> = { blocked: 0, crossed: 1, unlike: 2, apart: 3, gone: 4, freed: 5 }

export function toldOf(run: ClashRun, a: Affected): Told {
  const old = run.sides.length, by = new Map<string, number[]>()
  a.items.forEach((i, k) => { const key = [i.x.d, whatOf(i), i.e.g || `${i.e.n}|${i.e.c}`].join('|'), l = by.get(key); if (l) l.push(k); else by.set(key, [k]) })
  // What is gone is only in the version before: there it is drawn.
  const clashes = a.items.map((i): ClashRun['clashes'][number] => ({ a: i.x, b: i.has === 'gone' ? { ...i.e, d: old } : i.e, kind: 'hard', at: i.at, ...(i.depth === undefined ? {} : { depth: i.depth }) }))
  const groups = [...by].map(([key, l]): Group => {
    const items = l.map((k) => a.items[k]), first = items[0]
    return { id: `af|${key}`, kind: 'same-pair', clashes: l, classes: [first.x.c, first.e.c], storeys: [...new Set(items.flatMap((i) => i.x.s || []))], params: {}, show: l[0], what: whatOf(first), x: first.x.d, e: clashes[l[0]].b, items, ...(first.side ? { side: first.side } : {}), ...(first.moved === undefined ? {} : { moved: first.moved, ...(first.way === undefined || run.seats?.[first.e.d]?.p?.turnDeg ? {} : { way: first.way }) }), ...(first.fresh ? { fresh: true as const } : {}) }
  }).sort((p, q) => RANK[p.what] - RANK[q.what] || q.items.length - p.items.length || (p.id < q.id ? -1 : 1))
  const seats = run.seats && [...run.seats, { ok: true, say: 'unknown' as const, ...(a.p ? { p: a.p } : {}) }]
  return { groups, run: { ...run, id: `${run.id}#who${a.d}`, sides: [...run.sides, { ...a.from, stream: run.sides[a.d].stream }], ...(seats ? { seats } : {}), clashes, causes: groups, total: a.total, cut: a.total > a.items.length } }
}

/** For each discipline, the ones with something first and by how serious it is. */
export function byWho(l: readonly Group[]): Array<{ x: number; groups: Group[]; n: number }> {
  const out = new Map<number, Group[]>()
  for (const g of l) out.set(g.x, [...(out.get(g.x) ?? []), g])
  return [...out].map(([x, groups]) => ({ x, groups, n: new Set(groups.flatMap((g) => g.items.map((i) => i.x.g || i.x.n))).size }))
}

/** Only what crosses is followed by the next search: that a beam does not cross the wall it lost solves nothing. */
export const isClash = (g: Pick<Group, 'what'>): boolean => g.what === 'blocked' || g.what === 'crossed'

/** Only some of them: the words count its items. */
export function someOfGroup(run: ClashRun, g: Group, some: readonly number[]): Group {
  const items = g.items.filter((_, k) => some.includes(g.clashes[k]))
  return items.length && items.length < g.items.length ? { ...g, ...someOf(run, g, some), kind: g.kind, items } : g
}

/** The open issue that was made from a group without crossings: the same elements, all of them. */
export function plainIssue(elements: readonly Element[], projectId: string, issues: readonly Issue[]): Issue | undefined {
  const want = new Set(elements.map((e) => e.g))
  return want.size ? issues.find((i) => i.projectId === projectId && !i.clash && i.status !== 'closed' && !!i.elements && i.elements.length === want.size && i.elements.every((e) => want.has(e.g))) : undefined
}

const agreed = new WeakMap<ClashRun, Map<string, Affected | null>>()
/**
 * What this version did, when it was looked at: null while nobody has. The clashes of the same
 * search have the last word on what crosses: a wall whose twin is joined to that beam does not,
 * and a search kept from before could say here that it did.
 */
export function affectedBy(run: ClashRun | null | undefined, deliveryId: string): Affected | null {
  if (!run) return null
  const kept = agreed.get(run) ?? new Map<string, Affected | null>(); agreed.set(run, kept)
  if (kept.has(deliveryId)) return kept.get(deliveryId)!
  const a = run.affected?.find((x) => run.sides[x.d]?.deliveryId === deliveryId) ?? null
  const pairs = a && !run.cut && new Set(run.clashes.map((c) => pairOf(run, c))), items = a && pairs ? a.items.filter((i) => i.has !== 'cross' || !i.x.g || !i.e.g || pairs.has(pairOf(run, { a: i.x, b: i.e, kind: 'hard', at: i.at }))) : []
  const said = a && pairs && items.length < a.items.length ? { ...a, items, total: a.total - (a.items.length - items.length) } : a
  kept.set(deliveryId, said)
  return said
}

/**
 * What lost something without crossing anything: beams whose wall is gone. It is not a clash, so
 * nobody would ask about it: it is said beside what is asked, until there is an issue about it.
 */
export function lostOnly(run: ClashRun | null | undefined, deliveryId: string, projectId: string, issues: readonly Issue[]): Affected | null {
  const a = affectedBy(run, deliveryId); if (!run || !a || a.failed) return null
  const told = toldOf(run, a), items = told.groups.filter((g) => !isClash(g) && !plainIssue(elementsOf(told.run, g), projectId, issues)).flatMap((g) => g.items)
  return items.length ? { ...a, items, total: items.length } : null
}
