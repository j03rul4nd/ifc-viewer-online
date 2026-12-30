// To whom it is probably passed, first, and why: who has it, who wrote it, who
// is here now, who was passed something last. Never by how much anybody does.
import type { ApiColleague } from '../../cloud/together-api'
import type { Here } from '../live/socket'
import { memberOf } from '../live/together'

export type Why = 'has' | 'wrote' | 'here' | 'last' | ''
export interface Likely { id: string; name: string; why: Why }
const KEY = 'ifc:workspace-passed-to:v1'
export const lastOnes = (): string[] => { try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : [] } catch { return [] } }
export function passedTo(ids: readonly string[]): void { try { localStorage.setItem(KEY, JSON.stringify([...ids, ...lastOnes().filter((x) => !ids.includes(x))].slice(0, 8))) } catch { /* no room: the order is only a help */ } }

export function likely(people: readonly ApiColleague[], me: string, o: { has?: readonly string[]; wrote?: string; project?: string; who?: readonly Here[]; last?: readonly string[] }): Likely[] {
  const ids = (l: readonly string[] | undefined): Set<string> => new Set((l ?? []).flatMap((n) => memberOf(n, people)?.id ?? [])), has = ids(o.has), wrote = ids(o.wrote ? [o.wrote] : []), here = new Set((o.who ?? []).filter((h) => !!o.project && h.at?.project === o.project).map((h) => h.u)), last = o.last ?? []
  const why = (id: string): Why => (has.has(id) ? 'has' : wrote.has(id) ? 'wrote' : here.has(id) ? 'here' : last.includes(id) ? 'last' : ''), rank: Record<Why, number> = { has: 0, wrote: 1, here: 2, last: 3, '': 4 }
  return people.filter((p) => p.id !== me && p.name?.trim()).map((p) => ({ id: p.id, name: p.name!.trim(), why: why(p.id) }))
    .sort((a, b) => rank[a.why] - rank[b.why] || (a.why === 'last' ? last.indexOf(a.id) - last.indexOf(b.id) : a.name.localeCompare(b.name)))
}
