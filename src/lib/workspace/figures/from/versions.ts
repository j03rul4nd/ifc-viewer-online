// The versions as facts: their score, their problems, what they changed and when
// they came. Of a version whose list is not here, or not whole, nothing is said.

import { localDayOf } from '../../../site/local-date'
import { official } from '../../projects/lines'
import { streamOf, type Project } from '../../projects/model'
import { isNow, markOf, marksOf as marks3 } from '../../round/marks'
import { changesIn } from '../../round/parts'
import { standsFor, type Round, type RoundItem } from '../../round/types'
import type { Fact, FactSet } from '../types'
import { disciplineIn, marksOf, ms, sinceOf, streamId } from './of'

export type OfVersion = 'came' | 'score' | 'problems' | 'pieces'
/** What was read of each version; null: it is not here. */
export type Rounds = ReadonlyMap<string, Pick<Round, 'items' | 'cut' | 'model' | 'fromId'> | null>

/** One line that speaks for many is as many things as it says (../../round/points). */
const keysOf = (i: RoundItem): string[] => { const n = standsFor(i); return n === 1 ? [i.id] : Array.from({ length: n }, (_, k) => `${i.id}#${k}`) }

export function versionFacts(what: OfVersion, projects: readonly Project[], rounds: Rounds = new Map()): FactSet {
  const facts: Fact[] = [], unknown: Record<string, 'not-here' | 'cut'> = {}, moved: Record<string, NonNullable<FactSet['moved']>[string]> = {}
  for (const p of projects) for (const d of official(p)) {
    const s = streamOf(d), of: Fact['of'] = { project: p.id, discipline: disciplineIn(p, s), stream: streamId(p.id, s) }, base = { day: localDayOf(d.at), ms: ms(d.at), version: d.id, value: 1 }
    if (what === 'came') { facts.push({ ...base, version: undefined, key: d.id, of }); continue }
    if (what === 'score') { facts.push({ ...base, key: d.id, value: d.score, of }); continue }
    const r = rounds.get(d.id); if (!r) { unknown[d.id] = 'not-here'; continue }
    if (what === 'problems') {
      if (r.cut) { unknown[d.id] = 'cut'; continue }
      const line = (i: RoundItem): Fact[] => keysOf(i).map((key) => ({ ...base, key, of: { ...of, kind: i.rule }, ...(i.again ? { again: true as const } : {}) }))
      for (const i of r.items) if (isNow(i)) facts.push(...line(i))
      const of3 = (...l: Array<RoundItem['state']>): Fact[] => r.items.filter((i) => l.includes(i.state)).flatMap(line)
      if (r.fromId) moved[d.id] = { from: r.fromId, in: of3('new'), out: of3('fixed', 'gone'), unsure: of3('unknown') }
      continue
    }
    if (!marks3(r) || r.model.changes.length < changesIn(r)) { unknown[d.id] = r.fromId ? 'cut' : 'not-here'; continue }
    for (const c of r.model.changes) { const kind = markOf(c); if (kind) facts.push({ ...base, key: `${kind}|${c.el.g}`, of: { ...of, kind } }) }
  }
  return { how: what === 'score' ? 'one' : 'count', unit: what === 'score' ? 'score' : 'things', facts, since: sinceOf(projects), marks: marksOf(projects), unknown, moved, ...(what === 'score' || what === 'problems' ? { byRules: true as const } : {}) }
}
