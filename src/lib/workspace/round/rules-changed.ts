// ─── What changed in the rules, by what they ask ─────────────────────────────
// Two issues of the same requirements call the same thing by other names, and
// other things by the same one. So a rule is known by what it asks for: only
// then by its name.

import { parseIds } from '../../ids/ids-parser'
import type { IdsSpecification } from '../../ids/ids-types'

export interface RulesChanged {
  came: IdsSpecification[]
  /** Under the same name, or about the same elements when only one of each is left: it asks for another thing. */
  changed: Array<{ was: IdsSpecification; now: IdsSpecification }>
  went: IdsSpecification[]
  /** They ask for the same and are called another way. */
  renamed: Array<{ was: string; now: string }>
}
const stable = (v: unknown): string => JSON.stringify(v, (_, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'instructions').sort(([a], [b]) => (a < b ? -1 : 1))) : x))
const about = (s: IdsSpecification): string => stable([s.applicability, s.cardinality ?? 'required', [...(s.ifcVersions ?? [])].sort()])
const asks = (s: IdsSpecification): string => `${about(s)}${[...s.requirements].map(stable).sort().join()}`

/** Null: one of the two could not be read. */
export function rulesChanged(was: string, now: string): RulesChanged | null {
  let a: IdsSpecification[], b: IdsSpecification[]
  try { a = [...parseIds(was).specifications]; b = [...parseIds(now).specifications] } catch { return null }
  const out: RulesChanged = { came: [], changed: [], went: [], renamed: [] }
  const take = (same: (x: IdsSpecification, y: IdsSpecification) => boolean, put: (x: IdsSpecification, y: IdsSpecification) => void): void => {
    for (const y of [...b]) { const n = a.findIndex((x) => same(x, y)); if (n >= 0) { put(a[n], y); a.splice(n, 1); b.splice(b.indexOf(y), 1) } }
  }
  take((x, y) => x.name === y.name && asks(x) === asks(y), () => undefined)
  take((x, y) => asks(x) === asks(y), (x, y) => out.renamed.push({ was: x.name, now: y.name }))
  take((x, y) => x.name === y.name, (x, y) => out.changed.push({ was: x, now: y }))
  // Another name and another thing, about the very same elements: one rule that changed, when there is no doubt of which.
  take((x, y) => about(x) === about(y) && a.filter((z) => about(z) === about(x)).length === 1 && b.filter((z) => about(z) === about(y)).length === 1, (x, y) => out.changed.push({ was: x, now: y }))
  out.came = b; out.went = a
  return out
}
export const nothingChanged = (c: RulesChanged): boolean => !c.came.length && !c.changed.length && !c.went.length && !c.renamed.length

/**
 * What the rules of now say of one of the rules of before, known by its name there. 'gone': they do not ask for it.
 * 'other': they ask for something else in its place. Null: they still ask for it, or it cannot be told
 * (a file that is not read, or a name that two rules had).
 */
export function askedNow(was: string, now: string, name: string): 'gone' | 'other' | null {
  const c = rulesChanged(was, now)
  if (!c || parseIds(was).specifications.filter((s) => s.name === name).length !== 1) return null
  return c.went.some((s) => s.name === name) ? 'gone' : c.changed.some((x) => x.was.name === name) ? 'other' : null
}
