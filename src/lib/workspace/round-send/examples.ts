// ─── When the list is not all there is ───────────────────────────────────────
// Pure. An empty property is one line of the check for every element that has
// it, with the first one as an example: "4 pieces of data are empty" may be 222
// walls and list one. Other checks stop at a number, or this app keeps only the
// first ones. Whoever gets the list would fix what it names and say "done", so
// wherever it goes it says how many there are, or that nobody here knows.

import { emptyProperty, failCount, groupOf, issueKey, type Delivery, type StoredIssue } from '../projects/model'
import type { Element, Issue } from '../issues/model'
import type { Round } from '../round/types'
import type { Tr } from './strings'

export const EMPTY = 'RULE_EMPTY_PROPERTY_VALUE'
/** One line for the whole model, with its number of elements in the text (round/compute). */
const WHOLE = new Set(['RULE_MEP_SYSTEM_MISSING', 'RULE_CONNECTED_MEP'])
/** Checks that stop at a number and do not say it (round/compute). */
const STOPS: Readonly<Record<string, number>> = { RULE_ELEMENT_CLASH: 100, RULE_CLASH_MEP_STRUCTURAL: 100, RULE_PSET_BOOLEAN_AS_TEXT: 500, RULE_EMPTY_PSET: 500 }

/** A property and in how many elements it is empty; 0 when nobody here knows. */
export type Field = [name: string, n: number]
export interface Sample {
  /** Of the version it was counted in. */
  label: string
  fields: Field[]
  /** Empty properties the check found and did not name. */
  more: number
  /** One of each, in that version. */
  els: Element[]
  /** The elements are all the ones it is about that still fail. */
  every?: true
  /** The rule fails this many times and only these are kept; `of` 0: the check stopped there. */
  part?: { n: number; of: number }
  /** So many elements, and none is named. */
  whole?: number
}

/** "Pset_WallCommon.FireRating"; '' for anything that is not an empty property. */
export const fieldOf = (m: string): string => { const x = /^Property "(.*)" in Pset "(.*)"$/.exec(emptyProperty({ m })); return x ? `${x[2]}.${x[1]}` : '' }
const firstNumber = (m: string): number => Number(/\d+/.exec(m)?.[0] ?? 0)

/** Null when the issue names all it is about. `found`: the problems of `d`; null when they are not here. */
export function sampleOf(i: Issue, d: Pick<Delivery, 'label' | 'byRule' | 'ids' | 'checkKey'> | undefined, found: readonly StoredIssue[] | null | undefined, round?: Round | null): Sample | null {
  const o = i.origin
  if (!o) return null
  // Checked with something else, it cannot say how many of these there are.
  const known = d && found && d.checkKey === o.checkKey ? found.filter((f) => f.r === o.rule) : null, label = (known && d ? d : o).label, total = known && d ? failCount(d, o.rule) : null
  const part = known?.length ? (total !== null && total > known.length ? { n: known.length, of: total } : STOPS[o.rule] && known.length >= STOPS[o.rule] ? { n: STOPS[o.rule], of: 0 } : undefined) : undefined
  const base = { label, fields: [], more: 0, els: [], ...(part ? { part } : {}) }
  if (WHOLE.has(o.rule)) { const n = firstNumber(known?.find((f) => !f.g && f.n === '(model)')?.m ?? ''); return n || part ? { ...base, ...(n ? { whole: n } : {}) } : null }
  if (o.rule !== EMPTY) return part ? base : null
  const had = new Set((o.keys ?? []).flatMap((k) => fieldOf(`${k.slice(k.indexOf('|') + 1)} has an empty or null value`) || [])), rest = known?.find((f) => !emptyProperty(f)), mine = known?.filter((f) => had.has(fieldOf(f.m))) ?? []
  if (o.all) {
    // The check counts the ones of everybody; the round knows which, so only the ones of this issue are told.
    const lines = round?.items.filter((x) => x.rule === EMPTY && !x.old && (x.state === 'new' || x.state === 'same' || x.state === 'unknown') && had.has(fieldOf(x.m))) ?? []
    if (!known || !lines.length || !lines.every((x) => x.ids)) return { ...base, every: true, fields: [...had].map((x): Field => [x, had.size === 1 ? i.elements.length : 0]) }
    const now = new Map(i.elements.map((e) => { const g = round!.renamed?.[e.g] ?? e.g; return [g, { ...e, g }] as const })), of = new Map<string, Set<string>>()
    for (const x of lines) for (const g of x.ids!) if (now.has(g)) { const f = fieldOf(x.m); of.set(f, (of.get(f) ?? new Set()).add(g)) }
    const left = new Set([...of.values()].flatMap((x) => [...x]))
    return left.size ? { ...base, every: true, fields: [...of].map(([f, x]): Field => [f, x.size]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), els: [...left].map((g) => now.get(g)!) } : null
  }
  // Not named by a check that names only the most common ones: it may still be empty.
  const seen = new Set(mine.map((f) => fieldOf(f.m))), blind = !known || rest || part ? [...had].filter((x) => !seen.has(x)) : []
  const fields: Field[] = [...mine.map((f): Field => [fieldOf(f.m), groupOf(f) || 1]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), ...blind.map((x): Field => [x, 0])]
  if (!fields.length) return null
  const els = new Map(mine.flatMap((f) => (f.g ? [[f.g, { g: f.g, c: f.c }] as const] : [])))
  return { ...base, fields, more: rest && (o.keys ?? []).includes(issueKey(rest)) ? firstNumber(rest.m) : 0, els: [...els.values()] }
}

/** Is what it names less than what there is? */
export const isPartial = (s: Pick<Sample, 'fields' | 'more'>): boolean => s.more > 0 || s.fields.some(([, n]) => n !== 1)

/** "Pset_A.X in 222 elements, Pset_B.Y in 1 element and 3 more". */
export function fieldsText(fields: readonly Field[], more: number, tr: Tr, lang: string, max = 4): string {
  // One more by its name is as long as "and 1 more".
  const shown = fields.slice(0, fields.length === max + 1 ? max + 1 : max), left = fields.length - shown.length + more
  return [...shown.map(([field, n]) => (!n ? tr('{{field}}, in how many is not known', { field }) : n === 1 ? tr('{{field}} in 1 element', { field }) : tr('{{field}} in {{n}} elements', { field, n: n.toLocaleString(lang) }))), ...(left ? [tr('and {{n}} more', { n: left.toLocaleString(lang) })] : [])].join(', ')
}

/** One sentence for each thing the list does not say by itself. */
export function sampleText(s: Sample | null | undefined, tr: Tr, lang: string, max = 4): string[] {
  if (!s) return []
  const num = (n: number): string => n.toLocaleString(lang)
  return [
    ...(s.fields.length ? [`${tr('Empty in {{label}}: {{list}}', { label: s.label, list: fieldsText(s.fields, s.more, tr, lang, max) })}.`] : []),
    ...(s.whole ? [tr('It affects {{n}} elements, that are not listed one by one.', { n: num(s.whole) })] : []),
    ...(s.part ? [s.part.of ? tr('The check found {{of}} of these and only {{n}} are kept here: the list may not have them all.', { n: num(s.part.n), of: num(s.part.of) }) : tr('The check stops at {{n}} of these: there may be more.', { n: num(s.part.n) })] : []),
  ]
}
