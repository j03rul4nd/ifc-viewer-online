// ─── What a paper says of the rules of the project ───────────────────────────
// Pure. With rules of its own, a client asks first if they are met: with which
// ones each version was checked, what does not meet them and, when they are not
// the ones the project has now, that too. A project with a profile of ours has
// nothing to say here while it does not change.

import { ABSENT, failing, isRequirement, ruleName, rulesUsed, withRulesOfNow, type Delivery, type Project, type StoredIssue } from '../projects/model'
import type { Block } from './minutes'
import { many, type Tr } from './strings'

export interface RulesSaid {
  /** Null: other ones, and their name was not kept or is one of our profiles. */
  name: string | null
  /** They are not the ones of now: these, when they have a name. */
  other: boolean; now: string | null
  failed: number; total: number; /** The ones that found nothing to look at. */ unseen: number
  /** `none`: at least one is required, and there is none. */
  not: Array<{ rule: string; n: number; none?: true }>
}

export function rulesSaid(p: Project, d: Delivery, found?: readonly StoredIssue[] | null): RulesSaid | null {
  const other = !withRulesOfNow(p, d), used = rulesUsed(p, d), { ids } = d
  if (!other && !ids) return null
  const none = new Set((found ?? []).flatMap((f) => (f.m === ABSENT ? [f.r] : [])))
  return {
    name: used && 'name' in used ? used.name : null, other, now: other && p.check.kind === 'ids' ? p.check.name : null,
    failed: ids?.failed ?? 0, total: ids?.total ?? 0, unseen: ids ? Math.max(0, ids.total - ids.passed - ids.failed) : 0,
    not: failing(d).flatMap(([rule, n]) => (isRequirement(rule) ? [{ rule, n, ...(none.has(rule) ? { none: true as const } : {}) }] : [])),
  }
}

const MAX = 25
export const withText = (r: RulesSaid, tr: Tr): string => (r.name ? tr('Checked with “{{rules}}”.', { rules: r.name }) : tr('Checked with other rules.')) + (r.other ? ` ${r.now ? tr('They are not the ones the project has now, that are “{{rules}}”.', { rules: r.now }) : tr('They are not the ones the project has now.')}` : '')
/** Each rule that is not met, and in how many. */
export function notMet(r: RulesSaid, tr: Tr, lang: string, max = MAX): string[] {
  const n = (x: number): string => x.toLocaleString(lang), all = r.not.map((x) => `${ruleName(x.rule, lang)}: ${x.none ? tr('at least one is required, and the model has none') : many(tr, '1 element', '{{n}} elements', x.n, lang)}`), rest = r.failed - Math.min(max, all.length)
  return rest > 0 ? [...all.slice(0, max), tr('and {{n}} more', { n: n(rest) })] : all
}
export function howMany(r: RulesSaid, tr: Tr, lang: string): string {
  if (!r.total) return ''
  return r.failed ? tr(r.failed === 1 ? '1 of {{total}} rules is not met.' : '{{n}} of {{total}} rules are not met.', { n: r.failed.toLocaleString(lang), total: r.total.toLocaleString(lang) }) : r.total > r.unseen ? tr('Nothing fails in the rules that could be looked at.') : ''
}
export function rulesBlocks(r: RulesSaid, tr: Tr, lang: string): Block[] {
  const said = howMany(r, tr, lang), list = notMet(r, tr, lang)
  return [
    { is: 'head', text: tr('Rules of the project') }, { is: r.other ? 'strong' : 'line', text: withText(r, tr) },
    ...(said ? [{ is: 'line' as const, text: said }] : []), ...(list.length ? [{ is: 'list' as const, items: list }] : []),
    ...(r.unseen ? [{ is: 'note' as const, text: many(tr, '1 rule found nothing to look at in this model: it is not known if it is met.', '{{n}} rules found nothing to look at in this model: it is not known if they are met.', r.unseen, lang) }] : []),
  ]
}
