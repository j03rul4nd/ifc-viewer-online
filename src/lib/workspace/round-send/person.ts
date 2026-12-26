import type { Issue } from '../issues/model'

/** "Marta", "marta " and "MARTA" are one person: names are told apart as the lists of issues do, without case. */
export const personKey = (name: string): string => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()

/** One entry per person, whatever the case of the name: the spelling used the most, and the last one in a tie. */
export function people(issues: readonly Issue[]): Array<{ who: string; list: Issue[] }> {
  const by = new Map<string, Issue[]>()
  for (const i of issues) { const k = personKey(i.assignee), a = by.get(k); if (a) a.push(i); else by.set(k, [i]) }
  const spelling = (l: readonly Issue[]): string => {
    const n = new Map<string, { n: number; at: string }>()
    for (const i of l) { const w = i.assignee.trim().replace(/\s+/g, ' '), x = n.get(w); n.set(w, { n: (x?.n ?? 0) + 1, at: x && x.at > i.updated ? x.at : i.updated }) }
    return [...n].sort(([, a], [, b]) => b.n - a.n || b.at.localeCompare(a.at))[0][0]
  }
  return [...by.values()].map((list) => ({ who: spelling(list), list })).sort((a, b) => b.list.length - a.list.length || a.who.localeCompare(b.who))
}
