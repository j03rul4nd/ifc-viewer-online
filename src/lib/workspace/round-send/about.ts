// Which models somebody's list is about: the newest version of each one that has
// an issue in it. The page can be open at another one, that has none of them.

import { asideOf, wordsOf, type Issue } from '../issues/model'
import { lineParts } from '../projects/lines'
import { latestIn, type Project } from '../projects/model'
import { refOf, versionText, type ModelRef } from './name'
import type { Tr } from './strings'

/** Models named one by one. With more, the project alone says it. */
const MANY = 4
/** Empty when nobody can say, as with the ones written by hand, or when there are too many to name. */
export function modelsOf(p: Project, issues: ReadonlyArray<Pick<Issue, 'origin' | 'clash'>>): ModelRef[] {
  const all = new Set(issues.flatMap((i) => wordsOf(i, p))), mine = p.deliveries.filter((d) => all.has(d))
  return mine.length > MANY ? [] : mine.map((d) => refOf(p, d))
}
/** The option it is of, when that option does not count (`asideOf`, the rule), ready to be named. */
export function optionOf(p: Project, i: Pick<Issue, 'origin' | 'clash' | 'lost' | 'model'>): ModelRef | null { const s = asideOf(i, p); return s ? optionRef(p, s) : null }
/** An option by its chain, also when none of its versions is here any more. */
export function optionRef(p: Project, stream: string): ModelRef { return refOf(p, latestIn(p, stream) ?? { label: lineParts(stream)?.tag ?? '', fileName: '', stream }) }
/** With how its option is, in its text: a file for another program has no other place to say that what it speaks of does not count. `bare`: without the name somebody gave the option, for who is told only its letter. */
export function withOption(i: Issue, p: Project | undefined, tr: Tr, bare?: boolean): Issue {
  const of = p && optionOf(p, i), text = of ? `${versionText(tr, bare ? unnamed(of) : of)}.` : ''
  return text && !i.description.includes(text) ? { ...i, description: [i.description, text].filter(Boolean).join('\n\n') } : i
}
export const unnamed = (r: ModelRef): ModelRef => ({ ...r, lines: r.lines.map((l) => (l.is === 'option' ? { ...l, name: '' } : l)) })
/** "Architecture · FAC · v2, Structure · v1". */
export const modelsText = (tr: Tr, refs: readonly ModelRef[]): string => refs.map((r) => versionText(tr, r)).join(', ')
