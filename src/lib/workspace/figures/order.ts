// In which order the kinds of one sort are put. People and companies by their
// name and never by how many they have; what is of nobody, at the end.

import { COLS } from '../work/work-all'
import { FATES } from '../hours/count'
import { STATUSES } from '../issues/model'
import type { Dim } from './types'
import { BETWEEN } from './from/of'

const DISCIPLINES = ['A', 'S', 'M', 'E', 'P', 'F', 'C', 'L'], KINDS = ['added', 'changed', 'removed']
const first = (l: readonly string[]) => (k: string): number => { const i = l.indexOf(k); return i < 0 ? l.length : i }
export function order(o: { /** How it is called. */ project?: (id: string) => string; person?: (id: string) => string; names: string }): (dim: Dim, keys: readonly string[]) => string[] {
  const text = (a: string, b: string): number => a.localeCompare(b, o.names, { numeric: true, sensitivity: 'base' }), called = (d: Dim, k: string): string => (d === 'project' ? o.project?.(k) || k : d === 'person' || d === 'company' ? o.person?.(k) || k : k)
  return (dim, keys) => {
    const at = dim === 'discipline' ? first([...DISCIPLINES, BETWEEN]) : dim === 'state' ? first([...STATUSES, ...COLS]) : dim === 'fate' ? first(FATES) : dim === 'kind' ? first(KINDS) : () => 0
    // The own team goes first, as in the hours.
    const none = (k: string): number => (k ? 0 : dim === 'company' ? -1 : 1)
    return [...keys].sort((a, b) => none(a) - none(b) || at(a) - at(b) || text(called(dim, a), called(dim, b)))
  }
}
