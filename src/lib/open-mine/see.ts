// ─── What is seen, said so that it holds in another version ───────────────────
// The hidden elements of a model turned into rules, and rules turned back into
// the elements of whatever version is open (docs/OPEN_MINE.md). A number of an
// element means nothing in the next file: a storey, a class or a layer does.
//
// Pure: it is given what the model has.

import { BY, type By, type SeeRule } from '../scene-doc/scene-show'
import { fold } from '../command-search/fold'
import { canonicalIfcType } from '../url-params'

export interface Inside {
  /** What can be drawn: element → its class, as in the file. */
  types: ReadonlyMap<number, string>
  storeys: ReadonlyArray<{ name: string; ids: readonly number[] }>
  /** What a rule by layer, system, classification or property reaches. Absent: that has not been read. */
  reach?: (r: SeeRule) => readonly number[] | undefined
  /** GlobalId → element, of the ones that were asked for. */
  byGuid?: ReadonlyMap<string, number>
}

/** The same name, however it was typed. */
export const sameName = (s: string): string => fold(s).replace(/\s+/g, ' ').trim()
export const classOf = (raw: string): string => canonicalIfcType(raw.toUpperCase())
const DEEP: readonly By[] = ['layer', 'system', 'classification', 'property']
/** It needs more of the file than its storeys and classes. */
export const isDeep = (r: SeeRule): boolean => DEEP.some((k) => r[k] !== undefined)
export const ruleKey = (r: SeeRule): string => JSON.stringify([r.m, ...BY.map((k) => { const v = r[k]; return v === undefined ? null : typeof v === 'string' ? sameName(v) : [sameName(v.set), sameName(v.name), sameName(v.value)] }), r.ids ? [...r.ids].sort() : null])

/** The elements that a rule says, in this version. Undefined: it cannot be known yet (its part of the file was not read). */
export function reached(r: SeeRule, x: Inside): Set<number> | undefined {
  if (r.ids) return new Set(r.ids.flatMap((g) => x.byGuid?.get(g) ?? []))
  let out: Set<number> | null = null
  const also = (ids: Iterable<number>): void => { const s = new Set(ids), had = out; out = had ? new Set([...s].filter((i) => had.has(i))) : s }
  if (r.storey !== undefined) { const n = sameName(r.storey); also(x.storeys.filter((s) => sameName(s.name) === n).flatMap((s) => s.ids)) }
  if (isDeep(r)) { const ids = x.reach?.(r); if (!ids) return undefined; also(ids) }
  if (r.class !== undefined) {
    const c = classOf(r.class), some = out as Set<number> | null
    also(some ? [...some].filter((i) => classOf(x.types.get(i) ?? '') === c) : [...x.types].flatMap(([i, t]) => (classOf(t) === c ? [i] : [])))
  }
  return out ?? new Set()
}

/** An element hides what it is made of too: with every piece hidden, what a rule says is hidden. */
const allIn = (ids: Iterable<number>, hidden: ReadonlySet<number>, x: Inside, skip: (id: number) => boolean): { all: boolean; n: number } => {
  let n = 0
  // One without a shape is not drawn: whether it is hidden says nothing.
  for (const i of ids) { if (!x.types.has(i) || skip(i)) continue; if (!hidden.has(i)) return { all: false, n }; n++ }
  return { all: n > 0, n }
}

export interface Seen { m: string; /** Elements hidden one by one or by groups. */ hidden: ReadonlySet<number>; /** Classes that are off in all the models. */ off?: ReadonlySet<string>; /** What was switched off as a group. */ said?: readonly SeeRule[] }
/** The rules of what is hidden, and the ones that only their GlobalId can say. */
export function rulesOf({ m, hidden, off, said = [] }: Seen, x: Inside): { rules: SeeRule[]; loose: number[] } {
  const classes = new Set([...(off ?? [])].map(classOf)), skip = (i: number): boolean => classes.has(classOf(x.types.get(i) ?? ''))
  const left = new Set([...hidden].filter((i) => x.types.has(i) && !skip(i))), rules: SeeRule[] = [], have = new Set<string>()
  const take = (r: SeeRule, ids: Iterable<number>): void => { const k = ruleKey(r); if (have.has(k)) return; have.add(k); rules.push(r); for (const i of ids) left.delete(i) }
  const any = (ids: Iterable<number>): boolean => { for (const i of ids) if (left.has(i)) return true; return false }
  for (const r of said) {
    if (r.ids || (r.m !== m && r.m !== '*')) continue
    const ids = reached({ ...r, m }, x)
    // One that finds nothing here still holds for the next version.
    if (ids && (!ids.size || allIn(ids, hidden, x, skip).all)) take({ ...r, m }, ids)
  }
  if (left.size) for (const s of x.storeys) { if (!any(s.ids)) continue; const r = { m, storey: s.name }, ids = reached(r, x)!, a = allIn(ids, hidden, x, skip); if (a.all && a.n >= 2) take(r, ids) }
  if (left.size) {
    const by = new Map<string, number[]>(); for (const [i, t] of x.types) { const c = classOf(t); if (classes.has(c)) continue; const l = by.get(c); if (l) l.push(i); else by.set(c, [i]) }
    for (const [c, ids] of by) if (ids.length >= 3 && any(ids) && allIn(ids, hidden, x, skip).all) take({ m, class: c }, ids)
    if (left.size >= 3) for (const s of x.storeys) {
      if (!any(s.ids)) continue
      const here = new Map<string, number[]>(); for (const i of s.ids) { const t = x.types.get(i); if (!t || skip(i)) continue; const c = classOf(t), l = here.get(c); if (l) l.push(i); else here.set(c, [i]) }
      for (const [c, ids] of here) if (ids.length >= 3 && any(ids) && allIn(ids, hidden, x, skip).all) take({ m, storey: s.name, class: c }, ids)
    }
  }
  return { rules, loose: [...left] }
}

export interface Hiding { ids: Set<number>; /** Rules that find nothing in this version. */ missing: SeeRule[]; /** Of a rule with GlobalIds, how many are not here. */ lost: number; /** Rules that need more of the file. */ later: SeeRule[] }
/** What the rules of one model hide in the version that is open. Never something that only looks like it. */
export function hidingOf(rules: readonly SeeRule[], m: string, x: Inside): Hiding {
  const out: Hiding = { ids: new Set(), missing: [], lost: 0, later: [] }
  for (const r of rules) {
    if (r.m !== m) continue
    const ids = reached(r, x)
    if (!ids) { out.later.push(r); continue }
    if (r.ids) out.lost += r.ids.length - ids.size
    else if (!ids.size) out.missing.push(r)
    for (const i of ids) out.ids.add(i)
  }
  return out
}
/** The classes that are off in all the models. */
export const classesOff = (rules: readonly SeeRule[]): string[] => rules.flatMap((r) => (r.m === '*' && r.class && !BY.some((k) => k !== 'class' && r[k] !== undefined) ? [classOf(r.class)] : []))
