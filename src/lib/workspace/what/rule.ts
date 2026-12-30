// ─── What a rule of the project asks for, and where it was taken from ─────────
// A failed rule comes with its name alone (`ids:<name>`). What it says is read
// from the copy of the rules that the project keeps; the document, from the set
// of the company that copy was made from, when it is in this browser.

import { specOf } from '../../../components/workspace/sections/rules/whole-rule'
import type { RuleQuote } from '../../eir/eir-types'
import { parseIds } from '../../ids/ids-parser'
import { sayer, type Said } from '../../ids/ids-say'
import { failCount, ruleName, type Delivery, type Project } from '../projects/model'
import { loadRuleSets } from '../rules/store'

export interface RuleRead {
  /** Null: the project is not checked with it any more. */
  said: Said | null
  /** The pieces of data it asks for. */
  data: Array<{ name: string; set?: string }>
  /** How the project calls the rules it is in. */
  rules: string
  /** The set of the company, when it is here. */
  set?: { id: string; name: string }
  quote?: RuleQuote
  note?: string
  /** Times it is not met in that version. Null when the version does not say. */
  fails: number | null
}

export function readRule(project: Project, delivery: Delivery | undefined, id: string, lang: string): RuleRead | null {
  const c = project.check, name = ruleName(id, lang), fails = delivery ? failCount(delivery, id) : null
  if (c.kind !== 'ids') return { said: null, data: [], rules: '', fails }
  let specs: ReturnType<typeof parseIds>['specifications']
  try { specs = parseIds(c.xml).specifications.filter((s) => s.name === name) } catch { return null }
  const set = c.set && loadRuleSets().find((s) => s.id === c.set!.id), rule = set?.versions.find((v) => v.version === c.set!.version)?.rules.find((r) => specOf(r)?.name === name)
  const said = specs.map(sayer(lang)), data = new Map<string, { name: string; set?: string }>()
  for (const s of specs) for (const { facet: f } of s.requirements) {
    if (f.kind === 'property' && 'simpleValue' in f.baseName) { const x = { name: f.baseName.simpleValue, ...('simpleValue' in f.propertySet ? { set: f.propertySet.simpleValue } : {}) }; data.set(`${x.set}|${x.name}`, x) }
    if (f.kind === 'attribute' && 'simpleValue' in f.name) data.set(f.name.simpleValue, { name: f.name.simpleValue })
  }
  return {
    // Several with one name are told together: which of them failed is not kept.
    said: said.length ? { who: [...new Set(said.map((s) => s.who))].join(' · '), must: [...new Set(said.flatMap((s) => [...s.must, ...(s.least ? [s.least] : [])]))], tech: said[0].tech } : null,
    data: [...data.values()], rules: c.name, fails,
    ...(set ? { set: { id: set.id, name: set.name } } : {}), ...(rule?.quote ? { quote: rule.quote } : {}), ...(rule?.note ? { note: rule.note } : {}),
  }
}
