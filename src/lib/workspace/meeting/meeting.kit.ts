// For the tests only: the turns of a list on the day of the tests.
import type { Entry } from '../work/work-all'
import { turns, type By, type Turn } from './meeting'

export { NONE } from '../work/work-all'
export const sinceIs = '2026-12-22T09:30:00.000Z'
export const turnsOf = (l: readonly Entry[], by: By, keep?: ReadonlySet<string>): Turn[] => turns(l, { by, since: sinceIs, today: '2026-12-23', name: (id) => (id === 'm1' ? 'Nuria' : id), projects: ['p0', 'p1', 'p2'].map((id) => ({ id, name: `Project ${id}` })), keep })
