// ─── The rules of a set, model by model ──────────────────────────────────────
// Each rule on each model has one of four answers, and they are never mixed:
// met, not met, nothing in it to check, could not be checked. What it says of
// all of them follows from the rule: each model must meet it, or it is enough
// that one of them has it. Pure. docs/SEVERAL_AT_ONCE.md, B.

import type { EirRule } from '../../eir/eir-types'
import type { IdsReason, IdsSpecification, IdsSpecResult } from '../../ids/ids-types'

export interface Failing { g: string; n: string; c: string; why: IdsReason[] }
/** What a file answers to a rule. It is of the file and of the rule, not of the project: it is kept, and is asked again only when one of the two changes. */
export type Answer =
  | { is: 'met'; n: number }
  | { is: 'not'; n: number; of: number; pieces: Failing[] }
  /** None of these in the model. `asks`: the rule says that there has to be at least one. `lines`: of the file that could not be read, so there may be some. */
  | { is: 'none'; asks: boolean; out?: number; lines?: number }
  | { is: 'cannot'; why: Cannot }
/** `version`: what it asks for is not told apart in the IFC version of the file. */
export type Cannot = 'rule' | 'part' | 'version' | 'no-file' | 'cut-short' | 'unreadable' | 'too-big'
export const MAX_FAILING = 200

export function answerOf(r: IdsSpecResult, spec: Pick<IdsSpecification, 'cardinality'>, lines = 0): Answer {
  const asks = (spec.cardinality ?? 'required') === 'required', dark = lines ? { lines } : {}
  if (r.skippedReason) return { is: 'cannot', why: r.skippedReason === 'unread' ? 'rule' : 'version' }
  // None was the point: what is asked is that there are none.
  if (spec.cardinality === 'prohibited' && !r.applicableCount) return r.leftOut ? { is: 'none', asks: false, out: r.leftOut, ...dark } : lines ? { is: 'none', asks: false, ...dark } : { is: 'met', n: 0 }
  if (!r.applicableCount) return { is: 'none', asks: asks && !r.leftOut, ...(r.leftOut ? { out: r.leftOut } : {}), ...dark }
  if (r.failedCount) return { is: 'not', n: r.failedCount, of: r.applicableCount, pieces: r.failures.slice(0, MAX_FAILING).map((f) => ({ g: f.globalId ?? '', n: f.name, c: f.ifcClass, why: f.reasons })) }
  // The rest of the rule was not looked at: what was, is met.
  return r.unsupported.length ? { is: 'cannot', why: 'part' } : { is: 'met', n: r.passedCount }
}

export type Cell = 'met' | 'not' | 'none' | 'cannot'
/** What a model says to a rule: with one that each model must meet, not having any is not meeting it. */
export const cellOf = (rule: Pick<EirRule, 'ofSet'>, a: Answer): Cell => (a.is === 'none' ? (a.asks && !rule.ofSet ? (a.lines ? 'cannot' : 'not') : 'none') : a.is)

export type Whole =
  | { is: 'met'; by: string[] } | { is: 'not'; by: string[] }
  /** In none of them there is something to check. */
  | { is: 'none' }
  /** Of the set, and no model gives it. */
  | { is: 'nobody' }
  /** The ones that could be read do not settle it. */
  | { is: 'unknown'; by: string[] }
/** `answers`: by model. One that is not there yet is being asked: null. */
export function wholeOf(rule: Pick<EirRule, 'ofSet'>, answers: ReadonlyMap<string, Answer | null>): Whole | null {
  const l = [...answers].flatMap(([s, a]) => (a ? [{ s, c: cellOf(rule, a), a }] : [])), by = (c: Cell): string[] => l.filter((x) => x.c === c).map((x) => x.s)
  // What is there has to be right, also of the ones that it is enough to have once.
  if (by('not').length) return { is: 'not', by: by('not') }
  if (rule.ofSet && by('met').length) return { is: 'met', by: by('met') }
  if (l.length < answers.size) return null
  if (by('cannot').length) return { is: 'unknown', by: by('cannot') }
  if (l.some((x) => x.a.is === 'none' && x.a.lines) && (rule.ofSet || !by('met').length)) return { is: 'unknown', by: l.filter((x) => x.a.is === 'none' && x.a.lines).map((x) => x.s) }
  if (by('met').length) return { is: 'met', by: by('met') }
  // "At least one" and none of them has it is not "nothing to check".
  return rule.ofSet && l.some((x) => x.a.is === 'none' && x.a.asks) ? { is: 'nobody' } : { is: 'none' }
}

/** The same rule is the same key, whatever its name, its severity and who delivers it. */
export async function keyOfSpec(s: IdsSpecification): Promise<string> {
  const { cardinality = 'required', applicability, requirements, except, ifcVersions, unread } = s, b = new TextEncoder().encode(JSON.stringify([ENGINE, cardinality, applicability, requirements, except ?? null, ifcVersions ?? null, unread ?? null]))
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 16).map((x) => x.toString(16).padStart(2, '0')).join('')
}
/** Goes up when the engine answers something else to the same. */
const ENGINE = 1
