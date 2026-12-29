// The hours as facts: each booking, or the piece of it that has one end, is a
// line (../../hours/count). What they are is said there and only there.

import type { Firms } from '../../hours/book'
import type { Part } from '../../hours/count'
import type { Project } from '../../projects/model'
import { personKey } from '../../round-send/person'
import { NO_PROJECT } from '../../work/extra'
import type { Fact, FactSet } from '../types'
import { firmIn, sinceOf } from './of'

export const partKey = (p: Part): string => [p.b.home, personKey(p.b.who), p.b.day, p.b.thing, p.fate].join('|')
export const hourFacts = (parts: readonly Part[], projects: readonly Project[], firms?: Firms): FactSet => ({
  how: 'sum', unit: 'hours', since: sinceOf(projects),
  facts: parts.map((p): Fact => ({ key: partKey(p), day: p.b.day, value: p.hours, of: { project: p.project === NO_PROJECT ? '' : p.project, person: personKey(p.b.who), company: firmIn(firms, p.b.who), fate: p.fate, ...(p.entry ? { label: p.entry.labels } : {}) }, ...(p.fate === 'twice' ? { again: true as const } : {}) })),
})
