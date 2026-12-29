// What is measured in the models of each version: what crosses, and how much of
// each class there is. What was not whole is not known, and not a small number.

import { localDayOf } from '../../../site/local-date'
import { official } from '../../projects/lines'
import { streamOf, type Project } from '../../projects/model'
import type { ClashRun } from '../../round-clash/types'
import type { Round } from '../../round/types'
import type { Fact, FactSet, Mark } from '../types'
import { disciplineIn, marksOf, ms, sinceOf, streamId } from './of'

export type Runs = ReadonlyMap<string, Pick<ClashRun, 'sides' | 'clashes' | 'total' | 'cut' | 'notChecked' | 'tolerance'> | null>
export const clashKey = (id: string, i: number): string => `${id}#${i}`
/** What it was crossed with: against others, or with another measure, one number does not follow the other. */
const against = (r: NonNullable<ReturnType<Runs['get']>>): string => JSON.stringify([[...new Set(r.sides.map((s) => s.stream))].sort(), r.tolerance])
const each = (projects: readonly Project[], f: (p: Project, id: string, base: Omit<Fact, 'key' | 'value'>) => void): void => { for (const p of projects) for (const d of official(p)) { const s = streamOf(d); f(p, d.id, { day: localDayOf(d.at), ms: ms(d.at), version: d.id, of: { project: p.id, discipline: disciplineIn(p, s), stream: streamId(p.id, s) } }) } }

export function clashFacts(projects: readonly Project[], runs: Runs): FactSet {
  const facts: Fact[] = [], unknown: Record<string, 'not-here' | 'cut'> = {}, rules = new Map<string, string>()
  each(projects, (_, id, base) => {
    const r = runs.get(id); if (!r) { unknown[id] = 'not-here'; return }
    rules.set(id, against(r)); if (r.cut || r.clashes.length < r.total || r.notChecked.length) { unknown[id] = 'cut'; return }
    r.clashes.forEach((_c, i) => facts.push({ ...base, key: clashKey(id, i), value: 1 }))
  })
  return { how: 'count', unit: 'things', facts, unknown, since: sinceOf(projects), byRules: true, marks: marksOf(projects).map((m): Mark => ({ ...m, rules: rules.get(m.id) ?? '' })) }
}
export function volumeFacts(projects: readonly Project[], rounds: ReadonlyMap<string, Pick<Round, 'quantities'> | null>): FactSet {
  const facts: Fact[] = [], unknown: Record<string, 'not-here' | 'cut'> = {}
  each(projects, (_, id, base) => {
    const l = rounds.get(id)?.quantities; if (!l) { unknown[id] = 'not-here'; return }
    for (const q of l) if (q.volumeAfter > 0) facts.push({ ...base, key: `${id}|${q.ifcClass}`, value: q.volumeAfter, of: { ...base.of, kind: q.ifcClass } })
  })
  return { how: 'sum', unit: 'volume', facts, unknown, since: sinceOf(projects), marks: marksOf(projects) }
}
