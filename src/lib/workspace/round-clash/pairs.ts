// ─── The clashes of an issue, written so the next version finds them ─────────
// "discipline|element~discipline|element". By discipline and not by version. An
// element without a GlobalId is its name and its place, and cannot be followed.

import type { ClashCause, ClashElement, ClashRun, RoundClash } from './types'

/** More than this says nothing new about which clashes they are. */
export const MAX_PAIRS = 2000

type Sides = Pick<ClashRun, 'sides'>
export const joined = (a: string, b: string): string => [a, b].sort().join('~')
const end = (r: Sides, e: ClashElement, c: RoundClash): string => `${r.sides[e.d]?.stream ?? ''}|${e.g || `${e.n}@${c.at.map((x) => x.toFixed(2)).join()}`}`
export const pairOf = (r: Sides, c: RoundClash): string => joined(end(r, c.a, c), end(r, c.b, c))
export const pairsOf = (r: ClashRun, cause: ClashCause): string[] => cause.clashes.slice(0, MAX_PAIRS).map((i) => pairOf(r, r.clashes[i]))

/** `g`: its GlobalId, '' when it has none. */
export interface PairEnd { stream: string; g: string }
const read = (stream: string, rest: string): PairEnd => ({ stream, g: /^[\w$]+$/.test(rest) ? rest : '' })
/**
 * The two ends as they were joined. The sign between them can also be in the
 * discipline ("~p2", "S~oB") and in a name: the first end finishes after its
 * place, when it has one, or at the first sign, which no GlobalId has.
 */
const TWO = /^([^|]*\|(?:.*?@-?\d+\.\d\d,-?\d+\.\d\d,-?\d+\.\d\d(?=~)|[^|~]*))~([^|]*\|.*)$/s
export function cut(pair: string): [string, string] | null { const m = TWO.exec(pair); return m && [m[1], m[2]] }
export function endsOf(pair: string): [PairEnd, PairEnd] | null {
  const two = cut(pair)?.map((e) => { const k = e.indexOf('|'); return read(e.slice(0, k), e.slice(k + 1)) })
  return two ? [two[0], two[1]] : null
}
/** The pair with the models of one discipline called as another: the version went there. */
export function renamed(pair: string, from: string, to: string): string {
  const two = cut(pair)?.map((e) => (e.startsWith(`${from}|`) ? `${to}|${e.slice(from.length + 1)}` : e))
  return two ? joined(two[0], two[1]) : pair
}
export const streamsOf = (pairs: readonly string[]): string[] => [...new Set(pairs.flatMap((p) => endsOf(p)?.map((e) => e.stream) ?? []))].sort()
/** GlobalIds of one discipline, once each. */
export const idsIn = (pairs: readonly string[], stream: string): string[] => [...new Set(pairs.flatMap((p) => endsOf(p)?.filter((e) => e.stream === stream && e.g).map((e) => e.g) ?? []))]
