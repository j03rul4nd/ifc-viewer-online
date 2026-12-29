// ─── How many are left ───────────────────────────────────────────────────────
// Pure. The title of an issue keeps the number of the day it was made: "8
// elements have no name", when 2 are left. It is never written again, neither
// here nor where it goes: with two titles, two people do not know that they talk
// about the same one. How many are left, and in which version, goes beside it.

import { checkAgainst, lastWord, type Check, type Issue } from '../issues/model'
import { endsOf } from '../round-clash/pairs'
import type { ClashRun } from '../round-clash/types'
import { inStream, latestIn, streamOf, type Delivery, type Project, type StoredIssue } from '../projects/model'
import { sampleText, type Sample } from './examples'
import type { Round } from '../round/types'
import { lengthText } from '../round/length'
import type { Known } from './known'
import type { Tr } from './strings'

export type Left =
  | { is: 'some'; n: number; of: number; label: string }
  /** Some still fail and, of the others, there are some that nobody can say were put right: "5 of 12 left" would say that 7 are. */
  | { is: 'part'; n: number; of: number; unsure: number; label: string }
  /** That version no longer has it. Nobody has closed it. */
  | { is: 'none'; label: string }
  /** Its elements are not in that version, so nobody knows whether it was put right: it is not said to be. */
  | { is: 'gone'; label: string }
  /** That version cannot say. `made`: the one it was counted in. */
  | { is: 'unknown'; of: number; made: string }

/** Null when there is nothing to add: no version came after it, or all of them are still there. */
export function leftOf(i: Issue, c: Check | null | undefined): Left | null {
  if (!c || !(i.origin || i.clash)) return null
  if (c.state === 'fixed') return { is: 'none', label: c.label }
  if (c.state === 'gone' && !c.rest) return { is: 'gone', label: c.label }
  if ('left' in c && c.unsure) return { is: 'part', n: c.left, of: c.of, unsure: c.unsure, label: c.label }
  if ('left' in c) return c.left < c.of ? { is: 'some', n: c.left, of: c.of, label: c.label } : null
  if (!i.origin) return null
  const of = (!i.origin.all && i.origin.keys?.length) || i.elements.length
  return of ? { is: 'unknown', of, made: i.origin.label } : null
}

/** What this version says, also when others came later: the minutes of a version speak of it. */
export function leftIn(i: Issue, p: Project, d: Delivery, found: readonly StoredIssue[] | null, round: Round | null): Left | null {
  const chain = inStream(p, streamOf(d)), at = chain.findIndex((x) => x.id === d.id), made = chain.findIndex((x) => x.id === i.origin?.deliveryId)
  // Made in it or in a later one: this one has nothing to say about it.
  if (at < 0 || made >= at) return null
  const later = new Set(chain.slice(at + 1).map((x) => x.id)), then = later.size ? { ...p, deliveries: p.deliveries.filter((x) => !later.has(x.id)) } : p
  return latestIn(then, streamOf(d))?.id === d.id ? leftOf(i, checkAgainst(i, then, found, round)) : null
}

