// What comes from the site: the photos and the documents by their day, and what
// is built beside what the plan of the model said.

import { whenOf } from '../../../evidence/facts'
import type { Proof } from '../../../evidence/types'
import { localDayOf } from '../../../site/local-date'
import { isoOf } from '../../build/days'
import { OPEN_END } from '../../build/pieces'
import type { Shown } from '../../build/said'
import type { BuildFile } from '../../build/types'
import type { BuiltOne } from '../../round-built/said'
import { personKey } from '../../round-send/person'
import type { Fact, FactSet } from '../types'
import { streamId } from './of'

const of = (p: Proof): Fact['of'] => ({ project: p.projectId, person: personKey(p.by) })
/** By the day on the clock of the camera, that is the one of the place. */
export const photoFacts = (l: readonly Proof[]): FactSet => ({ how: 'count', unit: 'things', facts: l.map((p) => ({ key: p.id, day: whenOf(p)?.value.slice(0, 10) ?? '', value: 1, of: of(p) })) })
export const paperFacts = (l: readonly Proof[]): FactSet => ({ how: 'count', unit: 'things', facts: l.map((p) => ({ key: p.id, day: localDayOf(p.addedAt), value: 1, of: of(p) })) })

/** One element of one project: two of them can have the same GlobalId. */
export const pieceKey = (project: string, g: string): string => `${project}|${g}`
/** Built since the first day that somebody saw it whole. */
export const builtFacts = (l: ReadonlyArray<{ project: string; ones: readonly BuiltOne[] }>): FactSet => ({ how: 'there', unit: 'things', facts: l.flatMap(({ project, ones }) => ones.filter((o) => o.state === 'done').map((o) => ({ key: pieceKey(project, o.g), day: o.since.day, value: 1, of: { project } }))) })
export interface Planned { project: string; stream: string; f: BuildFile; shown: Shown }
/** By the day it had to be up. What was there before, what has no end and what is only an order are no plan of days. */
export const plannedFacts = (l: readonly Planned[]): FactSet => ({ how: 'there', unit: 'things', facts: l.flatMap(({ project, stream, f, shown }) => (shown.real || shown.names || shown.mixed ? [] : shown.build.pieces.filter((p) => !p.stood && p.b0 >= 0 && p.b1 < OPEN_END).map((p) => ({ key: pieceKey(project, f.things[p.t].g), day: isoOf(p.b1), value: 1, of: { project, stream: streamId(project, stream) } })))) })
