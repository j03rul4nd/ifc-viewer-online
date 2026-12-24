// ─── How many are left ───────────────────────────────────────────────────────
// Pure. The title of an issue keeps the number of the day it was made: "8
// elements have no name", when 2 are left. What a person typed is never written
// again, so whatever leaves this browser says beside it how many are left. A
// title the app gave, and nobody touched, goes without its number instead.

import { checkAgainst, type Check, type Issue } from '../issues/model'
import { inStream, latestIn, streamOf, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { sampleText, type Sample } from './examples'
import { ruleText } from './rule-text'
import { withNewIds } from './send'
import type { Tr } from './strings'

export type Left =
  | { is: 'some'; n: number; of: number; label: string }
  /** That version no longer has it. Nobody has closed it. */
  | { is: 'none'; label: string }
  /** That version cannot say. `made`: the one it was counted in. */
  | { is: 'unknown'; of: number; made: string }

/** Null when there is nothing to add: no version came after it, or all of them are still there. */
export function leftOf(i: Issue, c: Check | null | undefined): Left | null {
  if (!c || !i.origin) return null
  if (c.state === 'fixed') return { is: 'none', label: c.label }
  if ('left' in c) return c.left < c.of ? { is: 'some', n: c.left, of: c.of, label: c.label } : null
  const of = i.origin.keys?.length || i.elements.length
  return of ? { is: 'unknown', of, made: i.origin.label } : null
}

/** What this version says, also when others came later: the minutes of a version speak of it. */
export function leftIn(i: Issue, p: Project, d: Delivery, found: readonly StoredIssue[] | null, renamed?: Readonly<Record<string, string>>): Left | null {
  const chain = inStream(p, streamOf(d)), at = chain.findIndex((x) => x.id === d.id), made = chain.findIndex((x) => x.id === i.origin?.deliveryId)
  // Made in it or in a later one: this one has nothing to say about it.
  if (at < 0 || made >= at) return null
  const later = new Set(chain.slice(at + 1).map((x) => x.id)), then = later.size ? { ...p, deliveries: p.deliveries.filter((x) => !later.has(x.id)) } : p
  return latestIn(then, streamOf(d))?.id === d.id ? leftOf(i, checkAgainst(withNewIds(i, renamed), then, found)) : null
}

/** An issue as it is told to somebody else. `rule`: said with the name of that rule, in the language it is told in. */
export interface Told { title: string; rule?: string; left?: Left }
export function toldOf(i: Issue, left: Left | null): Told {
  // Only of the app, and only when it has a number that may not be true any more.
  return { title: i.title, ...(left && i.origin && i.auto === i.title && /\d/.test(i.title) ? { rule: i.origin.rule } : {}), ...(left ? { left } : {}) }
}
export const titleText = (t: Told, tr: Tr, lang: string): string => (t.rule ? ruleText(tr, t.rule, lang) : t.title)
/** To go in brackets after the title. What nobody knows is only said where a number was taken out. */
export function leftText(t: Told, tr: Tr, lang: string): string {
  const { left: l } = t, num = (n: number): string => n.toLocaleString(lang)
  if (!l) return ''
  if (l.is === 'none') return tr('no longer found in {{label}}', { label: l.label })
  if (l.is === 'unknown') return t.rule ? tr('{{of}} in {{label}}; how many are left is not known', { of: num(l.of), label: l.made }) : ''
  return tr(l.n === 1 ? '1 of {{of}} left in {{label}}' : '{{n}} of {{of}} left in {{label}}', { n: num(l.n), of: num(l.of), label: l.label })
}

/** The issue as another program gets it: the count is in the text, with its version, so it is still true later. */
export function asTold(i: Issue, left: Left | null, tr: Tr, lang: string, sample: Sample | null = null): Issue {
  const t = toldOf(i, left), title = titleText(t, tr, lang), said = leftText(t, tr, lang)
  const add = [said && `${said[0].toLocaleUpperCase(lang)}${said.slice(1)}.`, ...(left?.is === 'none' ? [] : sampleText(sample, tr, lang, 50))].filter((x) => x && !i.description.includes(x))
  if (!add.length && title === i.title) return i
  return { ...i, title, description: [i.description, ...add].filter(Boolean).join('\n\n') }
}
