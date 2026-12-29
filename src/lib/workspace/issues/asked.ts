// The rule an issue was made from, in the rules of now: they may not ask for it
// any more, and nobody has mended anything.

import { checkKey, isRequirement, ruleName, type Project } from '../projects/model'
import { lastWord, type Issue } from './model'

/** Null: they still ask for it, its version was checked with the same rules, or nobody can tell. */
export async function askedOf(i: Issue, p: Project | undefined): Promise<{ how: 'gone' | 'other'; label: string } | null> {
  const d = lastWord(i, p), was = i.origin?.checkKey ?? '', now = d?.checkKey ?? ''; if (!p || !d || !i.origin || !isRequirement(i.origin.rule) || !was || !now || was === now) return null
  const [s, m] = await Promise.all([import('../round/store'), import('../round/rules-changed')]), own = p.check?.kind === 'ids' && checkKey(p.check) === now ? { xml: p.check.xml } : null
  const [a, b] = await Promise.all([s.keptRules(was), own ?? s.keptRules(now)]), how = a && b ? m.askedNow(a.xml, b.xml, ruleName(i.origin.rule, 'en')) : null
  return how && { how, label: d.label }
}
/** Of many, by their code. */
export async function askedAll(l: readonly Issue[], projects: ReadonlyMap<string, Project>): Promise<Map<string, { how: 'gone' | 'other'; label: string }>> {
  return new Map((await Promise.all(l.map(async (i) => [i.guid, await askedOf(i, projects.get(i.projectId ?? '')).catch(() => null)] as const))).flatMap(([g, a]) => (a ? [[g, a] as const] : [])))
}
