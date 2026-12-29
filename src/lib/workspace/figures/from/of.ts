// What a thing is of, said the same way by every source: a graph of hours and
// one of issues can then be read together.

import { localDayOf } from '../../../site/local-date'
import { disciplineCode } from '../../projects/discipline-words'
import { isOption, officialStreams, tradeOf } from '../../projects/lines'
import { streamOf, type Project } from '../../projects/model'
import { chainDiscipline } from '../../round/intake'
import { personKey } from '../../round-send/person'
import type { Firms } from '../../hours/book'
import type { FactSet, Mark } from '../types'

export const BETWEEN = 'between'
/** The discipline of a chain, the same in every project: 'S', or what somebody wrote when it is none of ours. '' = not known. */
export function disciplineIn(p: Project, stream: string): string {
  const own = tradeOf(stream); if (own) return own
  const d = chainDiscipline(p); return d !== 'X' ? d : disciplineCode(p.discipline) || (p.discipline === 'X' ? '' : p.discipline)
}
export const streamId = (projectId: string, stream: string): string => `${projectId}/${stream}`
export const ms = (iso: string): number => { const n = Date.parse(iso); return Number.isNaN(n) ? 0 : n }
export const firmIn = (firms: Firms | undefined, who: string): string => personKey(firms?.get(personKey(who))?.firm ?? '')
export const sinceOf = (projects: readonly Project[]): FactSet['since'] => Object.fromEntries(projects.map((p) => [p.id, [p.created, ...p.deliveries.map((d) => d.at)].map(localDayOf).filter(Boolean).sort()[0] ?? '']).filter(([, d]) => d))
/** Every version that counts or counted, project by project and chain by chain. */
export const marksOf = (projects: readonly Project[]): Mark[] => projects.flatMap((p) => officialStreams(p).flatMap((s) => p.deliveries.filter((d) => streamOf(d) === s && !isOption(s)).map((d) => ({ id: d.id, label: d.label, at: d.at, rules: d.checkKey, stream: streamId(p.id, s) }))))