/** An issue as it is told to somebody else. `counted`: its title is of the app and has a number, that may not be the one of now. */
export interface Told { title: string; counted?: true; left?: Left; /** Somebody closed it, and the model still has it. */ there?: true }
export function toldOf(i: Issue, left: Left | null): Told {
  return { title: i.title, ...(left && i.auto === i.title && /\d/.test(i.title) ? { counted: true as const } : {}), ...(left ? { left } : {}) }
}
const pairOf = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`)
/** The crossings of a search, to ask it which issues it still has. */
export const pairsOf = (run: ClashRun | null | undefined): ReadonlySet<string> => new Set((run?.clashes ?? []).map((c) => pairOf(c.a.g, c.b.g)))
/** What a closed issue was about is still in the last version. Only when it is known: silence is not a yes. */
export function stillThere(i: Issue, p: Project, pairs: ReadonlySet<string>, read?: { found: readonly StoredIssue[] | null; round: Round | null }): boolean {
  if (!i.origin) return (i.clash?.pairs ?? []).some((x) => { const e = endsOf(x); return !!e && pairs.has(pairOf(e[0].g, e[1].g)) })
  const d = lastWord(i, p)
  // No other version has come: what it said of this one, it still says.
  return !!d && (d.id === i.origin.deliveryId || (!!read && checkAgainst(i, p, read.found, read.round)?.state === 'still'))
}
/** To go in brackets after the title. What nobody knows is only said beside a number that may be old. */
export function leftText(t: Told, tr: Tr, lang: string): string {
  const { left: l } = t, num = (n: number): string => n.toLocaleString(lang)
  if (t.there) return tr('still in the model')
  if (!l) return ''
  if (l.is === 'none') return tr('no longer found in {{label}}', { label: l.label })
  if (l.is === 'gone') return tr('its elements are not in {{label}} any more', { label: l.label })
  if (l.is === 'unknown') return t.counted ? tr('{{of}} in {{label}}; how many are left is not known', { of: num(l.of), label: l.made }) : ''
  if (l.is === 'part') return tr('in {{label}}, {{n}} of {{of}} still fail; {{x}} could not be checked', { label: l.label, n: num(l.n), of: num(l.of), x: num(l.unsure) })
  return tr(l.n === 1 ? '1 of {{of}} left in {{label}}' : '{{n}} of {{of}} left in {{label}}', { n: num(l.n), of: num(l.of), label: l.label })
}

/**
 * The text of an issue made from clashes keeps the depth of the day it was made:
 * "16 cm", when it is 5 today. The one of now goes after it, or the version it
 * was measured in when nobody here knows the one of now. '' when it is the same.
 */
export function depthText(i: Issue, p: Project, known: Known | undefined, tr: Tr, lang: string): string {
  if (!i.clash || i.origin || !/\d\s?(mm|cm|m)(?![\p{L}\d])/u.test(i.description)) return ''
  const now = known?.depths?.get(i.guid), deep = now ? lengthText(now.m, lang) : ''
  if (now && i.description.includes(deep)) return ''
  if (now) return tr('In {{label}} they overlap by {{depth}}.', { label: now.label, depth: deep })
  const made = Object.entries(i.clash.versions ?? {}), old = made.some(([s, id]) => latestIn(p, s)?.id !== id)
  const last = old ? made.flatMap(([, id]) => p.deliveries.find((d) => d.id === id) ?? []).reduce<Delivery | null>((a, d) => (a && a.at >= d.at ? a : d), null) : null
  return last && !i.description.includes(last.label) ? tr('Measured in {{label}}.', { label: last.label }) : ''
}

/** Whoever has to mend it cannot see that its models may not be in their place, and would move a wall that is right. */
export function looseText(guid: string, known: Known | undefined, tr: Tr): string {
  const how = known?.loose?.get(guid)
  return !how ? '' : how === 'out' ? tr('One of the models is out of its place: this clash may not be real.') : tr('It is not known yet if the two models fit together: this clash may not be real.')
}
/** What is known today of a clash, after what was written of it. */
export const clashText = (i: Issue, p: Project, known: Known | undefined, tr: Tr, lang: string): string => [depthText(i, p, known, tr, lang), looseText(i.guid, known, tr)].filter(Boolean).join(' ')

/** That the rules of now do not ask for it any more: whoever gets it would mend it for nothing, or think that it was mended. */
export const askedText = (a: { how: 'gone' | 'other'; label: string } | null | undefined, tr: Tr): string => (!a ? '' : a.how === 'gone' ? tr('The requirements of {{label}} do not ask for this any more. It is not fixed: decide whether it is still needed.', { label: a.label }) : tr('The requirements of {{label}} ask for something else here now. Look at it again before fixing it.', { label: a.label }))

/** The issue as another program gets it: the count is in the text, with its version, so it is still true later. */
export function asTold(i: Issue, left: Left | null, tr: Tr, lang: string, sample: Sample | null = null, /** Of depthText(). */ depth = ''): Issue {
  const said = leftText(toldOf(i, left), tr, lang)
  const add = [depth, said && `${said[0].toLocaleUpperCase(lang)}${said.slice(1)}.`, ...(left?.is === 'none' || left?.is === 'gone' ? [] : sampleText(sample, tr, lang, 50))].filter((x) => x && !i.description.includes(x))
  const words = i.said?.length ? { said: i.said.map((s) => ({ ...s, word: s.what === 'done' ? tr('Done') : s.what === 'not-mine' ? tr('Not mine') : tr('We need to talk') })) } : null
  return !add.length ? (words ? { ...i, ...words } : i) : { ...i, ...words, description: [i.description, ...add].filter(Boolean).join('\n\n') }
}
