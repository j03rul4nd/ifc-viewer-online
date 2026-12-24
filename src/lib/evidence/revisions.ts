// ─── The versions of a plan ──────────────────────────────────────────────────
// Pure. The same sheet drawn again takes the place of the one before, but only
// when its lines say so. The one before stays: a photo of that day was taken
// with that plan in the hand.

import { toModel } from '../drawing/types'
import { layPairs, tune, type Pair, type Tuned } from './place'
import type { Over } from './types'

const DATE = /(?<!\d)(20\d\d)[-_. ]?(0[1-9]|1[0-2])[-_. ]?(0[1-9]|[12]\d|3[01])(?!\d)/
const TAIL = new RegExp(`[\\s_\\-.(\\[]*(?:rev(?:isi[oó]n?|ision)?[\\s_.\\-]*[a-z0-9]{1,3}|v(?:ersi[oó]n|er)?[\\s_.\\-]*\\d{1,3}(?:\\.\\d+)*|r\\d{1,3}|copia|copy|final|definitiv[oa]|\\(\\d+\\)|${DATE.source})[\\])]?$`, 'i')
/** The name without what changes from a version to the next. A number on its own stays: "planta 1" is not a version of "planta 2". */
export function stemOf(name: string): string {
  let s = name.replace(/\.[a-z0-9]{2,5}$/i, '').trim()
  for (let i = 0; i < 4; i++) { const next = s.replace(TAIL, '').trim(); if (!next || next === s) break; s = next }
  return s.toLowerCase().replace(/[\s_\-.]+/g, ' ')
}
/** The day a name says, as 2026-11-03. */
export const dayIn = (name: string): string | null => { const m = DATE.exec(name); if (!m) return null; const d = `${m[1]}-${m[2]}-${m[3]}`; return new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d ? d : null }

export const docOf = (o: Over): string => o.doc ?? o.id
/** From when it counts: what somebody said, or the day it was brought. */
export const sinceOf = (o: Over): string => o.since ?? o.at.slice(0, 10)
/**
 * Each sheet with its versions, from the oldest to the newest, in the order they
 * are laid. The ones with a date go by it. One without keeps its turn of arrival:
 * the day it was brought says nothing of the day it counts from, and a revision
 * that came after it is not older for having last week's date.
 */
export function chainsOf(list: readonly Over[]): Over[][] {
  const by = new Map<string, Over[]>()
  for (const o of list) { const l = by.get(docOf(o)); if (l) l.push(o); else by.set(docOf(o), [o]) }
  const up = (x: string, y: string): number => (x < y ? -1 : x > y ? 1 : 0)
  return [...by.values()].map((l) => { const came = [...l].sort((a, b) => up(a.at, b.at)), said = came.filter((o) => o.since).sort((a, b) => up(a.since! + a.at, b.since! + b.at)); let i = 0; return came.map((o) => (o.since ? said[i++] : o)) })
}
/** `before`: it is from after that day. `undated`: nobody said since when `who` counts, and it could be the one. */
export interface Valid { o: Over; doubt: null | 'before' | 'undated'; who: Over }
/** The one that counted that day. The day it was brought is not the day it counts from: when only that is known, it is a doubt. */
export function validOn(chain: readonly Over[], day: string): Valid {
  let i = chain.length - 1
  while (i > 0 && sinceOf(chain[i]) > day) i--
  const o = chain[i], late = sinceOf(o) > day, loose = late && !o.since ? o : chain.slice(i + 1).find((x) => !x.since)
  return loose ? { o, doubt: 'undated', who: loose } : { o, doubt: late ? 'before' : null, who: o }
}
/** The newest version of the sheet that has this name, first of this floor. */
export function olderOf(list: readonly Over[], name: string, storey: string): Over | null {
  const s = stemOf(name); if (!s) return null
  const all = chainsOf(list).filter((c) => c.some((o) => stemOf(o.name) === s)).map((c) => c[c.length - 1])
  // Two with the same name: it cannot be known of which one it is.
  const here = all.filter((o) => o.storey === storey), l = here.length ? here : all
  return l.length === 1 ? l[0] : null
}
/** Over the next one of its floor, with all its versions. */
export function lift(list: readonly Over[], doc: string): Over[] {
  const chains = [...new Set(list.map(docOf))].map((d) => list.filter((o) => docOf(o) === d)), i = chains.findIndex((c) => docOf(c[0]) === doc), j = chains.findIndex((c, k) => k > i && c[0].storey === chains[i]?.[0].storey)
  if (i >= 0 && j > 0) [chains[i], chains[j]] = [chains[j], chains[i]]
  return chains.flat()
}

interface Lines { lines: ArrayLike<number>; origin: readonly [number, number] }
/**
 * The place of the one before for the new one, checked with its lines. Null: it
 * has to be asked. The floor rules. Only when the old one did not agree with it
 * either (pipes, a floor drawn in another way) are the two sheets compared, and
 * then only what is on the building: the frame and the title are always the same.
 */
export function inherit(old: readonly Pair[], was: ArrayLike<number>, now: ArrayLike<number>, floor: Lines): Tuned | null {
  const p = layPairs(old)?.placement; if (!p) return null
  const same = tune(old, now, floor); if (same) return same
  if (!floor.lines.length || tune(old, was, floor)) return null
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < floor.lines.length; i += 2) { x0 = Math.min(x0, floor.lines[i]); x1 = Math.max(x1, floor.lines[i]); y0 = Math.min(y0, floor.lines[i + 1]); y1 = Math.max(y1, floor.lines[i + 1]) }
  const lines: number[] = [], on = (x: number, y: number): boolean => x > x0 - 1 && x < x1 + 1 && y > y0 - 1 && y < y1 + 1
  for (let i = 0; i < was.length; i += 4) { const a = toModel(p, { x: was[i], y: was[i + 1] }), b = toModel(p, { x: was[i + 2], y: was[i + 3] }), q = [a.x - floor.origin[0], a.y - floor.origin[1], b.x - floor.origin[0], b.y - floor.origin[1]]; if (on(q[0], q[1]) && on(q[2], q[3])) lines.push(...q) }
  return tune(old, now, { lines, origin: floor.origin })
}
