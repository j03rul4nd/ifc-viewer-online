// Which models somebody's list is about: the newest version of each one that has
// an issue in it. The page can be open at another one, that has none of them.

import { wordsOf, type Issue } from '../issues/model'
import type { Project } from '../projects/model'
import { refOf, versionText, type ModelRef } from './name'
import type { Tr } from './strings'

/** Models named one by one. With more, the project alone says it. */
const MANY = 4
/** Empty when nobody can say, as with the ones written by hand, or when there are too many to name. */
export function modelsOf(p: Project, issues: ReadonlyArray<Pick<Issue, 'origin' | 'clash'>>): ModelRef[] {
  const all = new Set(issues.flatMap((i) => wordsOf(i, p))), mine = p.deliveries.filter((d) => all.has(d))
  return mine.length > MANY ? [] : mine.map((d) => refOf(p, d))
}
/** "Architecture · FAC · v2, Structure · v1". */
export const modelsText = (tr: Tr, refs: readonly ModelRef[]): string => refs.map((r) => versionText(tr, r)).join(', ')
