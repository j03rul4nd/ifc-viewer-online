// A version can bring five hundred elements that read the same: same name,
// class and storey, same thing said about them. In a list they are one row with
// its number, and the 3D shows them all at once. Any of them can still be seen
// alone.

import { shapeSummary } from '../../../../lib/compare/shape-summary'
import { shortName } from './review/say'
import { groupsOf, isBuilt, lookAtChange, lookAtItem, partsOf, type Look, type Shown } from './view'
import type { Round, RoundChange, RoundElement, RoundItem, RoundState } from '../../../../lib/workspace/round/types'

/** What a file needs and nobody builds: a hole comes with its door, a port with its pipe. In a list it goes after what is built. */
const HELPER = /^IFC(OPENING\w*|VIRTUALELEMENT|GRID\w*|ANNOTATION|DISTRIBUTIONPORT|PORT|PROJECT|SITE|BUILDING|BUILDINGSTOREY|FACILITY|FACILITYPART|ZONE|GROUP|SYSTEM|DISTRIBUTIONSYSTEM)$/i
export const isHelper = (el: Pick<RoundElement, 'c'> | null | undefined): boolean => !!el && HELPER.test(el.c)

/** What is built first, and of it the longest first; what is alone keeps the order it had. */
export function bundles<T>(rows: readonly T[], key: (x: T) => string, last: (x: T) => boolean = () => false): T[][] {
  const by = new Map<string, T[]>()
  for (const x of rows) { const k = key(x), b = by.get(k); if (b) b.push(x); else by.set(k, [x]) }
  return [...by.values()].sort((a, b) => Number(last(a[0])) - Number(last(b[0])) || b.length - a.length)
}
/** The other thing that is known of its shape or its place, when the sentence is about something else. */
/** The other sides that are not as long as they were: a wall that grew three times thicker, and not only longer. */
function otherSides(c: RoundChange): Array<RoundChange['summary']> {
  const { sizeBefore: a, sizeAfter: b } = c.delta ?? {}; if (!a || !b || !c.kinds.includes('reshaped')) return []
  const by = [0, 1, 2].map((k) => Math.abs(b[k] - a[k])), told = by.indexOf(Math.max(...by)), mm = (m: number): number => Math.round(m * 1000)
  return [0, 1, 2].flatMap((k): Array<RoundChange['summary']> => (k === told || mm(a[k]) === mm(b[k]) ? [] : [k === 2 ? { key: 'height_mm', params: { before: mm(a[k]), after: mm(b[k]) } } : { key: 'size_mm', params: { before: mm(a[k]), after: mm(b[k]), axis: 'xyz'[k] } }]))
}
export function alsoOf(c: RoundChange): Array<RoundChange['summary']> {
  const d = c.delta, shaped = !!d && c.kind !== 'reshaped' && c.kinds.includes('reshaped')
  if (!d || c.kind === 'added' || c.kind === 'removed') return []
  return [...(shaped ? [shapeSummary(d)] : []), ...otherSides(c), ...(c.kind !== 'moved' && c.kinds.includes('moved') && d.move ? [d.rotationDeg != null ? { key: 'rotated_deg', params: { deg: d.rotationDeg, mm: Math.round((d.moveDistance ?? 0) * 1000), dir: d.direction ?? '' } } : { key: 'moved_mm', params: { mm: Math.round((d.moveDistance ?? 0) * 1000), dir: d.direction ?? '' } }] : [])]
}
const elKey = (el: RoundElement): string => `${shortName(el.n)}|${el.c}|${el.storey ?? ''}`
const saidKey = (c: RoundChange): string => (c.kind === 'added' || c.kind === 'removed' ? '' : JSON.stringify([c.summary, !!c.delta?.sizeAfter, ...alsoOf(c)]))
export const helperChange = (c: RoundChange): boolean => isHelper(c.el)
export const alikeChange = (c: RoundChange): string => `${elKey(c.el)}|${saidKey(c)}`
/** `change`: what happened to the element, which its row also says. */
export const alikeItem = (i: RoundItem, change?: RoundChange): string =>
  !i.el || i.count ? i.id : JSON.stringify([elKey(i.el), i.el.n ? i.m.split(i.el.n).join('') : i.m, i.v ?? '', i.why ?? '', !!i.again, change ? saidKey(change) : ''])

/** Where to look for several at once. Null when none of them can be seen. */
export function lookAtAll<T>(xs: readonly T[], look: (x: T) => Look | null): Look | null {
  const all = xs.flatMap((x) => look(x) ?? [])
  return all.length < 2 ? all[0] ?? null : { key: `${all[0].key}|×${all.length}`, now: all.flatMap((l) => l.now), before: all.flatMap((l) => l.before), side: all[0].side, ...(all[0].change ? { change: all[0].change } : {}) }
}

export const changeById = (round: Pick<Round, 'model'>): Map<string, RoundChange> => new Map(round.model.changes.map((c) => [c.el.g, c]))
export const canSeeChange = (c: RoundChange): Look | null => (c.el.g ? lookAtChange(c) : null)
/** The first row of each list: what the 3D shows until somebody chooses. */
export function firstProblem(round: Pick<Round, 'items' | 'model'>, state: Shown | 'all'): Look | null {
  const by = changeById(round)
  for (const g of groupsOf(round, state)) for (const b of bundles(g.items, (i) => alikeItem(i, i.el ? by.get(i.el.g) : undefined))) { const l = lookAtAll(b, lookAtItem); if (l) return l }
  return null
}
export function firstChange(round: Pick<Round, 'model'>, kinds: readonly string[]): Look | null {
  const all = round.model.changes, lists = partsOf(round) ? [all.filter(isBuilt), all.filter((c) => !isBuilt(c))] : [all]
  for (const list of lists) for (const k of kinds) for (const b of bundles(list.filter((c) => c.kind === k), alikeChange, helperChange)) { const l = lookAtAll(b, canSeeChange); if (l) return l }
  return null
}
