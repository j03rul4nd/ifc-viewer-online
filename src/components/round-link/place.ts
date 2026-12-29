// ─── Where the elements of an issue are ──────────────────────────────────────
// Pure. Eight railings with one name are one line with its number of times, by
// storey: what a person walks to, not what a computer lists.

import type { LinkSheet } from '../../lib/workspace/round-send/types'

type Item = LinkSheet['items'][number]
export interface Kind { name: string; cls: string; /** One fact each, with its letter (Facts in round-send/types). */ facts: string[]; times: number; /** GlobalIds, only of the ones without a number. */ ids: string[]; nums: number[] }
export interface Place { storey: string; kinds: Kind[] }

export function placesOf(i: Item): Place[] {
  const out = new Map<string, Map<string, Kind>>()
  i.els.forEach(([name, cls, storey, g], k) => {
    const facts = (i.facts?.[k] ?? '').split('\n').filter(Boolean), num = i.nums?.[k] ?? 0, here = out.get(storey) ?? new Map<string, Kind>(), key = [i.in?.[k] ?? i.in?.[0] ?? '', cls, name, ...facts].join('\n')
    out.set(storey, here)
    const kind = here.get(key) ?? { name, cls, facts, times: 0, ids: [], nums: [] }
    here.set(key, kind)
    kind.times++
    // The pieces of one thing have its number, all of them.
    if (num) { if (!kind.nums.includes(num)) kind.nums.push(num) } else if (g) kind.ids.push(g)
  })
  return [...out].map(([storey, kinds]) => ({ storey, kinds: [...kinds.values()] })).sort((a, b) => Number(!a.storey) - Number(!b.storey) || a.storey.localeCompare(b.storey, undefined, { numeric: true }))
}

/** The numbers for Revit, one list per model: a number is only good in its own. */
export function numbersOf(i: Item): Array<{ model: number; nums: number[] }> {
  const by = new Map<number, number[]>()
  i.nums?.forEach((n, k) => { const m = i.in?.length === 1 ? i.in[0] : i.in?.[k]; if (!n || m === undefined) return; const l = by.get(m); if (l) l.push(n); else by.set(m, [n]) })
  return [...by].map(([model, nums]) => ({ model, nums: [...new Set(nums)] }))
}
/** How many of its elements have a number here, of how many there are. `least`: there are at least that many; `of` 0: nobody knows. Null when they are all of them. */
export function covered(i: Item): { n: number; of: number; least: boolean } | null {
  const n = i.nums?.filter(Boolean).length ?? 0, all = i.els.length + (i.more ?? 0)
  if (!i.sum || i.every) return n < all ? { n, of: all, least: false } : null
  if (!i.also && i.sum.every(([, k]) => k === 1)) return n < all ? { n, of: all, least: false } : null
  // The same wall may lack two of them: the longest of the counts is what is sure.
  const most = Math.max(...i.sum.map(([, k]) => k)), of = most > 1 ? Math.max(most, all) : 0
  return { n, of, least: !(i.sum.length === 1 && !i.also) }
}
/** As Revit takes them in "Select by ID". */
export const forRevit = (nums: readonly number[]): string => nums.join(';')
